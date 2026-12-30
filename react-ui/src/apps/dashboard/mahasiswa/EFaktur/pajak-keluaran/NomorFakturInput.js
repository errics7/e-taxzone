import React, { useLayoutEffect, useRef } from "react";
import { FIELD } from "../ui";
import { formatNomor, normalizeNomor, caretAfterDigits, NOMOR_PLACEHOLDER } from "./nomorFaktur";

/** Input Nomor Faktur: hanya angka, diformat otomatis, kursor tidak melompat saat mengedit di tengah. */
export default function NomorFakturInput({ id, value, onChange, disabled, invalid, describedBy }) {
  const ref = useRef(null);
  const caret = useRef(null);
  const shown = formatNomor(value);
  useLayoutEffect(() => { if (caret.current !== null && ref.current && document.activeElement === ref.current) { ref.current.setSelectionRange(caret.current, caret.current); } caret.current = null; });
  const handle = (e) => {
    const raw = e.target.value;
    const pos = e.target.selectionStart ?? raw.length;
    const digitsBefore = normalizeNomor(raw.slice(0, pos)).length;
    const digits = normalizeNomor(raw);
    caret.current = caretAfterDigits(formatNomor(digits), Math.min(digitsBefore, digits.length));
    onChange(digits);
  };
  return (
    <input id={id} ref={ref} type="text" inputMode="numeric" autoComplete="off" value={shown} placeholder={NOMOR_PLACEHOLDER} maxLength={32}
      disabled={disabled} aria-invalid={invalid || undefined} aria-describedby={describedBy} onChange={handle}
      className={`${FIELD} w-full ${disabled ? "bg-gray-100 text-gray-700" : ""} ${invalid ? "border-red-500" : ""}`} />
  );
}
