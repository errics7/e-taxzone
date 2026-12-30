import React, { useLayoutEffect, useRef } from "react";
import { FIELD } from "../ui";
import { normalizeNomor, formatNomor, caretAfterDigits } from "./nomorFaktur";

/** Input Nomor Faktur: hanya angka, format otomatis XX.XX.XX.XXX-XXXXXXX, paste aman, kursor tidak melompat. */
export default function NomorFakturInput({ id, value, onChange, disabled, invalid, describedBy }) {
  const ref = useRef(null);
  const caret = useRef(null); // jumlah digit di kiri kursor setelah perubahan terakhir
  useLayoutEffect(() => {
    if (caret.current !== null && ref.current && document.activeElement === ref.current) {
      const pos = caretAfterDigits(ref.current.value, caret.current);
      ref.current.setSelectionRange(pos, pos);
    }
    caret.current = null;
  });
  const handle = (e) => {
    const raw = e.target.value;
    const pos = e.target.selectionStart ?? raw.length;
    caret.current = normalizeNomor(raw.slice(0, pos)).length;
    onChange(formatNomor(raw));
  };
  return (
    <input ref={ref} id={id} type="text" inputMode="numeric" autoComplete="off" placeholder="XX.XX.XX.XXX-XXXXXXX" maxLength={24} disabled={disabled}
      value={value} onChange={handle} aria-invalid={invalid || undefined} aria-describedby={describedBy}
      className={`${FIELD} w-full tabular-nums ${invalid ? "border-red-500" : ""}`} />
  );
}
