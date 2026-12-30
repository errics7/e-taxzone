/**
 * Konstanta Faktur Pajak Keluaran (simulasi E-TaxZone — BUKAN faktur pajak resmi).
 * Sumber: audit "Faktur Pajak Keluaran E-TaxZone" (BAB 3, 5, 7) + task. Label [USUL] = rekomendasi desain, bukan aturan pajak.
 */
import { EFAKTUR_ROOT } from "../efakturConstants";

export const KELUARAN_ROOT = `${EFAKTUR_ROOT}/pajak-keluaran`;
export const KELUARAN_ROUTES = {
  list: KELUARAN_ROOT,
  baru: `${KELUARAN_ROOT}/formulir/baru`,
  ubah: (id) => `${KELUARAN_ROOT}/formulir/${id}/ubah`,
  lihat: (id) => `${KELUARAN_ROOT}/formulir/${id}`,
  ganti: (id) => `${KELUARAN_ROOT}/formulir/${id}/ganti`,
};
export const KELUARAN_TITLE = "Faktur Pajak Keluaran";
/** Lawan transaksi: Keluaran = Pembeli, Masukan = Penjual (simulasi: pengguna membuat keduanya; tanpa akun lawan transaksi). */
export const PARTY = {
  keluaran: { key: "pembeli", label: "Pembeli" },
  masukan: { key: "penjual", label: "Penjual" },
};
export const SIM_BADGE = "SIMULASI";
export const SIM_NUMBER_NOTE = "Nomor referensi simulasi — bukan NSFP resmi DJP.";

/** Nama kode persis sesuai task/audit BAB 3. */
export const KODE_TRANSAKSI = [
  { kode: "01", label: "Kepada Selain Pemungut PPN" },
  { kode: "02", label: "Kepada Pemungut PPN Instansi Pemerintah" },
  { kode: "03", label: "Kepada Pemungut PPN Selain Pemerintah" },
  { kode: "04", label: "Dasar Pengenaan Pajak Nilai Lain" },
  { kode: "05", label: "Besaran Tertentu" },
  { kode: "06", label: "Orang Pribadi Pemegang Paspor Luar Negeri" },
  { kode: "07", label: "Penyerahan dengan fasilitas PPN/PPnBM tidak dipungut atau ditanggung pemerintah" },
  { kode: "08", label: "Penyerahan dengan fasilitas dibebaskan PPN/PPnBM" },
  { kode: "09", label: "Penyerahan aktiva berdasarkan Pasal 16D UU PPN" },
  { kode: "10", label: "Penyerahan lainnya" },
];
export const kodeLabel = (kode) => {
  const k = KODE_TRANSAKSI.find((x) => x.kode === kode);
  return k ? `${k.kode} - ${k.label}` : "";
};

/**
 * Perubahan form per kode — SEMUA [USUL] (audit BAB 5). Tidak ada tarif/formula di sini.
 *  info          : catatan di bawah dropdown (audit BAB 8 butir 1)
 *  only          : pembatasan Tipe item (09 = hanya Barang)
 *  special       : field tambahan {key,label,required?,multiline?}
 */
export const KODE_CONFIG = {
  "01": { info: "Pembeli bukan pemungut PPN." },
  "02": { info: "Pemungut: Instansi Pemerintah. Pastikan pembeli memang instansi pemerintah." },
  "03": { info: "Pemungut: selain Pemerintah. Pastikan pembeli memang pemungut PPN." },
  "04": { info: "DPP memakai nilai lain. Jenis transaksi dan formulanya belum terkonfirmasi." },
  "05": { info: "PPN dihitung dengan besaran tertentu. Daftar dan besarannya belum terkonfirmasi." },
  "06": { info: "Orang pribadi pemegang paspor luar negeri. Isian paspor belum didukung (jenis identitas tetap NPWP/NIK pada tahap ini)." },
  "07": { info: "Fasilitas tidak dipungut atau ditanggung pemerintah.", special: [{ key: "referensiFasilitas", label: "Referensi dokumen fasilitas" }] },
  "08": { info: "Fasilitas dibebaskan.", special: [{ key: "referensiFasilitas", label: "Referensi dokumen fasilitas" }] },
  "09": { info: "Penyerahan aktiva Pasal 16D. Tipe item dibatasi Barang.", only: "BARANG", special: [{ key: "keteranganAktiva", label: "Keterangan aktiva" }] },
  "10": { info: "Jangan dipakai sebagai pilihan cadangan bebas.", special: [{ key: "alasanPemilihan", label: "Alasan pemilihan", required: true }] },
};
export const SPECIAL_KEYS = ["referensiFasilitas", "keteranganAktiva", "alasanPemilihan"];

/** Status simulasi → pemetaan ke status Coretax (BAB 7). `rules` = aturan per status. */
export const STATUS = {
  DRAFT: "DRAFT",
  SIAP: "SIAP_DIPROSES",
  DIPROSES: "DIPROSES",
  APPROVED: "APPROVED",
  TIDAK_VALID: "TIDAK_VALID",
  DIBATALKAN: "DIBATALKAN",
  DIHAPUS: "DIHAPUS",
  AMENDED: "AMENDED",
};
export const STATUS_META = {
  DRAFT: { label: "Created", coretax: "CREATED", cls: "bg-amber-100 text-amber-800", edit: true, delete: true, submit: true, cancel: false, replace: false, amend: false },
  SIAP_DIPROSES: { label: "Created", coretax: "CREATED", cls: "bg-sky-100 text-sky-800", edit: true, delete: true, submit: true, cancel: false, replace: false, amend: false },
  DIPROSES: { label: "Signing in Process", coretax: "SIGNING_IN_PROCESS", cls: "bg-blue-100 text-blue-800", edit: false, delete: false, submit: false, cancel: false, replace: false, amend: false },
  APPROVED: { label: "Approved", coretax: "APPROVED", cls: "bg-green-100 text-green-800", edit: false, delete: false, submit: false, cancel: false /* belum tersedia */, replace: false /* belum tersedia */, amend: true },
  TIDAK_VALID: { label: "Saved_Invalid", coretax: "SAVED_INVALID", cls: "bg-red-100 text-red-800", edit: true, delete: true, submit: true, cancel: false, replace: false, amend: false },
  DIBATALKAN: { label: "Cancelled", coretax: "CANCELLED", cls: "bg-gray-200 text-gray-700", edit: false, delete: false, submit: false, cancel: false, replace: false, amend: true },
  AMENDED: { label: "Amended", coretax: "AMENDED", cls: "bg-purple-100 text-purple-800", edit: false, delete: false, submit: false, cancel: false, replace: false, amend: false },
  DIHAPUS: { label: "Deleted", coretax: "DELETED", cls: "bg-gray-200 text-gray-700", edit: false, delete: false, submit: false, cancel: false, replace: false, amend: false },
};

/** Transisi status yang sah (ditegakkan service; backend nanti memegang aturan yang sama). Pengganti/pembatalan belum diimplementasikan. */
export const ALLOWED_TRANSITIONS = {
  DRAFT: ["DIPROSES", "TIDAK_VALID", "DIHAPUS"],
  SIAP_DIPROSES: ["DIPROSES", "TIDAK_VALID", "DIHAPUS"],
  TIDAK_VALID: ["DIPROSES", "TIDAK_VALID", "DIHAPUS"],
  DIPROSES: ["APPROVED", "TIDAK_VALID"],
  APPROVED: [], // DIBATALKAN / pengganti: menunggu aturan bisnis
  DIBATALKAN: [], DIHAPUS: [], AMENDED: [],
};
export const coretaxCode = (s) => (STATUS_META[s] ? STATUS_META[s].coretax : s);
export const statusLabel = (s) => (STATUS_META[s] ? STATUS_META[s].label : s);
export const can = (status, action) => Boolean(STATUS_META[status] && STATUS_META[status][action]);
export const blockedReason = (status, action) =>
  `Status "${statusLabel(status)}" tidak mengizinkan ${{ edit: "pengubahan", delete: "penghapusan", submit: "submit", amend: "Amend" }[action] || action}.`;

export const TIPE_ITEM = { BARANG: "Barang", JASA: "Jasa" };
export const TIPE_FAKTUR_LABEL = { NORMAL: "Normal", PENGGANTI: "Pengganti" };
export const FIXED = { tipeFaktur: "NORMAL", jenisIdentitas: "NIK", negara: "INDONESIA" };
