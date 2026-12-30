/**
 * Service/API layer E-Bupot BPPU (bppu/bppuService.js).
 *
 * Belum ada backend untuk E-Bupot, jadi kebutuhan dipisah di balik tiga adapter:
 *  1. masterProvider      -> data master (Nama Objek Pajak, tarif, KAP, NITKU).
 *                            Default: MOCK SIMULASI dari data/taxObjectRepository.js (bukan master resmi).
 *                            unavailableMasterProvider tetap tersedia bila ingin mensimulasikan backend mati.
 *  2. documentRepository  -> penyimpanan konsep/dokumen. Default: MEMORI halaman
 *                            (bukan localStorage/sessionStorage; hilang saat halaman dimuat ulang).
 *  3. lifecycleGateway    -> Terbitkan (sign), Amend, Cancel, Unduh, daftar penyedia tanda tangan.
 *                            Default: TIDAK TERHUBUNG; setiap panggilan gagal dengan
 *                            ServiceError(BACKEND_NOT_CONFIGURED). Frontend TIDAK PERNAH
 *                            menganggap penerbitan/pembatalan berhasil sebelum gateway resolve.
 *
 * Bentuk adapter di bawah adalah USULAN antarmuka frontend, bukan kontrak API yang disepakati.
 * Menghubungkan backend: configureEbupotService({ masterProvider, documentRepository, lifecycleGateway }).
 *
 * Kredensial penandatanganan (signature.signerPassword) hanya lewat parameter fungsi ke gateway.
 * Tidak ditulis ke storage, log, maupun laporan error.
 */
import { STATUS, STATUS_BY_VARIANT, TTD, BULAN, getAmendBlock } from "../bpuConstants";
import { toPayload, validateSubmit } from "./bpuFormLogic";
import { downloadWithFallback } from "../buktiPotongPdf";
import { ServiceError, ERROR_CODES, normalizeError } from "../ebupotErrors";
import { createMemoryDocumentRepository, unavailableLifecycleGateway } from "../serviceAdapters";
import { taxObjectMasterProvider } from "./data/taxObjectRepository";

// Diekspor ulang agar kode/tes yang sudah ada tetap berjalan.
export { createMemoryDocumentRepository, unavailableLifecycleGateway };

/* ---------- adapter default ---------- */

export const unavailableMasterProvider = {
  /** @returns {Promise<{available:boolean, items:Array<{id,name,jenisPajak,kodeObjekPajak,sifatPajak,kap,tarif}>}>} */
  getTaxObjects: async () => ({ available: false, items: [] }),
  /** @returns {Promise<{available:boolean, items:Array<{value,label}>}>} */
  getNitkuOptions: async () => ({ available: false, items: [] }),
};

// Sementara: master SIMULASI (data/taxObjectMaster.js). Ganti dengan provider backend lewat configureEbupotService.
let masterProvider = taxObjectMasterProvider;
let lifecycleGateway = unavailableLifecycleGateway;
let repository = null;
const repo = () => repository || (repository = createMemoryDocumentRepository());

export const configureEbupotService = (cfg = {}) => {
  if (cfg.masterProvider) masterProvider = cfg.masterProvider;
  if (cfg.documentRepository) repository = cfg.documentRepository;
  if (cfg.lifecycleGateway) lifecycleGateway = cfg.lifecycleGateway;
};

const wrap = async (operation, fn) => {
  try { return await fn(); } catch (e) { throw normalizeError(e, operation); }
};

const requireIds = (ids, operation) => {
  if (!Array.isArray(ids) || ids.length === 0) {
    throw new ServiceError("Tidak ada dokumen yang dipilih.", { code: ERROR_CODES.VALIDATION, operation });
  }
};
const requireSignature = (sig, operation) => {
  if (!sig || !sig.providerId || !sig.signerId || !sig.signerPassword) {
    throw new ServiceError("Data penandatanganan belum lengkap.", { code: ERROR_CODES.VALIDATION, operation });
  }
};

// Informasi Umum tidak dapat diubah saat Amend: nilai diambil dari dokumen asli (aturan dari client).
const AMEND_LOCKED = ["masaPajak","tahun","status","nomorIdentitasWp","nama","nitkuPenerima"];
const lockInfo = (orig = {}, next) => { const out = { ...next }; AMEND_LOCKED.forEach((k) => { if (k in orig) out[k] = orig[k]; }); return out; };

export const ebupotService = {
  /* master */
  getTaxObjects: (facility) => wrap("getTaxObjects", () => masterProvider.getTaxObjects(facility)),
  getNitkuOptions: () => wrap("getNitkuOptions", () => masterProvider.getNitkuOptions()),
  getSignerProviders: () => wrap("getSignerProviders", () => lifecycleGateway.getSignerProviders()),

  /* daftar & detail */
  listDocuments: (variant) => wrap("listDocuments", async () => {
    const statuses = STATUS_BY_VARIANT[variant] || [];
    return (await repo().list()).filter((d) => statuses.includes(d.status));
  }),
  getDocument: (id) => wrap("getDocument", () => repo().get(id)),

  /* create / update */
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
    if (!id) throw new ServiceError("Dokumen asli tidak diketahui.", { code: ERROR_CODES.VALIDATION, operation: "submitAmendment" });
    const current = await repo().get(id);
    const block = getAmendBlock(current);
    if (block) throw new ServiceError(block, { code: ERROR_CODES.VALIDATION, operation: "submitAmendment" });
    form = lockInfo(current.form, form);
    if (Object.keys(validateSubmit(form)).length) throw new ServiceError("Isian dokumen belum lengkap atau tidak valid.", { code: ERROR_CODES.VALIDATION, operation: "submitAmendment" });
    return repo().save({
      id, status: STATUS.READY, ttd: TTD.NOT_SIGNED, form, payload: toPayload(form, STATUS.READY),
      amendSnapshot: { status: current.status, ttd: current.ttd, nomorPemotongan: current.nomorPemotongan || null },
    });
  }),
  removeDocuments: (ids) => wrap("removeDocuments", () => repo().remove(ids)),

  /* siklus dokumen: SELALU lewat gateway; status berubah hanya jika gateway resolve */
  issue: (ids, signature) => wrap("issue", async () => {
    requireIds(ids, "issue"); requireSignature(signature, "issue");
    await lifecycleGateway.issue({ ids, signature });
    return { ok: true };
  }),
  amend: (originalId, form, signature) => wrap("amend", async () => {
    if (!originalId) throw new ServiceError("Dokumen asli tidak diketahui.", { code: ERROR_CODES.VALIDATION, operation: "amend" });
    if (Object.keys(validateSubmit(form)).length) throw new ServiceError("Isian dokumen pengganti belum lengkap atau tidak valid.", { code: ERROR_CODES.VALIDATION, operation: "amend" });
    requireSignature(signature, "amend");
    // Tolak lebih awal bila status bukan Normal/Pengganti (Pengganti boleh di-Amend lagi).
    const current = await repo().get(originalId);
    const block = getAmendBlock(current);
    if (block) throw new ServiceError(block, { code: ERROR_CODES.VALIDATION, operation: "amend" });
    await lifecycleGateway.amend({ originalId, payload: toPayload(form, STATUS.READY), signature });
    return { ok: true };
  }),
  cancel: (ids, signature) => wrap("cancel", async () => {
    requireIds(ids, "cancel"); requireSignature(signature, "cancel");
    await lifecycleGateway.cancel({ ids, signature });
    return { ok: true };
  }),
  download: (id, ctx) => wrap("download", async () => {
    if (!id) throw new ServiceError("Dokumen tidak diketahui.", { code: ERROR_CODES.VALIDATION, operation: "download" });
    const res = await downloadWithFallback("bppu", id, lifecycleGateway, (x) => repo().get(x), ctx);
    if (!res || !res.blob) throw new ServiceError("Backend tidak mengembalikan berkas (blob) untuk diunduh.", { code: ERROR_CODES.UNEXPECTED, operation: "download" });
    return res;
  }),
};

/** Baris tabel dari dokumen. Nilai yang belum ada ditampilkan "-" (tidak diisi data karangan). */
export const documentToRow = (d) => ({
  id: d.id,
  masaBulan: d.form?.masaPajak ? BULAN[d.form.masaPajak - 1] : "-",
  masaTahun: d.form?.tahun ?? "-",
  nomor: d.nomorPemotongan || "-",
  status: d.status,
  replacedById: d.replacedById || null,
  replacesId: d.replacesId || null,
  amended: Boolean(d.amendSnapshot),
  ttd: d.ttd,
  nitku: d.form?.nitkuPenerima || "-",
  jenisPajak: d.form?.jenisPajak || "-",
});
