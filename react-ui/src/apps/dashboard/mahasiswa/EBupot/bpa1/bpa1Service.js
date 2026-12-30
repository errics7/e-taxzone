/**
 * Service E-Bupot BPA1. Pola sama dengan BPPU, MP, dan BP21 tetapi INSTANCE TERPISAH.
 *  - masterProvider     : objek pajak (3 pilihan dari pengguna), PTKP, jenis kelamin; NITKU belum tersedia.
 *  - documentRepository : memori halaman (bukan localStorage), hanya untuk pengembangan.
 *  - lifecycleGateway   : Terbitkan/Cancel/Unduh. Default TIDAK TERHUBUNG -> selalu gagal; status tidak pernah
 *                         berubah sebelum gateway resolve. Tidak ada PDF palsu (template BPA1 belum diberikan).
 *  - previousSlipGateway: Get Data (bukti BPA1/BPA2 pemberi kerja sebelumnya). Default tidak terhubung; tidak ada endpoint karangan.
 * Kredensial tanda tangan hanya lewat parameter, tidak disimpan/dicatat.
 * Antarmuka adalah USULAN frontend, bukan kontrak API yang disepakati.
 */
import { STATUS, STATUS_BY_VARIANT, TTD, BULAN, getAmendBlock } from "../bpuConstants";
import { downloadWithFallback } from "../buktiPotongPdf";
import { ServiceError, ERROR_CODES, normalizeError } from "../ebupotErrors";
import { createMemoryDocumentRepository, unavailableLifecycleGateway } from "../serviceAdapters";
import { toBpa1Payload, validateBpa1Submit } from "./bpa1FormLogic";
import { bpa1MasterProvider } from "./data/bpa1MasterProvider";

let masterProvider = bpa1MasterProvider;
let lifecycleGateway = unavailableLifecycleGateway;
let previousSlipGateway = {
  fetchPreviousSlip: async () => { throw new ServiceError("Pengambilan data bukti pemotongan sebelumnya belum terintegrasi dengan backend.", { code: ERROR_CODES.NOT_CONFIGURED, operation: "getPreviousSlip" }); },
};
let repository = null;
const repo = () => repository || (repository = createMemoryDocumentRepository());

export const configureBpa1Service = (cfg = {}) => {
  if (cfg.masterProvider) masterProvider = cfg.masterProvider;
  if (cfg.documentRepository) repository = cfg.documentRepository;
  if (cfg.lifecycleGateway) lifecycleGateway = cfg.lifecycleGateway;
  if (cfg.previousSlipGateway) previousSlipGateway = cfg.previousSlipGateway;
};

const wrap = async (operation, fn) => { try { return await fn(); } catch (e) { throw normalizeError(e, operation); } };
const bad = (message, operation) => new ServiceError(message, { code: ERROR_CODES.VALIDATION, operation });
const requireIds = (ids, op) => { if (!Array.isArray(ids) || ids.length === 0) throw bad("Tidak ada dokumen yang dipilih.", op); };
const requireSignature = (sig, op) => { if (!sig || !sig.providerId || !sig.signerId || !sig.signerPassword) throw bad("Data penandatanganan belum lengkap.", op); };

const avail = async (fn) => { try { return Boolean((await fn()).available); } catch (e) { return false; } };
const requirements = async (form, { nitku = true } = {}) => ({
  ptkpRequired: await avail(() => masterProvider.getPtkpOptions()),
  objectRequired: await avail(() => masterProvider.getTaxObjects()),
  genderRequired: masterProvider.getGenderOptions ? await avail(() => masterProvider.getGenderOptions()) : false,
  nitkuRequired: nitku && masterProvider.getNitkuOptions ? await avail(() => masterProvider.getNitkuOptions()) : false,
});

// Informasi Umum tidak dapat diubah saat Amend: nilai diambil dari dokumen asli.
export const BPA1_AMEND_LOCKED = [
  "bekerjaLebihSatu", "masaPajakAwal", "tahunAwal", "masaPajakAkhir", "tahunAkhir", "status", "pegawaiAsing",
  "nomorIdentitasWp", "nama", "alamat", "nomorPaspor", "negara", "jenisKelamin", "statusPtkp", "jabatan",
  "namaObjekPajakId", "namaObjekPajak", "jenisPajak", "kodeObjekPajak", "jenisPemotongan",
];
const lockInfo = (orig = {}, next) => { const out = { ...next }; BPA1_AMEND_LOCKED.forEach((k) => { if (k in orig) out[k] = orig[k]; }); return out; };

export const bpa1Service = {
  getTaxObjects: () => wrap("getTaxObjects", () => masterProvider.getTaxObjects()),
  getPtkpOptions: () => wrap("getPtkpOptions", () => masterProvider.getPtkpOptions()),
  getGenderOptions: () => wrap("getGenderOptions", () => (masterProvider.getGenderOptions ? masterProvider.getGenderOptions() : { available: false, items: [] })),
  getNitkuOptions: () => wrap("getNitkuOptions", () => (masterProvider.getNitkuOptions ? masterProvider.getNitkuOptions() : { available: false, items: [] })),
  getSignerProviders: () => wrap("getSignerProviders", () => lifecycleGateway.getSignerProviders()),
  /** Get Data: tidak ada data palsu; gagal terkontrol selama backend belum terhubung. */
  getPreviousSlip: (nomor) => wrap("getPreviousSlip", async () => {
    if (!String(nomor || "").trim()) throw bad("Isi nomor bukti pemotongan BPA1/BPA2 terlebih dahulu.", "getPreviousSlip");
    return previousSlipGateway.fetchPreviousSlip({ nomor: String(nomor).trim() });
  }),

  listDocuments: (variant) => wrap("listDocuments", async () => {
    const statuses = STATUS_BY_VARIANT[variant] || [];
    return (await repo().list()).filter((d) => statuses.includes(d.status));
  }),
  getDocument: (id) => wrap("getDocument", () => repo().get(id)),

  saveDraft: (form, id) => wrap("saveDraft", () =>
    repo().save({ id, status: STATUS.DRAFT, ttd: TTD.NOT_SIGNED, ...(id ? {} : { nomorPemotongan: null }), form, payload: toBpa1Payload(form, STATUS.DRAFT) })),
  submit: (form, id) => wrap("submit", () =>
    repo().save({ id, status: STATUS.READY, ttd: TTD.NOT_SIGNED, ...(id ? {} : { nomorPemotongan: null }), form, payload: toBpa1Payload(form, STATUS.READY) })),
  /** Update pada form Amend: dokumen yang SAMA kembali ke Belum Terbit (Siap Ditandatangani); tanpa gateway, tanpa tanda tangan. */
  submitAmendment: (id, form) => wrap("submitAmendment", async () => {
    if (!id) throw bad("Dokumen asli tidak diketahui.", "submitAmendment");
    const current = await repo().get(id);
    const block = getAmendBlock(current);
    if (block) throw bad(block, "submitAmendment");
    form = lockInfo(current.form, form);
    if (Object.keys(validateBpa1Submit(form, await requirements(form, { nitku: false }))).filter((k) => !BPA1_AMEND_LOCKED.includes(k)).length) throw bad("Isian dokumen belum lengkap atau tidak valid.", "submitAmendment");
    return repo().save({
      id, status: STATUS.READY, ttd: TTD.NOT_SIGNED, form, payload: toBpa1Payload(form, STATUS.READY),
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
    if (Object.keys(validateBpa1Submit(form, await requirements(form))).length) throw bad("Isian dokumen pengganti belum lengkap atau tidak valid.", "amend");
    requireSignature(signature, "amend");
    const block = getAmendBlock(await repo().get(originalId));
    if (block) throw bad(block, "amend");
    await lifecycleGateway.amend({ originalId, payload: toBpa1Payload(form, STATUS.READY), signature });
    return { ok: true };
  }),
  cancel: (ids, signature) => wrap("cancel", async () => {
    requireIds(ids, "cancel"); requireSignature(signature, "cancel");
    await lifecycleGateway.cancel({ ids, signature });
    return { ok: true };
  }),
  /** PDF BPA1: gateway backend bila terhubung; bila belum, dirender di frontend dari data tersimpan (buktiPotongPdf.js). */
  download: (id, ctx) => wrap("download", async () => {
    if (!id) throw bad("Dokumen tidak diketahui.", "download");
    const res = await downloadWithFallback("bpa1", id, lifecycleGateway, (x) => repo().get(x), ctx);
    if (!res || !res.blob) throw new ServiceError("Backend tidak mengembalikan berkas (blob) untuk diunduh.", { code: ERROR_CODES.UNEXPECTED, operation: "download" });
    return res;
  }),
};

export const bpa1DocumentToRow = (d) => ({
  id: d.id,
  masaBulan: d.form?.masaPajakAwal ? BULAN[d.form.masaPajakAwal - 1] : "-",
  masaTahun: d.form?.tahunAwal ?? "-",
  akhirBulan: d.form?.masaPajakAkhir ? BULAN[d.form.masaPajakAkhir - 1] : "-",
  akhirTahun: d.form?.tahunAkhir ?? "-",
  nomor: d.nomorPemotongan || "-",
  status: d.status,
  replacedById: d.replacedById || null,
  replacesId: d.replacesId || null,
  amended: Boolean(d.amendSnapshot),
  ttd: d.ttd,
  nitku: d.form?.nitku || "-",
});

export const BPA1_LIST_PROFILE_BASE = { service: bpa1Service, toRow: bpa1DocumentToRow };
