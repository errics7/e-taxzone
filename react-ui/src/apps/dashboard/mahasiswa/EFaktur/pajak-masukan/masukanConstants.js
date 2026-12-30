/** Rute & judul Faktur Pajak Masukan (simulasi). Alur dan form SAMA dengan Pajak Keluaran; lawan transaksi = Penjual. */
import { EFAKTUR_ROOT } from "../efakturConstants";

export const MASUKAN_ROOT = `${EFAKTUR_ROOT}/pajak-masukan`;
export const MASUKAN_ROUTES = {
  list: MASUKAN_ROOT,
  baru: `${MASUKAN_ROOT}/formulir/baru`,
  ubah: (id) => `${MASUKAN_ROOT}/formulir/${id}/ubah`,
  lihat: (id) => `${MASUKAN_ROOT}/formulir/${id}`,
};
export const MASUKAN_TITLE = "Faktur Pajak Masukan";

/** Status pengkreditan: TERPISAH dari status faktur (Draft/Approved). Hanya faktur Approved yang dapat diputuskan. */
export const KREDIT = { BELUM: "BELUM_DIPUTUSKAN", YA: "DIKREDITKAN", TIDAK: "TIDAK_DIKREDITKAN" };
export const KREDIT_META = {
  BELUM_DIPUTUSKAN: { label: "Belum Diputuskan", cls: "bg-amber-100 text-amber-800" },
  DIKREDITKAN: { label: "Dikreditkan", cls: "bg-green-100 text-green-800" },
  TIDAK_DIKREDITKAN: { label: "Tidak Dikreditkan", cls: "bg-gray-200 text-gray-700" },
};

/** Status Faktur Masukan yang ditampilkan: SATU status (Created, Approved, Credited, Uncredited). Penyimpanan tetap status faktur + keputusan kredit. */
export const MASUKAN_STATUS_CLS = {
  CREATED: "bg-amber-100 text-amber-800", APPROVED: "bg-green-100 text-green-800", CREDITED: "bg-blue-100 text-blue-800", UNCREDITED: "bg-gray-200 text-gray-700",
};
export const masukanStatus = (doc) => {
  if (!doc) return null;
  if (doc.status === "APPROVED") {
    const k = doc.kredit || KREDIT.BELUM;
    if (k === KREDIT.YA) return { label: "Credited", cls: MASUKAN_STATUS_CLS.CREDITED };
    if (k === KREDIT.TIDAK) return { label: "Uncredited", cls: MASUKAN_STATUS_CLS.UNCREDITED };
    return { label: "Approved", cls: MASUKAN_STATUS_CLS.APPROVED };
  }
  return null; // status lain: pakai STATUS_META
};
