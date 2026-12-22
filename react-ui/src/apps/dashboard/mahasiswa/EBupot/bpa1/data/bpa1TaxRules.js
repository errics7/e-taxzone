/**
 * Aturan hitung BPA1 yang dipakai frontend. SEMUA nilai di sini BELUM diverifikasi client (verified:false).
 * Sumber tiap nilai dicatat agar mudah dikonfirmasi dan diganti (atau dilepas bila backend yang menghitung):
 *  - "SCREENSHOT": terlihat pada form referensi client (aplikasi simulasi Routind) dengan contoh angka.
 *  - "REGULASI"   : ketentuan umum PPh Pasal 21 yang TIDAK terlihat pada screenshot; perlu konfirmasi client.
 */
export const BPA1_RULES = { verified: false };

// SCREENSHOT: Biaya Jabatan/Pensiun = 5% x Penghasilan Bruto (1.376.000 -> 68.800).
export const BIAYA_JABATAN_PERSEN = 5;
// REGULASI (perlu konfirmasi): batas per bulan. Pegawai tetap Rp500.000/bulan, pensiunan Rp200.000/bulan.
export const BIAYA_JABATAN_MAKS_PER_BULAN = {
  PEGAWAI_TETAP: 500000,
  PEGAWAI_TETAP_DAERAH_TERTENTU: 500000,
  PENSIUNAN_TERATUR: 200000,
};

// SCREENSHOT: TK/0 = 54.000.000. REGULASI (perlu konfirmasi): status lain.
export const PTKP_PER_STATUS = {
  "TK/0": 54000000, "TK/1": 58500000, "TK/2": 63000000, "TK/3": 67500000,
  "K/0": 58500000, "K/1": 63000000, "K/2": 67500000, "K/3": 72000000,
};

// REGULASI (perlu konfirmasi): tarif progresif Pasal 17 (batas atas PKP, tarif %).
export const TARIF_PROGRESIF = [
  { sampai: 60000000, persen: 5 },
  { sampai: 250000000, persen: 15 },
  { sampai: 500000000, persen: 25 },
  { sampai: 5000000000, persen: 30 },
  { sampai: Infinity, persen: 35 },
];

// SCREENSHOT: KAP 411121-100 terisi pada ketiga Nama Objek Pajak.
export const KODE_PENGHASILAN = {
  PEGAWAI_TETAP: "411121-100",
  PENSIUNAN_TERATUR: "411121-100",
  PEGAWAI_TETAP_DAERAH_TERTENTU: "411121-100",
};

export const hitungTarifProgresif = (pkp) => {
  if (!(pkp > 0)) return 0;
  let sisa = pkp; let batasBawah = 0; let total = 0;
  for (const b of TARIF_PROGRESIF) {
    const bagian = Math.min(sisa, b.sampai - batasBawah);
    total += (bagian * b.persen) / 100;
    sisa -= bagian; batasBawah = b.sampai;
    if (sisa <= 0) break;
  }
  return Math.floor(total); // pembulatan ke rupiah: perlu konfirmasi
};
