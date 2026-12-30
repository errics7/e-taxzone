/**
 * Service E-Bupot BP21. Pola sama dengan BPPU dan MP tetapi INSTANCE TERPISAH (repositori, gateway, master).
 *  - masterProvider     : Status PTKP tersedia; Nama Objek Pajak & NITKU TIDAK tersedia sampai diberikan.
 *  - documentRepository : memori halaman (bukan localStorage), hanya untuk pengembangan.
 *  - lifecycleGateway   : Terbitkan/Amend/Cancel/Unduh. Default TIDAK TERHUBUNG -> selalu gagal;
 *                         status tidak pernah berubah sebelum gateway resolve. Tidak ada PDF palsu.
 * Kredensial tanda tangan hanya lewat parameter, tidak disimpan/dicatat.
 * Antarmuka adalah USULAN frontend, bukan kontrak API yang disepakati.
 */
import { STATUS, STATUS_BY_VARIANT, TTD, BULAN, getAmendBlock } from "../bpuConstants";
import { downloadWithFallback } from "../buktiPotongPdf";
import { ServiceError, ERROR_CODES, normalizeError } from "../ebupotErrors";
import { createMemoryDocumentRepository, unavailableLifecycleGateway } from "../serviceAdapters";
import { toBp21Payload, validateBp21Submit } from "./bp21FormLogic";
import { bp21MasterProvider } from "./data/bp21MasterProvider";

let masterProvider = bp21MasterProvider;
let lifecycleGateway = unavailableLifecycleGateway;
let repository = null;
const repo = () => repository || (repository = createMemoryDocumentRepository());

export const configureBp21Service = (cfg = {}) => {
  if (cfg.masterProvider) masterProvider = cfg.masterProvider;
  if (cfg.documentRepository) repository = cfg.documentRepository;
  if (cfg.lifecycleGateway) lifecycleGateway = cfg.lifecycleGateway;
};

const wrap = async (operation, fn) => { try { return await fn(); } catch (e) { throw normalizeError(e, operation); } };
const bad = (message, operation) => new ServiceError(message, { code: ERROR_CODES.VALIDATION, operation });
const requireIds = (ids, op) => { if (!Array.isArray(ids) || ids.length === 0) throw bad("Tidak ada dokumen yang dipilih.", op); };
const requireSignature = (sig, op) => { if (!sig || !sig.providerId || !sig.signerId || !sig.signerPassword) throw bad("Data penandatanganan belum lengkap.", op); };

const avail = async (fn) => { try { return Boolean((await fn()).available); } catch (e) { return false; } };
/** Field yang datanya belum tersedia tidak diwajibkan (sama dengan formulir). */
const requirements = async (form, { nitku = true } = {}) => ({
  ptkpRequired: masterProvider.getPtkpOptions ? await avail(() => masterProvider.getPtkpOptions()) : false,
  objectRequired: form.fasilitas ? await avail(() => masterProvider.getTaxObjects(form.fasilitas)) : false,
  nitkuRequired: nitku && masterProvider.getNitkuOptions ? await avail(() => masterProvider.getNitkuOptions()) : false,
});

// Informasi Umum tidak dapat diubah saat Amend: nilai diambil dari dokumen asli.
const AMEND_LOCKED = ["masaPajak", "tahun", "status", "nomorIdentitasWp", "nama", "nitkuPenerima"];
const lockInfo = (orig = {}, next) => { const out = { ...next }; AMEND_LOCKED.forEach((k) => { if (k in orig) out[k] = orig[k]; }); return out; };

export const bp21Service = {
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
    repo().save({ id, status: STATUS.DRAFT, ttd: TTD.NOT_SIGNED, ...(id ? {} : { nomorPemotongan: null }), form, payload: toBp21Payload(form, STATUS.DRAFT) })),
  submit: (form, id) => wrap("submit", () =>
    repo().save({ id, status: STATUS.READY, ttd: TTD.NOT_SIGNED, ...(id ? {} : { nomorPemotongan: null }), form, payload: toBp21Payload(form, STATUS.READY) })),
  /** Update pada form Amend: dokumen yang SAMA kembali ke Belum Terbit (Siap Ditandatangani); tanpa gateway, tanpa tanda tangan. */
  submitAmendment: (id, form) => wrap("submitAmendment", async () => {
    if (!id) throw bad("Dokumen asli tidak diketahui.", "submitAmendment");
    const current = await repo().get(id);
    const block = getAmendBlock(current);
    if (block) throw bad(block, "submitAmendment");
    form = lockInfo(current.form, form);
    if (Object.keys(validateBp21Submit(form, await requirements(form, { nitku: false }))).filter((k) => !AMEND_LOCKED.includes(k)).length) throw bad("Isian dokumen belum lengkap atau tidak valid.", "submitAmendment");
    return repo().save({
      id, status: STATUS.READY, ttd: TTD.NOT_SIGNED, form, payload: toBp21Payload(form, STATUS.READY),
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
    if (Object.keys(validateBp21Submit(form, await requirements(form))).length) throw bad("Isian dokumen pengganti belum lengkap atau tidak valid.", "amend");
    requireSignature(signature, "amend");
    const block = getAmendBlock(await repo().get(originalId));
    if (block) throw bad(block, "amend");
    await lifecycleGateway.amend({ originalId, payload: toBp21Payload(form, STATUS.READY), signature });
    return { ok: true };
  }),
  cancel: (ids, signature) => wrap("cancel", async () => {
    requireIds(ids, "cancel"); requireSignature(signature, "cancel");
    await lifecycleGateway.cancel({ ids, signature });
    return { ok: true };
  }),
  /** PDF BP21: gateway backend bila terhubung; bila belum, dirender di frontend dari data tersimpan (buktiPotongPdf.js). */
  download: (id, ctx) => wrap("download", async () => {
    if (!id) throw bad("Dokumen tidak diketahui.", "download");
    const res = await downloadWithFallback("bp21", id, lifecycleGateway, (x) => repo().get(x), ctx);
    if (!res || !res.blob) throw new ServiceError("Backend tidak mengembalikan berkas (blob) untuk diunduh.", { code: ERROR_CODES.UNEXPECTED, operation: "download" });
    return res;
  }),
};

export const bp21DocumentToRow = (d) => ({
  id: d.id,
  masaBulan: d.form?.masaPajak ? BULAN[d.form.masaPajak - 1] : "-",
  masaTahun: d.form?.tahun ?? "-",
  nomor: d.nomorPemotongan || "-",
  status: d.status,
  replacedById: d.replacedById || null,
  replacesId: d.replacesId || null,
  amended: Boolean(d.amendSnapshot),
  ttd: d.ttd,
  nitku: d.form?.nitkuPenerima || d.form?.nitkuDokumen || "-",
});

export const BP21_LIST_PROFILE_BASE = { service: bp21Service, toRow: bp21DocumentToRow };
