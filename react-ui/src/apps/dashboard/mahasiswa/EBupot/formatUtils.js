/**
 * Util format & parsing bersama (Rupiah, persen, tanggal) untuk semua modul E-Bupot (BPPU, MP).
 * Tidak berisi aturan perpajakan.
 */
export const MAX_DPP_DIGITS = 15;
export const MAX_TARIF_DECIMALS = 4; // KEPUTUSAN: manual tidak menyebut batas desimal tarif

/* ---------- tanggal ---------- */
export const toIsoLocal = (d) => {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
export const todayIso = (now = new Date()) => toIsoLocal(now);
export const formatDateId = (iso) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || "")) return "";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
};

/* ---------- angka ---------- */
export const sanitizeDigits = (text) => String(text ?? "").replace(/\D/g, "").slice(0, MAX_DPP_DIGITS);
export const parseRupiah = (text) => {
  const digits = sanitizeDigits(text).replace(/^0+(?=\d)/, "");
  return digits === "" ? null : Number(digits);
};
export const formatRupiah = (n) => (n === null || n === undefined || Number.isNaN(n) ? "" : new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(n));

/** Teks tarif: angka dengan koma desimal (juga menerima titik). Hasil teks bersih. */
export const sanitizePercentText = (text) => {
  let t = String(text ?? "").replace(/\./g, ",").replace(/[^\d,]/g, "");
  const i = t.indexOf(",");
  if (i >= 0) t = t.slice(0, i + 1) + t.slice(i + 1).replace(/,/g, "").slice(0, MAX_TARIF_DECIMALS);
  return t.slice(0, 8);
};
export const parsePercent = (text) => {
  const t = sanitizePercentText(text);
  if (t === "" || t === ",") return null;
  const n = Number(t.replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
export const formatPercent = (n) => (n === null || n === undefined ? "" : String(n).replace(".", ","));

