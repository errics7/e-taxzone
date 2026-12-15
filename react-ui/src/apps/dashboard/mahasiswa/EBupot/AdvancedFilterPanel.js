import React, { useState } from "react";
import { ExpandMore, ExpandLess, FilterList } from "@mui/icons-material";
import { getTaxYearOptions } from "./bpuConstants";
import { FIELD, BTN_PRIMARY, FOCUS } from "./ui";

/**
 * Advanced Filter (pola Coretax lama): Tax Year, NITKU, Apply Filter.
 * Draft nilai disimpan lokal; baru diterapkan saat "Apply Filter".
 */
export default function AdvancedFilterPanel({ applied, onApply, disabled, nitkuOptions = [] }) {
  const TAHUN_OPTIONS = React.useMemo(() => getTaxYearOptions(), []);
  const [open, setOpen] = useState(true);
  const [taxYear, setTaxYear] = useState(applied.tahun || TAHUN_OPTIONS[0]);
  const [nitku, setNitku] = useState(applied.nitku || "");

  // sinkron bila filter diubah dari chip / filter kolom
  React.useEffect(() => {
    setTaxYear(applied.tahun || TAHUN_OPTIONS[0]);
    setNitku(applied.nitku || "");
  }, [applied.tahun, applied.nitku, TAHUN_OPTIONS]);

  return (
    <section className="bg-white border border-gray-200 rounded-lg shadow-sm mb-4" aria-label="Advanced Filter">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="bpu-advanced-filter"
        className={`w-full flex items-center justify-between px-4 py-3 text-left rounded-lg ${FOCUS}`}
      >
        <span className="flex items-center gap-2 text-sm font-semibold text-blue-900">
          <FilterList fontSize="small" /> Advanced Filter
        </span>
        {open ? <ExpandLess fontSize="small" /> : <ExpandMore fontSize="small" />}
      </button>

      {open && (
        <form
          id="bpu-advanced-filter"
          className="px-4 pb-4 pt-1 border-t border-gray-100 grid gap-4 md:grid-cols-[200px_minmax(0,1fr)_auto] items-end"
          onSubmit={(e) => {
            e.preventDefault();
            onApply({ tahun: Number(taxYear), nitku });
          }}
        >
          <div className="flex flex-col gap-1 pt-3">
            <label htmlFor="bpu-tax-year" className="text-sm text-gray-700">Tax Year</label>
            <select id="bpu-tax-year" className={FIELD} value={taxYear} onChange={(e) => setTaxYear(e.target.value)}>
              {TAHUN_OPTIONS.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1 pt-3">
            <label htmlFor="bpu-nitku" className="text-sm text-gray-700">NITKU/Nomor Identitas Sub Unit Organisasi</label>
            <select id="bpu-nitku" className={FIELD} value={nitku} onChange={(e) => setNitku(e.target.value)}>
              <option value="">Semua NITKU</option>
              {nitkuOptions.map((n) => (
                <option key={n.value} value={n.value}>{n.label}</option>
              ))}
            </select>
          </div>
          <div className="md:pt-3">
            <button type="submit" disabled={disabled} className={BTN_PRIMARY}>
              Apply Filter
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
