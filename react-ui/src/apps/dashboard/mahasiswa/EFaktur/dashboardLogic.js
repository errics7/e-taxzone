import { STATUS, STATUS_META } from "./pajak-keluaran/keluaranConstants";

/** Ringkasan dashboard murni dari dokumen Pajak Keluaran (tanpa angka karangan). */
export const summarize = (docs) => {
  const byStatus = Object.keys(STATUS_META).map((k) => ({ key: k, label: STATUS_META[k].label, count: docs.filter((d) => d.status === k).length })).filter((s) => s.count > 0);
  const counted = docs.filter((d) => d.status !== STATUS.DIBATALKAN);
  const withTax = counted.filter((d) => d.totals && d.totals.totalPpn !== null && d.totals.totalPpn !== undefined);
  const sum = (k) => withTax.reduce((a, d) => a + (d.totals[k] || 0), 0);
  return {
    total: docs.length, byStatus,
    values: withTax.length ? { dpp: sum("totalDpp"), ppn: sum("totalPpn"), ppnbm: sum("totalPpnbm") } : null,
    excluded: counted.length - withTax.length,
  };
};
