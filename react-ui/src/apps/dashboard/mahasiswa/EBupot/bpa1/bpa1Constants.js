/**
 * Konstanta antarmuka E-Bupot BPA1 (Bukti Pemotongan Masa Pajak Desember/Masa Pajak Terakhir A1).
 * Bukan aturan perpajakan: rumus (Biaya Jabatan, Gross Up, PTKP, tarif Pasal 17, penyetahunan) TIDAK ada di sini.
 */
import { FACILITY, STATUS } from "../bpuConstants";

export const BPA1_ROOT = "/home/ebupot/bpa1";
export const BPA1_MENU_LABEL = "BPA1";
export const BPA1_MENU_TOOLTIP =
  "Gunakan menu untuk pemotongan PPh Pasal 21 bagi Pegawai Tetap atau Penerima Pensiun atau Tunjangan Hari Tua/Jaminan Hari Tua berkala untuk Masa Pajak Desember atau Masa Pajak terakhir.";
export const BPA1_PAGE_TITLE = "EBUPOT BPA1";

export const BPA1_ROUTES = {
  root: BPA1_ROOT,
  list: (variant) => `${BPA1_ROOT}/${variant}`,
  create: `${BPA1_ROOT}/formulir/baru`,
  view: (id) => `${BPA1_ROOT}/formulir/${id}`,
  edit: (id) => `${BPA1_ROOT}/formulir/${id}/ubah`,
  amend: (id) => `${BPA1_ROOT}/formulir/${id}/ganti`,
};

export const BPA1_VARIANTS = {
  "belum-terbit": { title: "EBUPOT BPA1 BELUM TERBIT", crumb: "Belum Terbit", selectable: true, emptyText: "Tidak ada data yang ditemukan." },
  diterbitkan: { title: "EBUPOT BPA1 DITERBITKAN", crumb: "Diterbitkan", selectable: true, emptyText: "Tidak ada data yang ditemukan." },
  "tidak-valid": { title: "EBUPOT BPA1 TIDAK VALID", crumb: "Tidak Valid", selectable: false, emptyText: "Tidak ada data yang ditemukan." },
};

// Kunci masaBulan/masaTahun dipakai daftar bersama (filter bawaan) = Masa Pajak AWAL.
export const BPA1_COLUMNS = [
  { key: "masaBulan", label: "Masa Pajak Awal (Bulan)", type: "select", sort: "bulan", width: "min-w-[170px]" },
  { key: "masaTahun", label: "Masa Pajak Awal (Tahun)", type: "select", sort: "number", width: "min-w-[170px]" },
  { key: "akhirBulan", label: "Masa Pajak Akhir (Bulan)", type: "text", sort: "bulan", width: "min-w-[170px]" },
  { key: "akhirTahun", label: "Masa Pajak Akhir (Tahun)", type: "text", sort: "number", width: "min-w-[170px]" },
  { key: "nomor", label: "Nomor Pemotongan", type: "text", sort: "text", width: "min-w-[170px]" },
  { key: "status", label: "Status", type: "select", sort: "text", width: "min-w-[170px]" },
  { key: "ttd", label: "Status Tanda Tangan Elektronik", type: "select", sort: "text", width: "min-w-[210px]" },
  { key: "nitku", label: "NITKU/Nomor Identitas Sub Unit Organisasi", type: "select", sort: "text", width: "min-w-[240px]" },
];

export const BPA1_CHIP_LABELS = {
  masaBulan: "Masa Pajak Awal (Bulan)",
  masaTahun: "Masa Pajak Awal (Tahun)",
  akhirBulan: "Masa Pajak Akhir (Bulan)",
  akhirTahun: "Masa Pajak Akhir (Tahun)",
  nomor: "Nomor Pemotongan",
  status: "Status",
  ttd: "Status Tanda Tangan Elektronik",
  nitku: "NITKU/Nomor Identitas Sub Unit Organisasi",
};

export const YA_TIDAK_OPTIONS = [
  { value: "YA", label: "Ya" },
  { value: "TIDAK", label: "Tidak" },
];

/** Pegawai Asing dan Bekerja di Lebih dari Satu Pemberi Kerja: urutan mengikuti form terbaru (Tidak, lalu Ya). */
export const BPA1_PEGAWAI_ASING_OPTIONS = [
  { value: "TIDAK", label: "Tidak" },
  { value: "YA", label: "Ya" },
];

/** Tiga pilihan dari arahan pengguna (urutan tetap). Dampak ke perhitungan BELUM diaktifkan. */
export const BPA1_FACILITY_OPTIONS = [
  { value: FACILITY.OTHER, label: "Fasilitas Lainnya" },
  { value: FACILITY.DTP, label: "PPh Pasal 21 Ditanggung Pemerintah (DTP)" },
  { value: FACILITY.NONE, label: "Tanpa Fasilitas" },
];

export const JENIS_PEMOTONGAN = { KURANG: "KURANG_SETAHUN", DISETAHUNKAN: "DISETAHUNKAN", PENUH: "SETAHUN_PENUH" };
export const BPA1_JENIS_PEMOTONGAN_OPTIONS = [
  { value: JENIS_PEMOTONGAN.KURANG, label: "Kurang dari Setahun" },
  { value: JENIS_PEMOTONGAN.DISETAHUNKAN, label: "Kurang dari setahun yang penghasilannya disetahunkan" },
  { value: JENIS_PEMOTONGAN.PENUH, label: "Setahun Penuh" },
];

export { STATUS, FACILITY };
