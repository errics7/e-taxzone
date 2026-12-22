import { BULAN } from "../../EBupot/bpuConstants";
import { defaultPeriod } from "../efakturConstants";

/** Kolom Pajak Masukan (tahap awal; belum final — perlu dikonfirmasi). */
export const masukanColumns = [
  { key: "npwpPenjual", label: "NPWP Penjual", sortable: true, filter: "text" },
  { key: "namaPenjual", label: "Nama Penjual", filter: "text" },
  { key: "nomorFaktur", label: "Nomor Faktur Pajak", sortable: true, filter: "text" },
  { key: "tanggalFaktur", label: "Tanggal Faktur Pajak", sortable: true, filter: "date" },
  { key: "masaPajak", label: "Masa Pajak", sortable: true, filter: "select", options: BULAN },
  { key: "tahun", label: "Tahun", filter: "text" },
];

export const masukanProfile = () => {
  const p = defaultPeriod();
  const idx = BULAN.indexOf(p.bulan);
  const bulan = idx > 0 ? [BULAN[idx - 1], p.bulan] : [p.bulan]; // bawaan referensi: dua masa terakhir
  return { kind: "masukan", title: "Pajak Masukan", columns: masukanColumns, defaults: { bulan, tahun: p.tahun }, exportPrefix: "pajak-masukan" };
};
