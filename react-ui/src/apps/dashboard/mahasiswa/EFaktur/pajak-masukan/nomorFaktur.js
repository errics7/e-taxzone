/**
 * Nomor Faktur Pajak (diinput pengguna): hanya angka, 16 digit, tampilan XX.XX.XX.XXX-XXXXXXX.
 * Satu-satunya definisi format untuk frontend; backend harus memakai normalisasi yang sama (hapus semua non-digit, 16 digit).
 */
export const NOMOR_DIGITS = 16;
export const NOMOR_FORMAT_HINT = "Format XX.XX.XX.XXX-XXXXXXX (16 digit angka).";
const GROUPS = [2, 2, 2, 3, 7];
const SEPS = [".", ".", ".", "-"];

/** Ambil angka saja (huruf, titik, spasi, tanda hubung dibuang), maksimum 16 digit. */
export const normalizeNomor = (text) => String(text === null || text === undefined ? "" : text).replace(/\D/g, "").slice(0, NOMOR_DIGITS);

/** Format progresif dari angka; tanpa pemisah di ujung (nyaman diketik & dihapus). */
export const formatNomor = (text) => {
  const d = normalizeNomor(text);
  let out = ""; let pos = 0;
  for (let i = 0; i < GROUPS.length && pos < d.length; i += 1) {
    out += (i > 0 ? SEPS[i - 1] : "") + d.slice(pos, pos + GROUPS[i]);
    pos += GROUPS[i];
  }
  return out;
};
export const isNomorComplete = (text) => normalizeNomor(text).length === NOMOR_DIGITS;
/** Posisi kursor (di teks terformat) setelah `digitCount` angka. */
export const caretAfterDigits = (formatted, digitCount) => {
  if (digitCount <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < formatted.length; i += 1) { if (/\d/.test(formatted[i])) { seen += 1; if (seen === digitCount) return i + 1; } }
  return formatted.length;
};
