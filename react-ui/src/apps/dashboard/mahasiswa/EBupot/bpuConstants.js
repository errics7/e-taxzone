/**
 * Konstanta antarmuka E-Bupot BPPU (bukan data master perpajakan).
 * Daftar Nama Objek Pajak, tarif, KAP, dan NITKU TIDAK ada di sini: semuanya
 * harus berasal dari data master backend (lihat ebupotService.js).
 */

export const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

/** Tiga tahun: tahun berjalan dan dua tahun sebelumnya (dinamis, bukan angka statis). */
export const getTaxYearOptions = (now = new Date()) => {
  const y = now.getFullYear();
  return [y, y - 1, y - 2];
};

/**
 * Opsi Masa Pajak gabungan "Bulan Tahun": dua tahun (tahun berjalan dan tahun sebelumnya), dinamis mengikuti tanggal
 * sekarang. Urutan: terbaru di atas (Desember tahun berjalan) sampai Januari tahun sebelumnya.
 * Nilai disimpan terpisah di form: masaPajak (1..12) dan tahun (angka). Key hanya untuk komponen dropdown.
 */
export const masaPajakKey = (bulan, tahun) => (bulan && tahun ? `${tahun}-${bulan}` : "");
export const masaPajakLabel = (bulan, tahun) => (bulan && tahun ? `${BULAN[bulan - 1]} ${tahun}` : "");
export const getMasaPajakOptions = (now = new Date()) => {
  const y = now.getFullYear();
  const out = [];
  for (let yr = y; yr >= y - 1; yr -= 1) {
    for (let m = 12; m >= 1; m -= 1) out.push({ value: masaPajakKey(m, yr), label: masaPajakLabel(m, yr), bulan: m, tahun: yr });
  }
  return out;
};

export const FACILITY = { OTHER: "OTHER", DTP: "DTP", NONE: "NONE" };

export const FACILITY_OPTIONS = [
  { value: FACILITY.OTHER, label: "Fasilitas Lainnya" },
  { value: FACILITY.DTP, label: "PPh Ditanggung Pemerintah (DTP)", disabled: true, tooltip: "Pilihan ini belum tersedia." },
  { value: FACILITY.NONE, label: "Tanpa Fasilitas" },
];

/** Dari screenshot referensi Coretax. Belum tentu mencakup seluruh master data Coretax. */
export const DOCUMENT_TYPES = [
  "Akta Perjanjian",
  "Akta Rapat Umum Pemegang Saham",
  "Bukti Pembayaran",
  "Dokumen Ketentuan Peraturan Perpajakan",
  "Dokumen Lainnya",
  "Dokumen Pemberian Fasilitas Lainnya",
  "Faktur Pajak",
  "Jasa Giro",
  "Kontrak",
  "Pengumuman",
  "Surat Keputusan",
  "Surat Pernyataan",
  "Surat Tagihan",
  "Trade Confirmation",
];

export const STATUS = {
  DRAFT: "Draft",
  READY: "Siap Ditandatangani",
  NORMAL: "Normal",
  REPLACEMENT: "Pengganti",
  CANCELLED: "Dibatalkan",
  DELETED: "Dihapus",
};

// Pengelompokan status per halaman (label selain Draft/Siap Ditandatangani perlu konfirmasi).
export const STATUS_BY_VARIANT = {
  "belum-terbit": [STATUS.DRAFT, STATUS.READY],
  diterbitkan: [STATUS.NORMAL, STATUS.REPLACEMENT],
  "tidak-valid": [STATUS.CANCELLED, STATUS.DELETED],
};

export const variantOfStatus = (status) =>
  Object.keys(STATUS_BY_VARIANT).find((v) => STATUS_BY_VARIANT[v].includes(status)) || "belum-terbit";

export const TTD = { NOT_SIGNED: "Belum Ditandatangani", SIGNED: "Sudah Ditandatangani" };
export const TTD_OPTIONS = [TTD.NOT_SIGNED, TTD.SIGNED];

export const STATUS_STYLE = {
  [STATUS.DRAFT]: "bg-yellow-100 text-yellow-800",
  [STATUS.READY]: "bg-blue-100 text-blue-800",
  [STATUS.NORMAL]: "bg-green-100 text-green-800",
  [STATUS.REPLACEMENT]: "bg-blue-100 text-blue-800",
  [STATUS.CANCELLED]: "bg-red-100 text-red-800",
  [STATUS.DELETED]: "bg-gray-100 text-gray-800",
  [TTD.NOT_SIGNED]: "bg-gray-100 text-gray-800",
  [TTD.SIGNED]: "bg-green-100 text-green-800",
};

export const COLUMNS = [
  { key: "masaBulan", label: "Masa Pajak (Bulan)", type: "select", sort: "bulan", width: "min-w-[150px]" },
  { key: "masaTahun", label: "Masa Pajak (Tahun)", type: "select", sort: "number", width: "min-w-[150px]" },
  { key: "nomor", label: "Nomor Pemotongan", type: "text", sort: "text", width: "min-w-[170px]" },
  { key: "status", label: "Status", type: "select", sort: "text", width: "min-w-[170px]" },
  { key: "ttd", label: "Status Tanda Tangan Elektronik", type: "select", sort: "text", width: "min-w-[210px]" },
  { key: "nitku", label: "NITKU/Nomor Identitas Sub Unit Organisasi", type: "select", sort: "text", width: "min-w-[260px]" },
  { key: "jenisPajak", label: "Jenis Pajak", type: "select", sort: "text", width: "min-w-[180px]" },
];

export const VARIANTS = {
  "belum-terbit": { title: "EBUPOT BPU BELUM TERBIT", crumb: "Belum Terbit", selectable: true, emptyText: "Tidak ada data yang ditemukan." },
  diterbitkan: { title: "EBUPOT BPU DITERBITKAN", crumb: "Diterbitkan", selectable: true, emptyText: "Tidak ada data yang ditemukan." },
  "tidak-valid": { title: "EBUPOT BPU TIDAK VALID", crumb: "Tidak Valid", selectable: false, emptyText: "Tidak ada data yang ditemukan." },
};

export const ROUTES = {
  root: "/home/ebupot",
  list: (variant) => `/home/ebupot/bppu/${variant}`,
  create: "/home/ebupot/bppu/formulir/baru",
  view: (id) => `/home/ebupot/bppu/formulir/${id}`,
  edit: (id) => `/home/ebupot/bppu/formulir/${id}/ubah`,
  amend: (id) => `/home/ebupot/bppu/formulir/${id}/ganti`,
};

/** Hak ubah per status — KEPUTUSAN: perlu dikonfirmasi dengan ketentuan backend/Coretax. */
export const EDITABLE_STATUS = [STATUS.DRAFT, STATUS.READY];
export const canEdit = (status) => EDITABLE_STATUS.includes(status);

/**
 * Aksi siklus dokumen per status. Pengelompokan mengikuti halaman (Diterbitkan = Normal/Pengganti).
 * KEPUTUSAN: apakah dokumen berstatus "Pengganti" boleh di-Amend/Cancel lagi perlu dikonfirmasi.
 */
export const canIssue = (status) => status === STATUS.READY;
/**
 * Amend hanya 1x (konfirmasi pengguna): hanya dokumen berstatus Normal yang belum pernah diganti.
 * - Dokumen pengganti (status Pengganti) tidak dapat diganti lagi.
 * - Dokumen asli yang sudah diganti ditandai backend lewat `replacedById` (USULAN nama field; perlu disepakati dengan backend).
 * Mengembalikan alasan penolakan, atau null bila boleh. Menerima dokumen/baris: { status, replacedById }.
 */
export const getAmendBlock = (doc) => {
  if (!doc) return "Dokumen tidak ditemukan.";
  if (doc.status === STATUS.REPLACEMENT) return "Dokumen pengganti tidak dapat diganti lagi. Amend hanya dapat dilakukan 1 kali.";
  if (doc.status !== STATUS.NORMAL) return "Hanya dokumen berstatus Normal yang dapat diganti.";
  if (doc.replacedById) return "Dokumen ini sudah pernah diganti. Amend hanya dapat dilakukan 1 kali.";
  return null;
};
export const canAmend = (doc) => getAmendBlock(doc) === null;
export const canCancel = (status) => status === STATUS.NORMAL || status === STATUS.REPLACEMENT;
export const canDownload = (status) => status === STATUS.NORMAL || status === STATUS.REPLACEMENT;
