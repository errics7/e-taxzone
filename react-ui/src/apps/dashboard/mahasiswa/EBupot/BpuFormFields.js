import React, { useRef, useState } from "react";
import { ExpandMore, ExpandLess, CalendarMonth, Close } from "@mui/icons-material";
import { FIELD, FOCUS } from "./ui";
import {
  formatRupiah, parseRupiah, sanitizeDigits, sanitizePercentText, parsePercent, formatPercent, formatDateId,
} from "./formatUtils";

export function FormSection({ title, children }) {
  const [open, setOpen] = useState(true);
  const rid = `sec-${title.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <section className="bg-white border border-gray-200 rounded-lg shadow-sm mb-4" aria-labelledby={`${rid}-h`}>
      <h2 id={`${rid}-h`} className="m-0">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls={rid}
          className={`w-full flex items-center justify-between px-4 py-3 text-left rounded-lg text-sm font-semibold text-blue-900 ${FOCUS}`}>
          {title}
          {open ? <ExpandLess fontSize="small" /> : <ExpandMore fontSize="small" />}
        </button>
      </h2>
      {/* hidden (bukan unmount) agar nilai dan error tetap ada saat diciutkan */}
      <div id={rid} hidden={!open} className="px-4 pb-4 pt-1 border-t border-gray-100">{children}</div>
    </section>
  );
}

/** Penanda wajib diisi: simbol merah (visual), teks tersembunyi untuk pembaca layar. Label tetap warna tema. */
export const RequiredMark = () => (
  <>
    <span className="text-red-600" aria-hidden="true" data-required-mark>*</span>
    <span className="sr-only"> (wajib diisi)</span>
  </>
);

export function FieldRow({ id, label, required, error, hint, children }) {
  return (
    <div className="grid gap-1 md:gap-4 md:grid-cols-[minmax(0,280px)_minmax(0,1fr)] items-start py-2">
      <label htmlFor={id} className="text-sm text-gray-700 md:pt-2">
        {label}{required && <RequiredMark />}
      </label>
      <div className="min-w-0">
        {children}
        {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-amber-700">{hint}</p>}
        {error && <p id={`${id}-err`} role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
      </div>
    </div>
  );
}

export const describe = (id, { error, hint } = {}) => [error && `${id}-err`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined;

export function TextInput({ id, value, onChange, disabled, readOnly, invalid, describedBy, maxLength = 200 }) {
  const inactive = disabled || readOnly;
  return (
    <input id={id} type="text" value={value} maxLength={maxLength} disabled={disabled} readOnly={readOnly} aria-invalid={invalid || undefined} aria-describedby={describedBy}
      onChange={(e) => onChange(e.target.value)}
      className={`${FIELD} w-full ${inactive ? "bg-gray-100 text-gray-700" : ""} ${invalid ? "border-red-500" : ""}`} />
  );
}

const AffixBox = ({ prefix, suffix, inactive, invalid, children }) => (
  <div className={`flex items-stretch border rounded overflow-hidden ${invalid ? "border-red-500" : "border-gray-300"} ${inactive ? "bg-gray-100" : "bg-white focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500"}`}>
    {prefix && <span className="px-3 flex items-center text-sm text-gray-600 bg-gray-50 border-r border-gray-300" aria-hidden="true">{prefix}</span>}
    {children}
    {suffix && <span className="px-3 flex items-center text-sm text-gray-600 bg-gray-50 border-l border-gray-300" aria-hidden="true">{suffix}</span>}
  </div>
);

const bareInput = "flex-1 min-w-0 text-sm px-2 py-1.5 bg-transparent focus:outline-none";

/** Rupiah: tampil "2.000.000", nilai yang dilaporkan ke atas adalah angka murni (2000000). */
export function MoneyInput({ id, value, onChange, disabled, readOnly, invalid, describedBy }) {
  const inactive = disabled || readOnly;
  return (
    <AffixBox prefix="Rp" inactive={inactive} invalid={invalid}>
      <input id={id} type="text" inputMode="numeric" autoComplete="off" disabled={disabled} readOnly={readOnly} aria-invalid={invalid || undefined} aria-describedby={describedBy}
        value={formatRupiah(value)} placeholder="0"
        onChange={(e) => onChange(parseRupiah(sanitizeDigits(e.target.value)))}
        className={`${bareInput} text-right tabular-nums ${inactive ? "text-gray-700" : ""}`} />
    </AffixBox>
  );
}

/** Persentase: tampil "2,5" + sufiks %, nilai ke atas berupa angka (2.5). */
export function PercentInput({ id, value, onChange, disabled, readOnly, invalid, describedBy }) {
  const inactive = disabled || readOnly;
  const [text, setText] = useState(formatPercent(value));
  const [prev, setPrev] = useState(value);
  // Sinkron saat render (bukan di effect) agar tidak ada satu frame nilai lama saat objek pajak berganti.
  if (value !== prev) {
    setPrev(value);
    if (parsePercent(text) !== value) setText(formatPercent(value));
  }
  return (
    <AffixBox suffix="%" inactive={inactive} invalid={invalid}>
      <input id={id} type="text" inputMode="decimal" autoComplete="off" disabled={disabled} readOnly={readOnly} aria-invalid={invalid || undefined} aria-describedby={describedBy}
        value={text} placeholder="0"
        onChange={(e) => { const t = sanitizePercentText(e.target.value); setText(t); onChange(parsePercent(t)); }}
        className={`${bareInput} text-right tabular-nums ${inactive ? "text-gray-700" : ""}`} />
    </AffixBox>
  );
}

/**
 * Date picker: seluruh kotak dapat diklik untuk membuka kalender, tidak dapat diketik,
 * dan tanggal setelah `max` tidak dapat dipilih.
 */
export function DateField({ id, value, onChange, max, disabled, readOnly, invalid, describedBy }) {
  const ref = useRef(null);
  const inactive = disabled || readOnly;
  const open = () => { try { ref.current && ref.current.showPicker && ref.current.showPicker(); } catch (e) { /* abaikan: browser tanpa showPicker */ } };
  return (
    <div className={`relative flex items-center border rounded ${inactive ? "bg-gray-100" : "bg-white"} ${invalid ? "border-red-500" : "border-gray-300"} ${inactive ? "" : "focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500"}`}>
      <span className={`flex-1 min-w-0 text-sm px-2 py-1.5 ${value ? "text-gray-900" : "text-gray-400"}`} aria-hidden="true">{value ? formatDateId(value) : "dd/mm/yyyy"}</span>
      {!inactive && value && (
        <button type="button" aria-label="Hapus tanggal" onClick={() => onChange("")} className={`relative z-20 p-1 mr-1 rounded text-gray-500 hover:bg-gray-100 ${FOCUS}`}><Close sx={{ fontSize: 16 }} /></button>
      )}
      <span className="px-2 text-blue-900" aria-hidden="true"><CalendarMonth fontSize="small" /></span>
      <input ref={ref} id={id} type="date" value={value || ""} max={max} disabled={disabled || readOnly} aria-invalid={invalid || undefined} aria-describedby={describedBy}
        onClick={open}
        onKeyDown={(e) => {
          if (e.key === "Tab") return;
          e.preventDefault();
          if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") open();
        }}
        onPaste={(e) => e.preventDefault()}
        onChange={(e) => { const v = e.target.value; if (v && max && v > max) return; onChange(v); }}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-default" />
    </div>
  );
}
