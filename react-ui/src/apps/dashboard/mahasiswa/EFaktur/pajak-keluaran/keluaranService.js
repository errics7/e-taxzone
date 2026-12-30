/**
 * Service Faktur Pajak Keluaran (adapter, pola E-Bupot). Belum ada backend: repositori MEMORI (hilang saat halaman dimuat ulang;
 * bukan pengganti database, tanpa localStorage). Tidak ada penerbitan/NSFP resmi dan TIDAK ADA tanda tangan elektronik sungguhan:
 * "tanda tangan" = konfirmasi simulasi internal; tidak ada password/passphrase yang diminta atau disimpan.
 * Service ini menegakkan tabel transisi status & mencatat riwayat, sebagai kontrak yang kelak dipegang backend.
 */
import { createMemoryDocumentRepository } from "../../EBupot/serviceAdapters";
import { ServiceError, ERROR_CODES } from "../../EBupot/ebupotErrors";
import { STATUS, ALLOWED_TRANSITIONS, PARTY, can, blockedReason, statusLabel, coretaxCode, SIM_NUMBER_NOTE } from "./keluaranConstants";
import { normalizeNomor } from "./nomorFaktur";
import { KREDIT, KREDIT_META } from "../pajak-masukan/masukanConstants";
import { validateDraft, validateSubmit, docToForm } from "./keluaranFormLogic";

const messagesOf = (errs) => Object.values(errs).filter((v) => typeof v === "string");

/** kind: "keluaran" (lawan transaksi = Pembeli) atau "masukan" (lawan transaksi = Penjual). Alur, status, dan aturan sama persis. */
const KREDIT_LOG = { [KREDIT.YA]: "Dikreditkan (Kreditkan)", [KREDIT.TIDAK]: "Batal kredit (Tidak Dikreditkan)", [KREDIT.BELUM]: "Dikembalikan ke Approved (Belum Diputuskan)" };
export const createKeluaranService = ({ kind = "keluaran", repository = createMemoryDocumentRepository(), ctx: baseCtx = {}, processDelayMs = 0 } = {}) => {
  const ctx = { partyLabel: PARTY[kind].label, nomorRequired: kind === "masukan", ...baseCtx };
  const toForm = (d) => docToForm(d, kind);
  const MASUKAN = kind === "masukan";
  // Masukan: submit TANPA tanda tangan/passphrase; penandatangan di bawah ini hanyalah pencatat riwayat simulasi.
  const DEFAULT_SIGNER = { provider: "Simulasi E-TaxZone", nama: "Pengguna" };
  const inFlight = new Set(); // cegah pemrosesan ganda (double-click)
  const all = async () => (await repository.list()).filter((d) => d.kind === kind);
  const fail = (message, operation, details) => { const e = new ServiceError(message, { code: ERROR_CODES.VALIDATION, operation }); e.details = details; return e; };
  const entry = (from, to, aksi, oleh, catatan) => ({ at: new Date().toISOString(), dari: from || null, ke: to, dariKode: from ? coretaxCode(from) : null, keKode: coretaxCode(to), aksi, oleh: oleh || "Pengguna", catatan: catatan || "" });

  /** Satu-satunya jalan mengubah status: memeriksa tabel transisi dan menulis riwayat. */
  const transition = async (doc, to, aksi, oleh, catatan, extra = {}) => {
    if (!(ALLOWED_TRANSITIONS[doc.status] || []).includes(to)) throw fail(`Transisi status ${statusLabel(doc.status)} → ${statusLabel(to)} tidak diizinkan.`, "transition");
    return repository.save({ ...doc, ...extra, status: to, riwayat: [...(doc.riwayat || []), entry(doc.status, to, aksi, oleh, catatan)] });
  };
  /** Nomor Faktur harus unik per jenis faktur (dokumen berstatus Dihapus tidak dihitung). */
  const nomorTaken = async (nomor, exceptId) => {
    const n = normalizeNomor(nomor);
    return Boolean(n) && (await all()).some((d) => d.status !== STATUS.DIHAPUS && d.id !== exceptId && normalizeNomor(d.nomorFaktur) === n);
  };
  /** Keluaran: nomor dibuat sistem SETELAH Confirm Sign (saat status menjadi Approved); sebelumnya kosong (status Draft/CREATED). Format simulasi 17 digit = kode transaksi(2) + "00" + tahun(2) + urutan(11) (menirukan contoh Coretax; BUKAN NSFP DJP, struktur perlu dikonfirmasi). */
  const seqByYear = new Map();
  const generateNomor = async (doc) => {
    const yy = String(doc.tahunPajak).slice(-2);
    for (;;) {
      const n = (seqByYear.get(yy) || 0) + 1; seqByYear.set(yy, n);
      const nomor = `${doc.kodeTransaksi}00${yy}${String(n).padStart(11, "0")}`;
      if (!(await nomorTaken(nomor, doc.id))) return nomor;
    }
  };
  const approveOne = async (id, signer, vctx) => {
    if (inFlight.has(id)) return { id, ok: false, message: "Faktur ini sedang diproses." };
    inFlight.add(id);
    try {
      let doc = await repository.get(id);
      if (!doc || doc.kind !== kind) return { id, ok: false, message: "Dokumen tidak ditemukan." };
      if (!can(doc.status, "submit")) return { id, ok: false, status: doc.status, message: blockedReason(doc.status, "submit") };
      if (MASUKAN && (await nomorTaken(doc.nomorFaktur, doc.id))) {
        const msg = "Nomor Faktur sudah digunakan faktur lain.";
        doc = await transition(doc, STATUS.TIDAK_VALID, "Validasi gagal", signer.nama, msg, { validationErrors: [msg] });
        return { id, ok: false, status: doc.status, message: "Validasi gagal.", errors: [msg] };
      }
      const extra = typeof vctx === "function" ? vctx(doc) : vctx;
      const errs = validateSubmit(toForm(doc), { ...ctx, ...extra });
      if (Object.keys(errs).length) {
        const msgs = messagesOf(errs);
        doc = await transition(doc, STATUS.TIDAK_VALID, "Validasi simulasi gagal", signer.nama, msgs.join(" | "), { validationErrors: msgs });
        return { id, ok: false, status: doc.status, message: "Validasi gagal.", errors: msgs };
      }
      doc = await transition(doc, STATUS.DIPROSES, MASUKAN ? "Submit diproses" : "Submit diterima, menunggu Confirm Sign (simulasi)", signer.nama, MASUKAN ? "" : `Penyedia: ${signer.provider}`);
      if (processDelayMs) await new Promise((r) => setTimeout(r, processDelayMs));
      doc = await transition(doc, STATUS.APPROVED, "Submit berhasil — status Approved", signer.nama, MASUKAN ? "Nomor Faktur sesuai isian pengguna (simulasi, bukan NSFP DJP)" : "Nomor Faktur dibuat sistem (simulasi, bukan NSFP DJP)", { ...(MASUKAN ? {} : { nomorFaktur: await generateNomor(doc) }), validationErrors: [], submittedAt: new Date().toISOString(), ...(MASUKAN ? { kredit: KREDIT.BELUM } : {}) });
      return { id, ok: true, status: doc.status, nomorFaktur: doc.nomorFaktur };
    } finally { inFlight.delete(id); }
  };

  return {
    simNote: SIM_NUMBER_NOTE,
    async listDocuments({ masaPajak = null, tahun = null } = {}) {
      return (await all())
        .filter((d) => d.status !== STATUS.DIHAPUS && (!masaPajak || d.masaPajak === Number(masaPajak)) && (!tahun || d.tahunPajak === Number(tahun)))
        .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    },
    async getDocument(id) { const d = await repository.get(id); return d && d.kind === kind && d.status !== STATUS.DIHAPUS ? d : null; },
    /** Simpan Konsep: id kosong = buat; id ada = update record yang sama (tidak membuat duplikat). */
    async saveDraft(payload, vctx = {}) {
      if (MASUKAN && payload.id) {
        const cur = await repository.get(payload.id);
        // Aturan edit Masukan: Always. Faktur Approved tetap boleh diubah; status faktur, status pengkreditan, dan nomor TIDAK berubah.
        if (cur && cur.kind === kind && cur.status === STATUS.APPROVED) {
          const errsA = validateSubmit(toForm({ ...payload, nomorFaktur: cur.nomorFaktur }), { ...ctx, ...vctx });
          if (Object.keys(errsA).length) throw fail("Data faktur tidak valid.", "updateApproved", errsA);
          return repository.save({ ...cur, ...payload, nomorFaktur: cur.nomorFaktur, kind, status: cur.status, kredit: cur.kredit, submittedAt: cur.submittedAt, validationErrors: [],
            riwayat: [...(cur.riwayat || []), entry(cur.status, cur.status, "Data faktur diubah", "Pengguna", "Nomor Faktur, status faktur, dan status pengkreditan tidak berubah")] });
        }
      }
      const errs = validateDraft(toForm(payload));
      if (Object.keys(errs).length) throw fail("Data konsep tidak valid.", "saveDraft", errs);
      if (MASUKAN && (await nomorTaken(payload.nomorFaktur, payload.id))) throw fail("Nomor Faktur sudah digunakan faktur lain.", "saveDraft", { nomorFaktur: "Nomor Faktur sudah digunakan faktur lain." });
      if (payload.id) {
        const cur = await repository.get(payload.id);
        if (!cur) throw fail("Dokumen tidak ditemukan.", "saveDraft");
        if (!can(cur.status, "edit")) throw fail(blockedReason(cur.status, "edit"), "saveDraft");
        return repository.save({ ...payload, kind, status: cur.status, riwayat: [...(cur.riwayat || []), entry(cur.status, cur.status, "Draft diperbarui")] });
      }
      return repository.save({ ...payload, kind, status: STATUS.DRAFT, validationErrors: [], riwayat: [entry(null, STATUS.DRAFT, "Draft dibuat")] });
    },
    /**
     * Submit (dari tabel maupun form — SATU mekanisme). `signer` = { provider, nama } data simulasi; BUKAN kredensial.
     * Mengembalikan hasil PER FAKTUR; kegagalan satu faktur tidak membatalkan atau menyamarkan faktur lain.
     */
    async signAndApprove(ids, signer, vctx = {}) {
      if (MASUKAN && !signer) signer = DEFAULT_SIGNER; // eslint-disable-line no-param-reassign
      if (!signer || !signer.provider || !String(signer.nama || "").trim()) throw fail("Data penandatangan simulasi belum lengkap.", "sign");
      const unique = Array.from(new Set(ids));
      const results = [];
      for (const id of unique) { try { results.push(await approveOne(id, signer, vctx)); } catch (e) { results.push({ id, ok: false, message: e.message || "Proses gagal." }); } }
      return results;
    },
    /** Dari form: simpan (buat/perbarui) lalu proses lewat mekanisme yang sama dengan tabel. */
    async submitSimulation(payload, signer, vctx = {}) {
      const saved = await this.saveDraft(payload);
      const [r] = await this.signAndApprove([saved.id], signer, vctx);
      const doc = await repository.get(saved.id);
      if (!r.ok) { const e = fail(r.message, "submit", r.errors ? Object.fromEntries(r.errors.map((m, i) => [`e${i}`, m])) : undefined); e.docId = saved.id; throw e; }
      return doc;
    },
    /**
     * Credit / Uncredit (hanya Masukan). ATOMIK: seluruh faktur divalidasi dulu; bila ada satu saja yang tidak memenuhi syarat,
     * TIDAK ADA yang berubah dan alasan per faktur dikembalikan. Status faktur (Approved) tidak berubah.
     * Backend kelak wajib menegakkan aturan yang sama dalam satu transaksi database.
     */
    async decideKredit(ids, target) {
      // Transisi bebas antar BELUM_DIPUTUSKAN / DIKREDITKAN / TIDAK_DIKREDITKAN selama faktur APPROVED (Kreditkan, Batal Kredit, Kembalikan ke Approved).
      if (!MASUKAN) throw fail("Pengkreditan hanya tersedia untuk Faktur Pajak Masukan.", "kredit");
      if (![KREDIT.YA, KREDIT.TIDAK, KREDIT.BELUM].includes(target)) throw fail("Keputusan pengkreditan tidak dikenal.", "kredit");
      const unique = Array.from(new Set(ids));
      if (!unique.length) throw fail("Pilih faktur terlebih dahulu.", "kredit");
      const docs = await Promise.all(unique.map((id) => repository.get(id)));
      const results = unique.map((id, i) => {
        const d = docs[i]; let message = null;
        if (!d || d.kind !== kind || d.status === STATUS.DIHAPUS) message = "Dokumen tidak ditemukan.";
        else if (inFlight.has(id)) message = "Faktur sedang diproses.";
        else if (d.status !== STATUS.APPROVED) message = `Faktur berstatus ${statusLabel(d.status)}; hanya faktur Approved yang dapat diproses pengkreditan.`;
        else if ((d.kredit || KREDIT.BELUM) === target) message = `Faktur sudah berstatus ${KREDIT_META[target].label}.`;
        return { id, nomorFaktur: d && d.nomorFaktur, ok: !message, message: message || "Memenuhi syarat" };
      });
      if (results.some((r) => !r.ok)) return { ok: false, applied: false, results };
      unique.forEach((id) => inFlight.add(id));
      const done = [];
      try {
        for (const d of docs) {
          await repository.save({ ...d, kredit: target, riwayat: [...(d.riwayat || []), entry(d.status, d.status, KREDIT_LOG[target], "Pengguna")] });
          done.push(d);
        }
      } catch (e) {
        for (const d of done) await repository.save(d); // rollback: tidak ada kondisi setengah berhasil
        throw fail("Pengkreditan gagal; tidak ada perubahan yang disimpan.", "kredit");
      } finally { unique.forEach((id) => inFlight.delete(id)); }
      return { ok: true, applied: true, results: results.map((r) => ({ ...r, message: "Berhasil" })) };
    },
    /** Sumber data PDF: hanya faktur Masukan yang sudah DIKREDITKAN. Mengunduh TIDAK mengubah status apa pun. */
    async getPdfSource(id) {
      const d = await repository.get(id);
      if (!MASUKAN || !d || d.kind !== kind || d.status === STATUS.DIHAPUS) throw fail("Dokumen tidak ditemukan.", "pdf");
      if (d.kredit !== KREDIT.YA) throw fail("PDF hanya tersedia untuk faktur yang sudah dikreditkan.", "pdf");
      return d;
    },
    /**
     * Amend (hanya Keluaran): dokumen Approved ATAU Cancelled diganti menjadi Faktur Pengganti. Nomor Faktur, Masa/Tahun Pajak,
     * serta Nomor Identitas dan Nama lawan transaksi TIDAK dapat diubah (diambil dari dokumen asli). Setelah tanda tangan simulasi
     * berhasil: status Approved, Jenis Faktur = PENGGANTI. Boleh di-Amend lagi. Validasi gagal TIDAK mengubah dokumen asli.
     */
    async amendDocument(payload, signer, vctx = {}) {
      if (MASUKAN) throw fail("Amend hanya tersedia untuk Faktur Pajak Keluaran.", "amend");
      if (!signer || !signer.provider || !String(signer.nama || "").trim()) throw fail("Data penandatangan simulasi belum lengkap.", "amend");
      const cur = payload && payload.id ? await repository.get(payload.id) : null;
      if (!cur || cur.kind !== kind || cur.status === STATUS.DIHAPUS) throw fail("Dokumen tidak ditemukan.", "amend");
      if (!can(cur.status, "amend")) throw fail(blockedReason(cur.status, "amend"), "amend");
      if (inFlight.has(cur.id)) throw fail("Faktur ini sedang diproses.", "amend");
      const key = PARTY[kind].key;
      if (payload.masaPajak !== cur.masaPajak || payload.tahunPajak !== cur.tahunPajak) throw fail("Tanggal Faktur harus tetap berada pada Masa Pajak semula.", "amend", { tanggalFaktur: "Tanggal Faktur harus tetap berada pada Masa Pajak semula." });
      const next = { ...payload, kind, nomorFaktur: cur.nomorFaktur, masaPajak: cur.masaPajak, tahunPajak: cur.tahunPajak, tipeFaktur: "PENGGANTI",
        [key]: { ...payload[key], tin: (cur[key] || {}).tin, nama: (cur[key] || {}).nama } };
      const errs = validateSubmit(toForm(next), { ...ctx, ...vctx });
      if (Object.keys(errs).length) throw fail("Data faktur tidak valid.", "amend", errs);
      inFlight.add(cur.id);
      try {
        const snap = { at: new Date().toISOString(), status: cur.status, tipeFaktur: cur.tipeFaktur || "NORMAL", tanggalFaktur: cur.tanggalFaktur, totals: cur.totals };
        return await repository.save({ ...cur, ...next, status: STATUS.APPROVED, validationErrors: [], amendCount: (cur.amendCount || 0) + 1, amendSnapshot: [...(cur.amendSnapshot || []), snap],
          riwayat: [...(cur.riwayat || []), entry(cur.status, STATUS.APPROVED, "Amend — Faktur Pengganti diterbitkan", signer.nama, `Penyedia: ${signer.provider}. Nomor Faktur tetap (simulasi)`)] });
      } finally { inFlight.delete(cur.id); }
    },
    /** Hapus (soft-delete -> DIHAPUS, riwayat tetap) hanya untuk status yang mengizinkan. */
    async deleteDocuments(ids) {
      const docs = (await all()).filter((d) => ids.includes(d.id));
      const deleted = []; const blocked = [];
      for (const d of docs) {
        if (can(d.status, "delete") && !inFlight.has(d.id)) { await transition(d, STATUS.DIHAPUS, "Dokumen dihapus"); deleted.push(d.id); } else blocked.push(d.id);
      }
      return { deleted, blocked };
    },
    async unsupported(operation) { throw new ServiceError(`Fungsi "${operation}" belum terintegrasi.`, { code: ERROR_CODES.NOT_CONFIGURED, operation }); },
  };
};
export const keluaranService = createKeluaranService();
export const masukanService = createKeluaranService({ kind: "masukan" });
