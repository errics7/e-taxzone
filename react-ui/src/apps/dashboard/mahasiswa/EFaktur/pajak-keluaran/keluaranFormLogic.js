/** Logika form Faktur Pajak Keluaran (murni, tanpa React) agar dapat diuji. */
import { BULAN } from "../../EBupot/bpuConstants";
import { FIXED, KODE_CONFIG, SPECIAL_KEYS, STATUS, PARTY } from "./keluaranConstants";
import { getTaxRule } from "./keluaranTaxRules";
import { normalizeNomor, isNomorComplete } from "./nomorFaktur";
import { calcTotals, calcLine, grossOf } from "./keluaranCalculation";

const newId = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `i-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`);
export const emptySpecial = () => ({ referensiFasilitas: "", keteranganAktiva: "", alasanPemilihan: "" });

export const emptyKeluaranForm = (todayIso = "") => ({
  id: null, status: STATUS.DRAFT, nomorFaktur: "", uangMuka: false, pelunasan: false, kodeTransaksi: "", tanggalFaktur: todayIso,
  referensi: "", alamatId: "", kodeBisnis: "", tipeFaktur: FIXED.tipeFaktur,
  pembeli: { tin: "", nama: "", alamat: "", kodePos: "", email: "" },
  khusus: emptySpecial(), items: [],
});

export const newItem = () => ({ id: newId(), tipe: "BARANG", nama: "", kodeItem: "", satuan: "", hargaSatuan: null, kuantitas: 1, diskon: null, dppLainManual: false, dppLain: null, tarifPpnbm: null });

/** Uang Muka & Pelunasan saling eksklusif. */
export const setUangMuka = (f, on) => ({ ...f, uangMuka: on, pelunasan: on ? false : f.pelunasan });
export const setPelunasan = (f, on) => ({ ...f, pelunasan: on, uangMuka: on ? false : f.uangMuka });

/** Masa & Tahun Pajak murni dari tanggal faktur yang dipilih (bukan tanggal sekarang). */
export const derivePeriod = (iso) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || "")) return { masaPajak: null, masaLabel: "", tahunPajak: null };
  const [y, m] = iso.split("-").map(Number);
  return { masaPajak: m, masaLabel: BULAN[m - 1], tahunPajak: y };
};

export const hasSpecialData = (f) => SPECIAL_KEYS.some((k) => String(f.khusus[k] || "").trim() !== "");
/** Ganti kode: kosongkan field khusus kode lama; item yang tipenya tidak diizinkan kode baru ditandai oleh validasi. */
export const changeKode = (f, kode) => ({ ...f, kodeTransaksi: kode, khusus: emptySpecial() });
export const allowedTipe = (kode) => (KODE_CONFIG[kode] && KODE_CONFIG[kode].only) || null;

export const isValidTin = (v) => /^\d{15,16}$/.test(String(v || "")); // NPWP 15/16 digit atau NIK 16 digit — perlu dikonfirmasi
export const isValidEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || ""));

export const getRuleFor = (f) => getTaxRule(f.kodeTransaksi, f.tanggalFaktur);
export const getCalc = (f) => calcTotals(f.items, getRuleFor(f));

export const validateItem = (it, ctx = {}) => {
  const e = {};
  if (!String(it.nama || "").trim()) e.nama = "Nama wajib diisi.";
  if (it.hargaSatuan === null || it.hargaSatuan === undefined || it.hargaSatuan === "") e.hargaSatuan = "Harga Satuan wajib diisi.";
  if (!(Number(it.kuantitas) > 0)) e.kuantitas = "Kuantitas harus lebih besar dari nol.";
  if ((Number(it.diskon) || 0) > grossOf(it)) e.diskon = "Diskon tidak boleh melebihi nilai transaksi sebelum diskon.";
  if (ctx.satuanRequired && !it.satuan) e.satuan = "Satuan wajib dipilih.";
  if (ctx.kodeItemRequired && !it.kodeItem) e.kodeItem = "Kode Item wajib dipilih.";
  if (ctx.only && it.tipe !== ctx.only) e.tipe = "Kode transaksi ini hanya mengizinkan Barang.";
  if (it.dppLainManual && (it.dppLain === null || it.dppLain === undefined || it.dppLain === "")) e.dppLain = "DPP Lainnya wajib diisi bila diisi manual.";
  if (Number(it.dppLain) < 0) e.dppLain = "DPP Lainnya tidak boleh negatif.";
  if (Number(it.tarifPpnbm) < 0 || Number(it.tarifPpnbm) > 100) e.tarifPpnbm = "Tarif PPnBM harus 0–100%.";
  return e;
};

/** Draft boleh belum lengkap; hanya hal yang membuat dokumen tak dapat ditempatkan/rusak yang ditolak. */
export const validateDraft = (f) => {
  const e = {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.tanggalFaktur || "")) e.tanggalFaktur = "Tanggal Faktur wajib diisi (menentukan Masa & Tahun Pajak).";
  if (normalizeNomor(f.nomorFaktur).length !== String(f.nomorFaktur || "").replace(/\D/g, "").length) e.nomorFaktur = "Nomor Faktur maksimal 17 digit angka.";
  if (f.pembeli.tin && !isValidTin(f.pembeli.tin)) e.tin = "Format TIN/NPWP-NIK tidak valid (15–16 digit angka).";
  if (f.pembeli.email && !isValidEmail(f.pembeli.email)) e.email = "Format email tidak valid.";
  return e;
};

export const validateSubmit = (f, ctx = {}) => {
  const e = validateDraft(f);
  // Keluaran: nomor dibuat sistem setelah Confirm Sign (kosong saat Submit/Draft). Masukan: nomor dari penjual, diisi pengguna (wajib lengkap).
  if (ctx.nomorRequired && !isNomorComplete(f.nomorFaktur)) e.nomorFaktur = "Nomor Faktur wajib diisi 17 digit angka.";
  if (!f.kodeTransaksi) e.kodeTransaksi = "Kode Transaksi wajib dipilih.";
  if (!f.pembeli.tin) e.tin = "TIN / NPWP-NIK wajib diisi.";
  const pl = ctx.partyLabel || "Pembeli";
  if (!String(f.pembeli.nama).trim()) e.nama = `Nama ${pl} wajib diisi.`;
  if (!String(f.pembeli.alamat).trim()) e.alamatPembeli = `Alamat ${pl} wajib diisi.`;
  if (ctx.alamatRequired && !f.alamatId) e.alamatId = "Alamat wajib dipilih.";
  if (ctx.kodeBisnisRequired && !f.kodeBisnis) e.kodeBisnis = "Kode Bisnis wajib dipilih.";
  const cfg = KODE_CONFIG[f.kodeTransaksi];
  if (cfg && cfg.special) cfg.special.forEach((s) => { if (s.required && !String(f.khusus[s.key] || "").trim()) e[s.key] = `${s.label} wajib diisi.`; });
  if (f.items.length === 0) e.items = "Tambahkan minimal satu barang/jasa.";
  const bad = f.items.findIndex((it) => Object.keys(validateItem(it, { ...ctx, only: allowedTipe(f.kodeTransaksi) })).length);
  if (bad >= 0) e.items = `Item ke-${bad + 1} belum valid. Periksa kembali melalui Edit.`;
  if (f.kodeTransaksi && !e.tanggalFaktur && !getRuleFor(f)) e.calc = "Perhitungan belum tersedia untuk kode transaksi dan tanggal ini (aturan belum terkonfirmasi). Submit diblokir.";
  return e;
};

/** Payload dokumen (satu bentuk untuk repositori/backend nanti). Nilai tetap & turunan DISIMPAN, bukan hanya ditampilkan. */
export const buildPayload = (f, kind = "keluaran") => {
  const p = derivePeriod(f.tanggalFaktur);
  const calc = getCalc(f);
  return {
    id: f.id || undefined,
    status: f.status,
    nomorFaktur: normalizeNomor(f.nomorFaktur), // disimpan HANYA angka (tanpa titik/strip); format hanya tampilan
    uangMuka: f.uangMuka, pelunasan: f.pelunasan,
    kodeTransaksi: f.kodeTransaksi, tanggalFaktur: f.tanggalFaktur,
    tipeFaktur: f.tipeFaktur || FIXED.tipeFaktur, masaPajak: p.masaPajak, tahunPajak: p.tahunPajak,
    referensi: f.referensi, alamatId: f.alamatId, kodeBisnis: f.kodeBisnis,
    [PARTY[kind].key]: { ...f.pembeli, jenisIdentitas: FIXED.jenisIdentitas, negara: FIXED.negara }, // form memakai kunci internal "pembeli" untuk lawan transaksi
    khusus: { ...f.khusus },
    items: f.items.map((it) => ({ ...it })),
    totals: {
      totalHarga: calc.totalHarga, totalDiskon: calc.totalDiskon, totalDpp: calc.totalDpp, totalDppNilaiLain: calc.totalDppNilaiLain,
      totalPpn: calc.totalPpn, totalPpnbm: calc.totalPpnbm, totalKeseluruhan: calc.totalKeseluruhan,
    },
    calculation: { available: calc.available, verified: calc.available },
    simulasi: true,
  };
};

export const docToForm = (d, kind = "keluaran") => ({
  ...emptyKeluaranForm(""), id: d.id, status: d.status, nomorFaktur: normalizeNomor(d.nomorFaktur), kredit: d.kredit || null, uangMuka: !!d.uangMuka, pelunasan: !!d.pelunasan,
  kodeTransaksi: d.kodeTransaksi || "", tanggalFaktur: d.tanggalFaktur || "", referensi: d.referensi || "", alamatId: d.alamatId || "", kodeBisnis: d.kodeBisnis || "", tipeFaktur: d.tipeFaktur || FIXED.tipeFaktur,
  pembeli: { tin: "", nama: "", alamat: "", kodePos: "", email: "", ...(d[PARTY[kind].key] || {}) },
  riwayat: d.riwayat || [], validationErrors: d.validationErrors || [], khusus: { ...emptySpecial(), ...(d.khusus || {}) }, items: (d.items || []).map((i) => ({ ...i })),
});

export { calcLine };
