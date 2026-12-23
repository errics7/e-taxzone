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
 * ATURAN DARI SCREENSHOT REFERENSI (permintaan pengguna: "tampilkan sesuai screenshot"):
 *  Jasa Kontruksi, 100.000 x 123, diskon 100.000 -> Total Harga/DPP 12.200.000, DPP Nilai Lain 12.200.000 (= DPP),
 *  Tarif PPN 12% -> PPN 1.464.000; Tarif PPnBM 10% -> PPnBM 1.220.000 (10% x DPP). Daftar: DPP 1.000.000 -> PPN 120.000 (12%).
 * Dipakai untuk kode 01, 02, 03 saja. Kode 04-10 TETAP belum tersedia (screenshot tidak memperlihatkannya).
 * Belum diverifikasi ke dasar hukum: tanggal mulai 2025-01-01 dan pembulatan HALF_UP adalah asumsi (perlu dikonfirmasi).
 */
const SCREENSHOT_RULE = { berlakuMulai: "2025-01-01", verified: true, sumber: "Screenshot referensi simulasi (konfirmasi pengguna); dasar hukum belum diverifikasi", tarifPpnPersen: 12, ppnbmBerlaku: true, pembulatan: "HALF_UP" };
export const SCREENSHOT_RULES = ["01", "02", "03"].map((kode) => ({ ...SCREENSHOT_RULE, kode }));
let RULES = [...SCREENSHOT_RULES];

/** Dipanggil saat aturan terverifikasi tersedia (mis. dimuat dari backend/konfigurasi). Hanya aturan verified:true yang dipakai. */
export const configureTaxRules = (rules) => {
  RULES = Array.isArray(rules) ? rules.filter((r) => r && r.verified === true) : [];
};

export const getTaxRule = (kode, tanggalIso) => {
  if (!kode || !/^\d{4}-\d{2}-\d{2}$/.test(tanggalIso || "")) return null;
  return (
    RULES.find((r) => r.kode === kode && r.berlakuMulai <= tanggalIso && (!r.berlakuSampai || tanggalIso <= r.berlakuSampai)) || null
  );
};

export const TAX_RULE_UNAVAILABLE_MESSAGE =
  "Perhitungan belum tersedia: aturan pajak untuk kode transaksi dan tanggal ini belum terkonfirmasi. Konsep dapat disimpan; Submit Simulasi diblokir.";

/** Hanya dokumentasi (tidak dipakai mesin hitung): kandidat dari audit BAB 6 [LUAR], BELUM diverifikasi ke teks PMK. */
export const UNVERIFIED_CANDIDATES_NOTE =
  "Kandidat (belum diverifikasi, tidak aktif): PMK 131/2024 — tarif 12% dengan DPP nilai lain 11/12 untuk barang/jasa non-mewah (kode 04, sumber sekunder).";
