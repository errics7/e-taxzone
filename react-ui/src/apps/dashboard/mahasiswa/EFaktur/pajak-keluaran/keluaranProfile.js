import { FAKTUR_STATUS, KELUARAN_PROFILE_DEFAULTS, defaultPeriod } from "../efakturConstants";

/** Kolom Pajak Keluaran (tahap awal; belum final — perlu dikonfirmasi terhadap form faktur). */
export const keluaranColumns = [
  { key: "npwpPembeli", label: "NPWP Pembeli / Identitas Lainnya", sortable: true, filter: "text" },
  { key: "namaPembeli", label: "Nama Pembeli", filter: "text" },
  { key: "kodeTransaksi", label: "Kode Transaksi", sortable: true, filter: "text" },
  { key: "nomorFaktur", label: "Nomor Faktur Pajak", sortable: true, filter: "text" },
  { key: "tanggalFaktur", label: "Tanggal Faktur Pajak", filter: "date" },
];

export const keluaranProfile = () => {
  const p = defaultPeriod();
  return {
    kind: "keluaran",
    title: "Pajak Keluaran",
    columns: keluaranColumns,
    statusOptions: FAKTUR_STATUS,
    defaults: { bulan: [p.bulan], tahun: p.tahun, status: KELUARAN_PROFILE_DEFAULTS.status },
    exportPrefix: "pajak-keluaran",
  };
};
