/**
 * Service/API layer E-Bupot BPPU.
 *
 * Belum ada backend untuk E-Bupot, jadi dua kebutuhan dipisah di balik adapter:
 *  1. masterProvider      -> data master (Nama Objek Pajak, tarif, KAP, NITKU).
 *                            Default: TIDAK TERSEDIA (tidak ada data karangan).
 *  2. documentRepository  -> penyimpanan dokumen BPPU. Default sementara:
 *                            sessionStorage browser (hanya data yang diketik pengguna,
 *                            hilang saat tab ditutup). Ganti dengan adapter HTTP saat backend siap.
 *
 * Bentuk adapter di bawah adalah USULAN antarmuka frontend, bukan kontrak API yang sudah disepakati.
 * Menghubungkan backend: panggil configureEbupotService({ masterProvider, documentRepository }).
 */
import { STATUS, STATUS_BY_VARIANT, TTD } from "./bpuConstants";
import { toPayload } from "./bpuFormLogic";

export const unavailableMasterProvider = {
  /** @returns {Promise<{available:boolean, items:Array<{id,name,jenisPajak,kodeObjekPajak,sifatPajak,kap,tarif}>}>} */
  getTaxObjects: async () => ({ available: false, items: [] }),
  /** @returns {Promise<{available:boolean, items:Array<{value,label}>}>} */
  getNitkuOptions: async () => ({ available: false, items: [] }),
};

const STORAGE_KEY = "etz.ebupot.bppu.documents.v1";
const newId = () =>
  (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `d-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);

export const createSessionDocumentRepository = (getStorage = () => window.sessionStorage) => {
  const read = () => { try { return JSON.parse(getStorage().getItem(STORAGE_KEY) || "[]"); } catch (e) { return []; } };
  const write = (docs) => getStorage().setItem(STORAGE_KEY, JSON.stringify(docs));
  return {
    list: async () => read(),
    get: async (id) => read().find((d) => d.id === id) || null,
    save: async (doc) => {
      const docs = read();
      const now = new Date().toISOString();
      const i = doc.id ? docs.findIndex((d) => d.id === doc.id) : -1;
      if (i >= 0) { docs[i] = { ...docs[i], ...doc, updatedAt: now }; write(docs); return docs[i]; }
      const created = { ...doc, id: newId(), createdAt: now, updatedAt: now };
      write([...docs, created]);
      return created;
    },
    remove: async (ids) => write(read().filter((d) => !ids.includes(d.id))),
  };
};

let masterProvider = unavailableMasterProvider;
let repository = null;
const repo = () => repository || (repository = createSessionDocumentRepository());

export const configureEbupotService = (cfg = {}) => {
  if (cfg.masterProvider) masterProvider = cfg.masterProvider;
  if (cfg.documentRepository) repository = cfg.documentRepository;
};

const wrap = async (fn) => {
  try { return await fn(); } catch (e) {
    const err = new Error(e?.message || "Terjadi kesalahan pada server.");
    err.kind = "server";
    throw err;
  }
};

export const ebupotService = {
  getTaxObjects: (facility) => wrap(() => masterProvider.getTaxObjects(facility)),
  getNitkuOptions: () => wrap(() => masterProvider.getNitkuOptions()),

  listDocuments: (variant) => wrap(async () => {
    const statuses = STATUS_BY_VARIANT[variant] || [];
    return (await repo().list()).filter((d) => statuses.includes(d.status));
  }),
  getDocument: (id) => wrap(() => repo().get(id)),

  saveDraft: (form, id) => wrap(() =>
    repo().save({ id, status: STATUS.DRAFT, ttd: TTD.NOT_SIGNED, nomorPemotongan: null, form, payload: toPayload(form, STATUS.DRAFT) })),
  submit: (form, id) => wrap(() =>
    repo().save({ id, status: STATUS.READY, ttd: TTD.NOT_SIGNED, nomorPemotongan: null, form, payload: toPayload(form, STATUS.READY) })),
  removeDocuments: (ids) => wrap(() => repo().remove(ids)),
};

/** Baris tabel dari dokumen. Nilai yang belum ada ditampilkan "-" (tidak diisi data karangan). */
export const documentToRow = (d) => ({
  id: d.id,
  masaBulan: d.form?.masaPajak ? ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"][d.form.masaPajak - 1] : "-",
  masaTahun: d.form?.tahun ?? "-",
  nomor: d.nomorPemotongan || "-",
  status: d.status,
  ttd: d.ttd,
  nitku: d.form?.nitkuPenerima || "-",
  jenisPajak: d.form?.jenisPajak || "-",
});
