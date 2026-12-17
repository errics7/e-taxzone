import React, { useEffect, useMemo, useRef, useState } from "react";
import { Tooltip } from "@mui/material";
import { ExpandMore } from "@mui/icons-material";
import { FIELD } from "./ui";

/**
 * Dropdown aksesibel (pola ARIA combobox/listbox) dengan opsi pencarian,
 * opsi disabled yang tetap tampil + tooltip, dan keadaan kosong/loading.
 * option: { value, label, disabled?, tooltip?, keywords? }  (keywords = teks tambahan yang ikut dicari, mis. kode)
 */
export default function Combobox({
  id, value, valueLabel, options, onChange, searchable = false, disabled = false, readOnly = false,
  placeholder = "Pilih salah satu", emptyMessage = "Tidak ada pilihan.", loading = false, invalid = false, describedBy, ariaLabel,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const wrapRef = useRef(null);
  const listRef = useRef(null);
  const selected = options.find((o) => o.value === value);
  const shownLabel = selected ? selected.label : valueLabel || "";

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q) || (o.keywords || "").toLowerCase().includes(q)) : options;
  }, [options, query]);

  const enabledIdx = (list) => list.map((o, i) => (o.disabled ? -1 : i)).filter((i) => i >= 0);
  const inactive = disabled || readOnly;

  useEffect(() => {
    if (!open) return;
    const i = visible.findIndex((o) => o.value === value && !o.disabled);
    setActive(i >= 0 ? i : (enabledIdx(visible)[0] ?? -1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, query]);

  useEffect(() => {
    if (open && active >= 0 && listRef.current) {
      const el = listRef.current.querySelector(`[data-idx="${active}"]`);
      if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" });
    }
  }, [active, open]);

  const close = () => { setOpen(false); setQuery(""); };
  const choose = (o) => { if (!o || o.disabled) return; onChange(o.value, o); close(); };

  const move = (dir) => {
    const idx = enabledIdx(visible);
    if (!idx.length) return;
    const pos = idx.indexOf(active);
    setActive(idx[(pos + dir + idx.length) % idx.length]);
  };

  const onKeyDown = (e) => {
    if (inactive) return;
    if (e.key === "ArrowDown") { e.preventDefault(); if (!open) setOpen(true); else move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (!open) setOpen(true); else move(-1); }
    else if (e.key === "Enter") { if (open) { e.preventDefault(); choose(visible[active]); } else if (!searchable) { e.preventDefault(); setOpen(true); } }
    else if (e.key === " " && !searchable) { e.preventDefault(); if (open) choose(visible[active]); else setOpen(true); }
    else if (e.key === "Escape") { if (open) { e.preventDefault(); e.stopPropagation(); close(); } } // Escape menutup dropdown saja, bukan dialog induk
    else if (e.key === "Tab") close();
  };

  const listId = `${id}-listbox`;
  return (
    <div
      ref={wrapRef}
      className="relative"
      onBlur={(e) => { if (!wrapRef.current.contains(e.relatedTarget)) close(); }}
    >
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete={searchable ? "list" : "none"}
        aria-activedescendant={open && active >= 0 ? `${id}-opt-${active}` : undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-label={ariaLabel}
        autoComplete="off"
        readOnly={!searchable || inactive}
        disabled={disabled}
        placeholder={placeholder}
        value={open && searchable ? query : shownLabel}
        onChange={(e) => { setQuery(e.target.value); if (!open) setOpen(true); }}
        onClick={() => { if (!inactive) setOpen((o) => !o); }}
        onKeyDown={onKeyDown}
        className={`${FIELD} w-full pr-8 ${inactive ? "bg-gray-100 text-gray-700" : "cursor-pointer"} ${invalid ? "border-red-500" : ""}`}
      />
      <ExpandMore fontSize="small" className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" aria-hidden="true" />
      {open && !inactive && (
        <ul id={listId} ref={listRef} role="listbox" className="absolute z-30 mt-1 w-full max-h-60 overflow-auto bg-white border border-gray-300 rounded shadow-lg py-1 text-sm">
          {loading && <li className="px-3 py-2 text-gray-500">Memuat data...</li>}
          {!loading && visible.length === 0 && <li className="px-3 py-2 text-gray-500" role="presentation">{query ? "Tidak ada hasil yang cocok." : emptyMessage}</li>}
          {!loading && visible.map((o, i) => {
            const li = (
              <li
                key={o.value}
                id={`${id}-opt-${i}`}
                data-idx={i}
                role="option"
                aria-selected={o.value === value}
                aria-disabled={o.disabled || undefined}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(o)}
                onMouseEnter={() => { if (!o.disabled) setActive(i); }}
                className={`px-3 py-2 ${o.disabled ? "text-gray-400 cursor-not-allowed" : "cursor-pointer text-gray-800"} ${i === active ? "bg-blue-50" : ""} ${o.value === value ? "font-medium" : ""}`}
              >
                {o.label}
              </li>
            );
            return o.disabled && o.tooltip ? (
              <Tooltip key={o.value} title={o.tooltip} placement="right" arrow>{li}</Tooltip>
            ) : li;
          })}
        </ul>
      )}
    </div>
  );
}
