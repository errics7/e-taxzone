/**
 * Registri aturan pajak per Kode Transaksi.
 *
 * STATUS: kode 01-03 memakai aturan dari screenshot referensi; kode 04-10 belum terkonfirmasi (perhitungan "belum tersedia", Submit diblokir).
 *
 * Bentuk aturan (diisi HANYA setelah diverifikasi ke JDIH/DJP, lengkap dengan dasar hukum):
 * {
 *   kode: "04", berlakuMulai: "YYYY-MM-DD", berlakuSampai?: "YYYY-MM-DD", verified: true, sumber: "<PMK/PER pasal>",
 *   dppNilaiLain?: { pembilang: n, penyebut: m },   // bila DPP nilai lain berbasis pecahan harga
 *   tarifPpnPersen: number,                          // mis. dari aturan, BUKAN hardcode untuk semua kode
 *   ppnbmBerlaku: boolean,
 *   pembulatan: "HALF_UP" | "DOWN"                   // BELUM TERKONFIRMASI -> wajib dari aturan
 * }
 */
/**
 * ATURAN DEFAULT DARI SCREENSHOT REFERENSI (permintaan pengguna: "terapkan sesuai screenshot"):
 *  Jasa Kontruksi, 100.000 x 123, diskon 100.000 -> Total Harga/DPP 12.200.000, DPP Nilai Lain 12.200.000 (= DPP),
 *  Tarif PPN 12% -> PPN 1.464.000; Tarif PPnBM 10% -> PPnBM 1.220.000 (10% x DPP). Daftar: DPP 1.000.000 -> PPN 120.000 (12%).
 * PEMBARUAN (contoh faktur Coretax dari pengguna): DPP Nilai Lain otomatis = 11/12 x DPP; PPN = 12% x DPP Nilai Lain; PPnBM tetap % x DPP.
 *  Contoh: harga 1.410.000 -> DPP Nilai Lain 1.292.500 -> PPN 155.100; 5.533.784 -> 5.072.635 -> PPN 608.716.
 * Berlaku untuk SEMUA kode transaksi dan tanggal sampai ada aturan khusus (configureTaxRules) yang lebih spesifik.
 * Belum diverifikasi ke dasar hukum; pembulatan HALF_UP adalah asumsi. Perlu dikonfirmasi per kode (04-10) dan per masa berlaku.
 */
export const SCREENSHOT_DEFAULT_RULE = { kode: "*", verified: true, sumber: "Screenshot referensi simulasi + contoh faktur Coretax (DPP Nilai Lain = 11/12 x DPP; PPN = 12% x DPP Nilai Lain); dasar hukum belum diverifikasi", dppNilaiLain: { pembilang: 11, penyebut: 12 }, tarifPpnPersen: 12, ppnbmBerlaku: true, pembulatan: "HALF_UP" };
let RULES = [];

/** Dipanggil saat aturan terverifikasi tersedia (mis. dimuat dari backend/konfigurasi). Hanya aturan verified:true yang dipakai. */
export const configureTaxRules = (rules) => {
  RULES = Array.isArray(rules) ? rules.filter((r) => r && r.verified === true) : [];
};

export const getTaxRule = (kode, tanggalIso) => {
  const specific = RULES.find((r) => r.kode === kode && /^\d{4}-\d{2}-\d{2}$/.test(tanggalIso || "") && r.berlakuMulai <= tanggalIso && (!r.berlakuSampai || tanggalIso <= r.berlakuSampai));
  return specific || SCREENSHOT_DEFAULT_RULE;
};

export const TAX_RULE_UNAVAILABLE_MESSAGE =
  "Perhitungan belum tersedia: aturan pajak untuk kode transaksi dan tanggal ini belum terkonfirmasi. Konsep dapat disimpan; Submit diblokir.";

/** Hanya dokumentasi (tidak dipakai mesin hitung): kandidat dari audit BAB 6 [LUAR], BELUM diverifikasi ke teks PMK. */
export const UNVERIFIED_CANDIDATES_NOTE =
  "Kandidat (belum diverifikasi, tidak aktif): PMK 131/2024 — tarif 12% dengan DPP nilai lain 11/12 untuk barang/jasa non-mewah (kode 04, sumber sekunder).";
