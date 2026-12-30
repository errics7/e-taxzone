/** Nomor Faktur: pengguna cukup mengetik angka (maks. 17, mengikuti contoh Coretax); format tampilan XX.XX.XX.XXX-XXXXXXXX dibentuk otomatis. */
export const NOMOR_MAX_DIGITS = 17;
export const NOMOR_PLACEHOLDER = "XX.XX.XX.XXX-XXXXXXXX";
export const normalizeNomor = (v) => String(v || "").replace(/\D/g, "").slice(0, NOMOR_MAX_DIGITS);
const CUTS = [2, 4, 6, 9]; // setelah digit ke-2, 4, 6 -> titik; setelah digit ke-9 -> tanda hubung
export const formatNomor = (v) => {
  const d = normalizeNomor(v);
  let out = "";
  for (let i = 0; i < d.length; i += 1) {
    out += d[i];
    if (i === 8 && d.length > 9) out += "-";
    else if (CUTS.includes(i + 1) && i + 1 < 9 && d.length > i + 1) out += ".";
  }
  return out;
};
export const isNomorComplete = (v) => normalizeNomor(v).length === NOMOR_MAX_DIGITS;
/** Posisi kursor pada teks terformat setelah `n` digit. */
export const caretAfterDigits = (formatted, n) => {
  if (n <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < formatted.length; i += 1) { if (/\d/.test(formatted[i])) { seen += 1; if (seen === n) return i + 1; } }
  return formatted.length;
};
