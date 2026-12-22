/**
 * Konstanta antarmuka E-Bupot BP21 (Bukti Pemotongan Selain Pegawai Tetap).
 * Bukan data master perpajakan: Nama Objek Pajak, pemetaan Jenis/Kode/Sifat/DPP/Tarif/KAP-KJS,
 * dan rumus Pajak Penghasilan TIDAK ada di sini (lihat bp21Service.js, data/bp21MasterProvider.js,
 * bp21CalculationService.js) karena belum diberikan.
 */
import { FACILITY, STATUS } from "../bpuConstants";

export const BP21_ROOT = "/home/ebupot/bp21";
export const BP21_GROUP_LABEL = "Pemotongan Secara Digunggung";
export const BP21_MENU_LABEL = "BP 21 - Bukti Pemotongan Selain Pegawai Tetap";
export const BP21_MENU_TOOLTIP = "Gunakan menu ini untuk pemotongan PPh Pasal 21 Final dan Tidak Final untuk selain Pegawai Tetap";
export const BP21_PAGE_TITLE = "EBUPOT BP21";

export const BP21_ROUTES = {
  root: BP21_ROOT,
  list: (variant) => `${BP21_ROOT}/${variant}`,
  create: `${BP21_ROOT}/formulir/baru`,
  view: (id) => `${BP21_ROOT}/formulir/${id}`,
  edit: (id) => `${BP21_ROOT}/formulir/${id}/ubah`,
  amend: (id) => `${BP21_ROOT}/formulir/${id}/ganti`,
};

export const BP21_VARIANTS = {
  "belum-terbit": { title: "EBUPOT BP21 BELUM TERBIT", crumb: "Belum Terbit", selectable: true, emptyText: "Tidak ada data yang ditemukan." },
  diterbitkan: { title: "EBUPOT BP21 DITERBITKAN", crumb: "Diterbitkan", selectable: true, emptyText: "Tidak ada data yang ditemukan." },
  "tidak-valid": { title: "EBUPOT BP21 TIDAK VALID", crumb: "Tidak Valid", selectable: false, emptyText: "Tidak ada data yang ditemukan." },
};

export const BP21_COLUMNS = [
  { key: "masaBulan", label: "Masa Pajak (Bulan)", type: "select", sort: "bulan", width: "min-w-[150px]" },
  { key: "masaTahun", label: "Masa Pajak (Tahun)", type: "select", sort: "number", width: "min-w-[150px]" },
  { key: "nomor", label: "Nomor Pemotongan", type: "text", sort: "text", width: "min-w-[170px]" },
  { key: "status", label: "Status", type: "select", sort: "text", width: "min-w-[170px]" },
  { key: "ttd", label: "Status Tanda Tangan Elektronik", type: "select", sort: "text", width: "min-w-[210px]" },
  { key: "nitku", label: "NITKU/Nomor Identitas Sub Unit Organisasi", type: "select", sort: "text", width: "min-w-[240px]" },
];

export const BP21_CHIP_LABELS = {
  masaBulan: "Masa Pajak (Bulan)",
  masaTahun: "Masa Pajak (Tahun)",
  nomor: "Nomor Pemotongan",
  status: "Status",
  ttd: "Status Tanda Tangan Elektronik",
  nitku: "NITKU/Nomor Identitas Sub Unit Organisasi",
};

/** Tiga pilihan dan urutan dari arahan pengguna; urutan tidak boleh diubah. */
export const BP21_FACILITY = { OTHER: FACILITY.OTHER, DTP: FACILITY.DTP, SKB: "SKB" };
export const BP21_FACILITY_OPTIONS = [
  { value: BP21_FACILITY.OTHER, label: "Fasilitas Lainnya" },
  { value: BP21_FACILITY.DTP, label: "PPh Ditanggung Pemerintah (DTP)" },
  { value: BP21_FACILITY.SKB, label: "Surat Keterangan Bebas (SKB) Pemotongan PPh Pasal 21" },
];

export { STATUS };
