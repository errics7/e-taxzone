/* global BigInt */
/**
 * Satu-satunya sumber perhitungan Faktur Pajak Masukan (modal, tabel, ringkasan, service memakai fungsi ini).
 * Aturan tahap ini (ketentuan pemilik proyek):
 *  - DPP: default = Total Harga (setelah diskon); bila pengguna mengisi sendiri (dppManual) nilainya TIDAK ditimpa.
 *  - DPP Lainnya: default mengikuti DPP; bila dppLainManual, memakai input pengguna dan tidak ditimpa perubahan DPP.
 *  - PPN = DPP Lainnya × 12%, otomatis (tidak diinput). Pembulatan HALF_UP ke rupiah — PERLU DISAMAKAN dengan backend.
 *  - PPnBM: nominal manual (tidak dihitung, tidak ada tarif yang diasumsikan).
 *  - Total Faktur = Total DPP + Total PPN + Total PPnBM (definisi yang sama dengan modul E-Faktur lain).
 * Bilangan bulat BigInt: bebas galat floating point.
 */
export const TARIF_PPN_PERSEN = 12;
export const PEMBULATAN = "HALF_UP";

const toInt = (n) => BigInt(Math.round(Number(n) || 0));
const roundDiv = (num, den) => { const q = num / den; const r = num % den; return r * 2n >= den ? q + 1n : q; };
export const qtyToHundredths = (qty) => Math.round((Number(qty) || 0) * 100);
export const grossOf = (item) => Number(roundDiv(toInt(item.hargaSatuan) * BigInt(qtyToHundredths(item.kuantitas)), 100n));
export const ppnOf = (dppLain) => Number(roundDiv(BigInt(Math.max(0, Math.round(Number(dppLain) || 0))) * BigInt(TARIF_PPN_PERSEN), 100n));

export const calcLine = (item) => {
  const bruto = grossOf(item);
  const diskon = Math.round(Number(item.diskon) || 0);
  const totalHarga = bruto - diskon;
  const dppAuto = totalHarga;
  const dpp = item.dppManual ? Math.round(Number(item.dpp) || 0) : dppAuto;
  const dppLainAuto = dpp;
  const dppLain = item.dppLainManual ? Math.round(Number(item.dppLain) || 0) : dppLainAuto;
  const ppn = ppnOf(dppLain);
  const ppnbm = Math.round(Number(item.ppnbm) || 0);
  return { bruto, totalHarga, diskon, dppAuto, dpp, dppLainAuto, dppLain, tarifPpn: TARIF_PPN_PERSEN, ppn, ppnbm };
};

export const calcTotals = (items) => {
  const lines = items.map(calcLine);
  const sum = (k) => lines.reduce((a, l) => a + l[k], 0);
  const t = { lines, totalHarga: sum("totalHarga"), totalDiskon: sum("diskon"), totalDpp: sum("dpp"), totalDppLain: sum("dppLain"), totalPpn: sum("ppn"), totalPpnbm: sum("ppnbm") };
  t.totalKeseluruhan = t.totalDpp + t.totalPpn + t.totalPpnbm;
  return t;
};
