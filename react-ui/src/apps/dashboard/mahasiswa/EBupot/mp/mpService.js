/**
 * Service E-Bupot MP. Struktur sama dengan ebupotService (BPPU) tetapi INSTANCE TERPISAH:
 * repositori dokumen, gateway siklus, dan master milik MP sendiri, sehingga BPPU tidak terpengaruh.
 *  - masterProvider     : objek pajak (simulasi referensi), Status PTKP & NITKU (default: tidak tersedia).
 *  - documentRepository : memori halaman (bukan localStorage), hanya untuk pengembangan.
 *  - lifecycleGateway   : Terbitkan/Amend/Cancel/Unduh. Default TIDAK TERHUBUNG -> selalu gagal;
 *                         status tidak pernah berubah sebelum gateway resolve.
 * Kredensial tanda tangan hanya lewat parameter, tidak disimpan/dicatat.
 * Antarmuka adalah USULAN frontend, bukan kontrak API yang disepakati.
 */
import { STATUS, STATUS_BY_VARIANT, TTD, BULAN, getAmendBlock } from "../bpuConstants";
import { ServiceError, ERROR_CODES, normalizeError } from "../ebupotErrors";
import { createMemoryDocumentRepository, unavailableLifecycleGateway } from "../serviceAdapters";
import { toPayload, validateSubmit } from "./mpFormLogic";
import { mpMasterProvider } from "./data/mpTaxObjectRepository";

let masterProvider = mpMasterProvider;
let lifecycleGateway = unavailableLifecycleGateway;
let repository = null;
const repo = () => repository || (repository = createMemoryDocumentRepository());

export const configureMpService = (cfg = {}) => {
  if (cfg.masterProvider) masterProvider = cfg.masterProvider;
  if (cfg.documentRepository) repository = cfg.documentRepository;
  if (cfg.lifecycleGateway) lifecycleGateway = cfg.lifecycleGateway;
};

const wrap = async (operation, fn) => { try { return await fn(); } catch (e) { throw normalizeError(e, operation); } };
const bad = (message, operation) => new ServiceError(message, { code: ERROR_CODES.VALIDATION, operation });
const requireIds = (ids, op) => { if (!Array.isArray(ids) || ids.length === 0) throw bad("Tidak ada dokumen yang dipilih.", op); };
const requireSignature = (sig, op) => { if (!sig || !sig.providerId || !sig.signerId || !sig.signerPassword) throw bad("Data penandatanganan belum lengkap.", op); };

/** Status PTKP wajib hanya bila master tersedia; dipakai juga oleh amend agar konsisten dengan formulir. */
const ptkpRequired = async () => { try { return Boolean((await masterProvider.getPtkpOptions()).available); } catch (e) { return false; } };

// Informasi Umum tidak dapat diubah saat Amend: nilai diambil dari dokumen asli (aturan dari client).
const AMEND_LOCKED = ["masaPajak","tahun","status","pegawaiAsing","nomorIdentitasWp","nama","alamat","nomorPaspor","negaraAsal","statusPtkp","jabatan"];
const lockInfo = (orig = {}, next) => { const out = { ...next }; AMEND_LOCKED.forEach((k) => { if (k in orig) out[k] = orig[k]; }); return out; };

export const mpService = {
  getTaxObjects: (facility) => wrap("getTaxObjects", () => masterProvider.getTaxObjects(facility)),
  getPtkpOptions: () => wrap("getPtkpOptions", () => (masterProvider.getPtkpOptions ? masterProvider.getPtkpOptions() : { available: false, items: [] })),
  getNitkuOptions: () => wrap("getNitkuOptions", () => (masterProvider.getNitkuOptions ? masterProvider.getNitkuOptions() : { available: false, items: [] })),
  getSignerProviders: () => wrap("getSignerProviders", () => lifecycleGateway.getSignerProviders()),

  listDocuments: (variant) => wrap("listDocuments", async () => {
    const statuses = STATUS_BY_VARIANT[variant] || [];
    return (await repo().list()).filter((d) => statuses.includes(d.status));
  }),
  getDocument: (id) => wrap("getDocument", () => repo().get(id)),

  saveDraft: (form, id) => wrap("saveDraft", () =>
    repo().save({ id, status: STATUS.DRAFT, ttd: TTD.NOT_SIGNED, ...(id ? {} : { nomorPemotongan: null }), form, payload: toPayload(form, STATUS.DRAFT) })),
  submit: (form, id) => wrap("submit", () =>
    repo().save({ id, status: STATUS.READY, ttd: TTD.NOT_SIGNED, ...(id ? {} : { nomorPemotongan: null }), form, payload: toPayload(form, STATUS.READY) })),
  /**
   * Konfirmasi pada form Amend: simpan perubahan pada dokumen yang SAMA (tanpa duplikat, id dan nomor tetap)
   * dan kembalikan ke Belum Terbit (Siap Ditandatangani). TIDAK memanggil gateway dan TIDAK menandatangani;
   * penandatanganan lewat issue() dari tombol Terbitkan. `amendSnapshot` (USULAN nama field) menyimpan status,
   * TTE, dan nomor sebelum Amend agar tidak ada data yang hilang; perlakuan arsip/PDF/tanda tangan lama
   * belum ditentukan client dan TIDAK diimplementasikan di sini.
   */
  submitAmendment: (id, form) => wrap("submitAmendment", async () => {
    if (!id) throw bad("Dokumen asli tidak diketahui.", "submitAmendment");
    const current = await repo().get(id);
    const block = getAmendBlock(current);
    if (block) throw bad(block, "submitAmendment");
    form = lockInfo(current.form, form);
    // Informasi Umum terkunci: kesalahan pada field terkunci (mis. dokumen lama tanpa tahun) tidak memblokir Update.
    if (Object.keys(validateSubmit(form, { ptkpRequired: false })).filter((k) => !AMEND_LOCKED.includes(k)).length) throw bad("Isian dokumen belum lengkap atau tidak valid.", "submitAmendment");
    return repo().save({
      id, status: STATUS.READY, ttd: TTD.NOT_SIGNED, form, payload: toPayload(form, STATUS.READY),
      amendSnapshot: { status: current.status, ttd: current.ttd, nomorPemotongan: current.nomorPemotongan || null },
    });
  }),
  removeDocuments: (ids) => wrap("removeDocuments", () => repo().remove(ids)),

  issue: (ids, signature) => wrap("issue", async () => {
    requireIds(ids, "issue"); requireSignature(signature, "issue");
    await lifecycleGateway.issue({ ids, signature });
    return { ok: true };
  }),
  amend: (originalId, form, signature) => wrap("amend", async () => {
    if (!originalId) throw bad("Dokumen asli tidak diketahui.", "amend");
    if (Object.keys(validateSubmit(form, { ptkpRequired: await ptkpRequired() })).length) throw bad("Isian dokumen pengganti belum lengkap atau tidak valid.", "amend");
    requireSignature(signature, "amend");
    const block = getAmendBlock(await repo().get(originalId)); // Amend hanya 1x
    if (block) throw bad(block, "amend");
    await lifecycleGateway.amend({ originalId, payload: toPayload(form, STATUS.READY), signature });
    return { ok: true };
  }),
  cancel: (ids, signature) => wrap("cancel", async () => {
    requireIds(ids, "cancel"); requireSignature(signature, "cancel");
    await lifecycleGateway.cancel({ ids, signature });
    return { ok: true };
  }),
  download: (id) => wrap("download", async () => {
    if (!id) throw bad("Dokumen tidak diketahui.", "download");
    const res = await lifecycleGateway.download({ id });
    if (!res || !res.blob) throw new ServiceError("Backend tidak mengembalikan berkas (blob) untuk diunduh.", { code: ERROR_CODES.UNEXPECTED, operation: "download" });
    return res;
  }),
};

/** Baris tabel dari dokumen MP. Nilai yang belum ada = "-" (tidak dikarang). Form MP tidak punya Tahun Pajak. */
export const mpDocumentToRow = (d) => ({
  id: d.id,
  masaBulan: d.form?.masaPajak ? BULAN[d.form.masaPajak - 1] : "-",
  masaTahun: d.form?.tahun ?? "-",
  nomor: d.nomorPemotongan || "-",
  nama: d.form?.nama || "-",
  npwp: d.form?.nomorIdentitasWp || "-",
  status: d.status,
  replacedById: d.replacedById || null,
  replacesId: d.replacesId || null,
  amended: Boolean(d.amendSnapshot),
  ttd: d.ttd,
  nitku: d.form?.nitku || "-",
});

export const MP_LIST_PROFILE_BASE = { service: mpService, toRow: mpDocumentToRow };
