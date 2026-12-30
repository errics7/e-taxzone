/**
 * Service Faktur Pajak Masukan (adapter, pola E-Bupot/Keluaran). Belum ada backend di workspace ini:
 * repositori MEMORI (hilang saat halaman dimuat ulang; bukan pengganti database; tanpa localStorage).
 * Seluruh aturan di sini adalah KONTRAK yang kelak dipegang backend: nomor unik, kepemilikan data, validasi ulang,
 * reset pengkreditan, idempotensi simpan, hasil per faktur untuk aksi massal.
 */
import { createMemoryDocumentRepository } from "../../EBupot/serviceAdapters";
import { ServiceError, ERROR_CODES } from "../../EBupot/ebupotErrors";
import { DOC_STATUS, KREDIT, kreditLabel } from "./masukanConstants";
import { validateDraft, validateSave, docToForm, materialOf } from "./masukanLogic";
import { normalizeNomor, formatNomor, isNomorComplete } from "./nomorFaktur";

const messages = (errs) => Object.values(errs).filter((v) => typeof v === "string");

export const createMasukanService = ({ repository = createMemoryDocumentRepository() } = {}) => {
  const requests = new Map(); // clientRequestId -> id dokumen (cegah duplikasi saat simpan berulang)
  let chain = Promise.resolve(); // semua penulisan diserialkan -> aman dari request bersamaan
  const exclusive = (fn) => { const run = chain.then(fn, fn); chain = run.catch(() => {}); return run; };
  const all = async () => (await repository.list()).filter((d) => d.kind === "masukan");
  const fail = (message, operation, details) => { const e = new ServiceError(message, { code: ERROR_CODES.VALIDATION, operation }); e.details = details; return e; };

  /** Buat (id/clientRequestId belum dikenal) atau perbarui. Nomor Faktur diinput pengguna: dinormalisasi (16 digit) & harus unik. */
  const persist = async (payload, status, validate) => {
    const form = docToForm(payload);
    const errs = validate(form);
    if (Object.keys(errs).length) throw fail(status === DOC_STATUS.SAVED ? "Data faktur belum lengkap atau tidak valid." : "Data konsep tidak valid.", "save", errs);
    const nomor = formatNomor(payload.nomorFaktur);
    if (isNomorComplete(nomor)) {
      const dup = (await all()).find((d) => d.id !== payload.id && normalizeNomor(d.nomorFaktur) === normalizeNomor(nomor) && d.id !== (payload.clientRequestId && requests.get(payload.clientRequestId)));
      if (dup) throw fail("Nomor Faktur sudah digunakan oleh faktur lain.", "save", { nomorFaktur: "Nomor Faktur sudah digunakan oleh faktur lain." });
    }
    const knownId = payload.id || (payload.clientRequestId && requests.get(payload.clientRequestId));
    const cur = knownId ? await repository.get(knownId) : null;
    if (payload.id && !cur) throw fail("Dokumen tidak ditemukan.", "save");
    const base = { ...payload, nomorFaktur: nomor, kind: "masukan", status };
    delete base.statusKredit;
    if (!cur) {
      const doc = await repository.save({ ...base, id: undefined, statusKredit: KREDIT.NOT_DECIDED });
      if (payload.clientRequestId) requests.set(payload.clientRequestId, doc.id);
      return { doc, kreditReset: false };
    }
    const material = materialOf(cur) !== materialOf(payload);
    const reset = material && cur.statusKredit !== KREDIT.NOT_DECIDED;
    const doc = await repository.save({ ...cur, ...base, id: cur.id, statusKredit: reset ? KREDIT.NOT_DECIDED : cur.statusKredit, kreditResetAt: reset ? new Date().toISOString() : cur.kreditResetAt });
    return { doc, kreditReset: reset, previousKredit: reset ? cur.statusKredit : null };
  };

  const setKreditOne = async (id, target) => {
    const d = await repository.get(id);
    if (!d || d.kind !== "masukan") return { id, ok: false, message: "Faktur tidak ditemukan atau bukan milik Anda." };
    if (d.status !== DOC_STATUS.SAVED) return { id, ok: false, nomorFaktur: d.nomorFaktur, nama: d.penjual && d.penjual.nama, message: "Faktur masih Draft. Simpan Faktur terlebih dahulu sebelum menentukan pengkreditan." };
    const errs = validateSave(docToForm(d));
    if (Object.keys(errs).length) return { id, ok: false, nomorFaktur: d.nomorFaktur, nama: d.penjual && d.penjual.nama, message: `Data faktur tidak lengkap: ${messages(errs).join(" ")}` };
    if (d.statusKredit === target) return { id, ok: true, unchanged: true, nomorFaktur: d.nomorFaktur, nama: d.penjual && d.penjual.nama, statusKredit: target, message: `Sudah berstatus ${kreditLabel(target)}.` };
    const saved = await repository.save({ ...d, statusKredit: target, kreditAt: new Date().toISOString() });
    return { id, ok: true, nomorFaktur: saved.nomorFaktur, nama: saved.penjual && saved.penjual.nama, statusKredit: saved.statusKredit };
  };

  return {
    async listDocuments({ masaPajak = null, tahun = null } = {}) {
      return (await all())
        .filter((d) => (!masaPajak || d.masaPajak === Number(masaPajak)) && (!tahun || d.tahunPajak === Number(tahun)))
        .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    },
    async getDocument(id) { const d = await repository.get(id); return d && d.kind === "masukan" ? d : null; },
    saveDraft(payload) {
      return exclusive(async () => {
        const cur = payload.id ? await repository.get(payload.id) : null;
        if (cur && cur.status === DOC_STATUS.SAVED) throw fail("Faktur yang sudah disimpan tidak dapat dikembalikan menjadi Draft. Gunakan Simpan Faktur.", "saveDraft");
        return persist(payload, DOC_STATUS.DRAFT, validateDraft);
      });
    },
    saveFaktur(payload) { return exclusive(() => persist(payload, DOC_STATUS.SAVED, validateSave)); },
    /** Kreditkan / Tidak Dikreditkan untuk satu atau banyak faktur; hasil PER FAKTUR (kegagalan satu faktur tidak menutupi yang lain). */
    setKredit(ids, target) {
      if (![KREDIT.CREDITED, KREDIT.NOT_CREDITED].includes(target)) return Promise.reject(fail("Status pengkreditan tidak dikenal.", "setKredit"));
      return exclusive(async () => {
        const out = [];
        for (const id of Array.from(new Set(ids))) { try { out.push(await setKreditOne(id, target)); } catch (e) { out.push({ id, ok: false, message: e.message || "Proses gagal." }); } }
        return out;
      });
    },
    deleteDocuments(ids) {
      return exclusive(async () => {
        const docs = (await all()).filter((d) => ids.includes(d.id));
        await repository.remove(docs.map((d) => d.id));
        return { deleted: docs.map((d) => d.id), notFound: ids.filter((id) => !docs.some((d) => d.id === id)) };
      });
    },
  };
};
export const masukanService = createMasukanService();
