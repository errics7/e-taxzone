/**
 * Service Faktur Pajak Keluaran (adapter, pola E-Bupot). Belum ada backend: repositori MEMORI (hilang saat halaman dimuat ulang;
 * bukan pengganti database, tanpa localStorage). Tidak ada penerbitan/NSFP resmi; submit = SIMULASI murni.
 */
import { createMemoryDocumentRepository } from "../../EBupot/serviceAdapters";
import { ServiceError, ERROR_CODES } from "../../EBupot/ebupotErrors";
import { STATUS, can, blockedReason, SIM_NUMBER_NOTE } from "./keluaranConstants";
import { validateDraft, validateSubmit, docToForm } from "./keluaranFormLogic";

const pad = (n, l) => String(n).padStart(l, "0");

export const createKeluaranService = ({ repository = createMemoryDocumentRepository(), ctx = {} } = {}) => {
  const all = async () => (await repository.list()).filter((d) => d.kind === "keluaran");
  const fail = (message, operation, details) => { const e = new ServiceError(message, { code: ERROR_CODES.VALIDATION, operation }); e.details = details; return e; };
  const nextNumber = async (doc) => {
    const used = (await all()).filter((d) => d.nomorFaktur && d.tahunPajak === doc.tahunPajak && d.masaPajak === doc.masaPajak).length;
    return `SIM-${doc.tahunPajak}${pad(doc.masaPajak, 2)}-${pad(used + 1, 6)}`;
  };
  return {
    simNote: SIM_NUMBER_NOTE,
    async listDocuments({ masaPajak = null, tahun = null } = {}) {
      return (await all())
        .filter((d) => (!masaPajak || d.masaPajak === Number(masaPajak)) && (!tahun || d.tahunPajak === Number(tahun)))
        .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    },
    async getDocument(id) { const d = await repository.get(id); return d && d.kind === "keluaran" ? d : null; },
    /** Simpan Konsep: id kosong = buat; id ada = update record yang sama (tidak membuat duplikat). */
    async saveDraft(payload) {
      const errs = validateDraft(docToForm(payload));
      if (Object.keys(errs).length) throw fail("Data konsep tidak valid.", "saveDraft", errs);
      if (payload.id) {
        const cur = await repository.get(payload.id);
        if (!cur) throw fail("Dokumen tidak ditemukan.", "saveDraft");
        if (!can(cur.status, "edit")) throw fail(blockedReason(cur.status, "edit"), "saveDraft");
      }
      return repository.save({ ...payload, kind: "keluaran", status: STATUS.DRAFT, nomorFaktur: payload.id ? payload.nomorFaktur || "" : "" });
    },
    /** Submit Simulasi: validasi ulang -> DIPROSES -> DISETUJUI (Simulasi) + nomor referensi simulasi. */
    async submitSimulation(payload) {
      const form = docToForm(payload);
      const errs = validateSubmit(form, ctx);
      if (Object.keys(errs).length) throw fail("Validasi submit gagal.", "submit", errs);
      if (payload.id) {
        const cur = await repository.get(payload.id);
        if (!cur) throw fail("Dokumen tidak ditemukan.", "submit");
        if (!can(cur.status, "submit")) throw fail(blockedReason(cur.status, "submit"), "submit");
      }
      const saved = await repository.save({ ...payload, kind: "keluaran", status: STATUS.DIPROSES });
      const nomorFaktur = await nextNumber(saved);
      return repository.save({ ...saved, status: STATUS.DISETUJUI, nomorFaktur, submittedAt: new Date().toISOString() });
    },
    /** Hapus hanya status yang mengizinkan; sisanya dilaporkan, tidak dihapus. */
    async deleteDocuments(ids) {
      const docs = (await all()).filter((d) => ids.includes(d.id));
      const ok = docs.filter((d) => can(d.status, "delete"));
      const blocked = docs.filter((d) => !can(d.status, "delete"));
      if (ok.length) await repository.remove(ok.map((d) => d.id));
      return { deleted: ok.map((d) => d.id), blocked: blocked.map((d) => d.id) };
    },
    async unsupported(operation) { throw new ServiceError(`Fungsi "${operation}" belum terintegrasi.`, { code: ERROR_CODES.NOT_CONFIGURED, operation }); },
  };
};
export const keluaranService = createKeluaranService();
