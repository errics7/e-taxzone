/**
 * Perhitungan BPA1 (urutan sesuai manual Coretax hal. 24-27 dan nilai pada form referensi client).
 *   Bruto = jumlah 7 komponen; Biaya Jabatan/Pensiun = 5% x Bruto (maks per bulan, lihat bpa1TaxRules);
 *   Pengurang = Biaya + Iuran + Zakat; Neto = Bruto - Pengurang;
 *   Neto Setahun = (Neto + Neto Sebelumnya) [dikali 12/jumlah bulan bila "disetahunkan"];
 *   PKP = Neto Setahun - PTKP (boleh negatif, ditampilkan apa adanya); PPh atas PKP = tarif progresif (PKP <= 0 -> 0);
 *   PPh Terutang = PPh atas PKP [dikali bulan/12 bila "disetahunkan"];
 *   Terutang Bukti Ini = Terutang - Dipotong Sebelumnya; Kurang(Lebih) = Terutang Bukti Ini - Dipotong/Ditanggung Pemerintah.
 * Nama Objek Pajak hanya menentukan batas Biaya Jabatan/Pensiun dan Kode Penghasilan. Jenis Fasilitas belum berpengaruh.
 * Seluruh aturan berstatus verified:false (lihat data/bpa1TaxRules.js). Gross Up BELUM dihitung (tanpa rumus). Backend wajib menghitung ulang.
 */
import {
  BIAYA_JABATAN_PERSEN, BIAYA_JABATAN_MAKS_PER_BULAN, PTKP_PER_STATUS, KODE_PENGHASILAN, hitungTarifProgresif,
} from "./data/bpa1TaxRules";
import { JENIS_PEMOTONGAN } from "./bpa1Constants";

export const BPA1_CALC_SOURCE = { FORMULA: "FRONTEND_FORMULA", BACKEND: "BACKEND" };

export const BPA1_PENDING_RULES = [
  "Gross Up (Tunjangan PPh otomatis)",
  "Penghasilan Neto dari Bukti Pemotongan Sebelumnya (Get Data)",
  "Pengaruh Jenis Fasilitas (DTP/Fasilitas Lainnya) terhadap perhitungan",
];

export const BPA1_UNVERIFIED_RULES = [
  "Batas Biaya Jabatan/Pensiun per bulan", "Nilai PTKP selain TK/0", "Tarif progresif Pasal 17",
  "Rumus penyetahunan", "Pembulatan",
];

const n = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const num = (v) => typeof v === "number" && Number.isFinite(v);

/** Jumlah bulan Masa Pajak Awal s.d. Akhir (tahun sama) atau null. */
export const bpa1Months = (f) => {
  if (![f.masaPajakAwal, f.masaPajakAkhir, f.tahunAwal, f.tahunAkhir].every(num)) return null;
  if (f.tahunAwal !== f.tahunAkhir || f.masaPajakAkhir < f.masaPajakAwal) return null;
  return f.masaPajakAkhir - f.masaPajakAwal + 1;
};

export const defaultBpa1Calculation = (f) => {
  const months = bpa1Months(f);
  const bruto = n(f.gajiPensiun) + n(f.tunjanganPph) + n(f.tunjanganLain) + n(f.honorarium) + n(f.premiAsuransi) + n(f.natura) + n(f.tantiem);
  const cap = BIAYA_JABATAN_MAKS_PER_BULAN[f.namaObjekPajakId];
  const biayaJabatan = num(cap) && months ? Math.min(Math.floor((bruto * BIAYA_JABATAN_PERSEN) / 100), cap * months) : null;
  const pengurang = n(biayaJabatan) + n(f.iuranPensiun) + n(f.zakat);
  const neto = bruto - pengurang;
  const netoSebelumnya = null; // Get Data belum terintegrasi -> dihitung 0
  const disetahunkan = f.jenisPemotongan === JENIS_PEMOTONGAN.DISETAHUNKAN;
  const netoGabung = neto + n(netoSebelumnya);
  const netoSetahun = f.jenisPemotongan && months ? (disetahunkan ? Math.floor((netoGabung * 12) / months) : netoGabung) : null;
  const ptkp = PTKP_PER_STATUS[f.statusPtkp] ?? null;
  const pkp = num(netoSetahun) && num(ptkp) ? netoSetahun - ptkp : null;
  const pphAtasPkp = num(pkp) ? hitungTarifProgresif(pkp) : null;
  const pphTerutang = num(pphAtasPkp) ? (disetahunkan ? Math.floor((pphAtasPkp * months) / 12) : pphAtasPkp) : null;
  const pphTerutangIni = num(pphTerutang) ? pphTerutang - n(f.pphDipotongSebelumnya) : null;
  const pphKurangLebih = num(pphTerutangIni) ? pphTerutangIni - n(f.pphDitanggungPemerintah) : null;
  return {
    jumlahBruto: bruto, biayaJabatan, jumlahPengurang: pengurang, jumlahNeto: neto,
    netoSebelumnya, netoSetahun, ptkp, pkp, pphAtasPkp, pphTerutang, pphTerutangIni, pphKurangLebih,
    kodePenghasilan: KODE_PENGHASILAN[f.namaObjekPajakId] || null,
    partial: !!f.grossUp, // Gross Up belum dihitung
    verified: false,
    source: BPA1_CALC_SOURCE.FORMULA,
  };
};

let impl = defaultBpa1Calculation;
export const configureBpa1Calculation = (fn) => { impl = typeof fn === "function" ? fn : defaultBpa1Calculation; };
export const calculateBpa1 = (form) => ({ ...defaultBpa1Calculation(form), ...impl(form) });
export { num as isNum };
