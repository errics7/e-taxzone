/**
 * Konstanta antarmuka E-Bupot MP (Bukti Pemotongan Bulanan Pegawai Tetap).
 * Bukan data master perpajakan: daftar Status PTKP, NITKU, tarif, dan aturan perhitungan
 * TIDAK ada di sini (lihat mpService.js dan mpCalculationService.js).
 */
import { FACILITY, STATUS } from "../bpuConstants";

export const MP_ROOT = "/home/ebupot/mp";
export const MP_MENU_LABEL = "Bukti Pemotongan Bulanan Pegawai Tetap";
export const MP_MENU_TOOLTIP =
  "Gunakan menu ini untuk pemotongan bulanan bagi Pegawai Tetap atau Penerima Pensiun atau Tunjangan Hari Tua/Jaminan Hari Tua Berkala termasuk PNS atau Anggota TNI atau Anggota Polri atau Pejabat Negara atau Pensiunannya, menggunakan Tarif Efektif.";
export const MP_PAGE_TITLE = "EBUPOT MP (Monthly Payment)";

export const MP_ROUTES = {
  root: MP_ROOT,
  list: (variant) => `${MP_ROOT}/${variant}`,
  create: `${MP_ROOT}/formulir/baru`,
  view: (id) => `${MP_ROOT}/formulir/${id}`,
  edit: (id) => `${MP_ROOT}/formulir/${id}/ubah`,
  amend: (id) => `${MP_ROOT}/formulir/${id}/ganti`,
};

export const MP_VARIANTS = {
  "belum-terbit": { title: "EBUPOT MP BELUM TERBIT", crumb: "Belum Terbit", selectable: true, emptyText: "Tidak ada data yang ditemukan." },
  diterbitkan: { title: "EBUPOT MP DITERBITKAN", crumb: "Diterbitkan", selectable: true, emptyText: "Tidak ada data yang ditemukan." },
  "tidak-valid": { title: "EBUPOT MP TIDAK VALID", crumb: "Tidak Valid", selectable: false, emptyText: "Tidak ada data yang ditemukan." },
};

export const MP_COLUMNS = [
  { key: "masaBulan", label: "Masa Pajak", type: "select", sort: "bulan", width: "min-w-[130px]" },
  { key: "masaTahun", label: "Tahun Pajak", type: "select", sort: "number", width: "min-w-[130px]" },
  { key: "nomor", label: "Nomor Pemotongan", type: "text", sort: "text", width: "min-w-[170px]" },
  { key: "nama", label: "Nama Pegawai", type: "text", sort: "text", width: "min-w-[200px]" },
  { key: "npwp", label: "NPWP", type: "text", sort: "text", width: "min-w-[180px]" },
  { key: "status", label: "Status", type: "select", sort: "text", width: "min-w-[170px]" },
  { key: "ttd", label: "Status Tanda Tangan Elektronik", type: "select", sort: "text", width: "min-w-[210px]" },
  { key: "nitku", label: "NITKU", type: "select", sort: "text", width: "min-w-[220px]" },
];

export const MP_CHIP_LABELS = {
  masaBulan: "Masa Pajak",
  masaTahun: "Tahun Pajak",
  nomor: "Nomor Pemotongan",
  nama: "Nama Pegawai",
  npwp: "NPWP",
  status: "Status",
  ttd: "Status Tanda Tangan Elektronik",
  nitku: "NITKU",
};

/** Urutan sesuai arahan pengguna. Di MP ketiganya dapat dipilih (DTP tidak dinonaktifkan seperti di BPPU). */
export const MP_FACILITY_OPTIONS = [
  { value: FACILITY.OTHER, label: "Fasilitas Lainnya" },
  { value: FACILITY.DTP, label: "PPh Ditanggung Pemerintah (DTP)" },
  { value: FACILITY.NONE, label: "Tanpa Fasilitas" },
];

export const MP_BUPOT_STATUS_OPTIONS = [
  { value: "NORMAL", label: "NORMAL" },
  { value: "PEMBETULAN", label: "PEMBETULAN" },
];

export const PEGAWAI_ASING_OPTIONS = [
  { value: "YA", label: "Ya" },
  { value: "TIDAK", label: "Tidak" },
];

export { STATUS };
