import React from "react";
import { RequiredMark } from "../EBupot/BpuFormFields";
import { formatRupiah } from "../EBupot/formatUtils";

/** Field dengan label di atas (form E-Faktur 2–3 kolom). Gaya label/error mengikuti FieldRow E-Bupot. */
export function Field({ id, label, required, error, hint, children, className = "" }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={id} className="block text-sm text-gray-700 mb-1">{label}{required && <RequiredMark />}</label>
      {children}
      {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-amber-700">{hint}</p>}
      {error && <p id={`${id}-err`} role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

/** Nilai terhitung baca-saja; `null` = perhitungan belum tersedia (tidak pernah angka tebakan). */
export function ReadOnlyValue({ id, value, money = true, suffix = "" }) {
  const na = value === null || value === undefined;
  return (
    <output id={id} className={`flex items-center justify-end min-h-[34px] text-sm border border-gray-300 rounded px-2 py-1.5 bg-gray-100 tabular-nums ${na ? "text-gray-500 italic justify-start" : "text-gray-800"}`}>
      {na ? "Belum tersedia" : `${money ? "Rp " : ""}${money ? formatRupiah(value) : value}${suffix}`}
    </output>
  );
}

export const rp = (n) => (n === null || n === undefined ? "—" : formatRupiah(n));
