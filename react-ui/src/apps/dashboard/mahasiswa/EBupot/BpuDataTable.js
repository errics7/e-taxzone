import React from "react";
import {
  ArrowUpward, ArrowDownward, UnfoldMore, FilterList, Visibility, GetApp,
  InboxOutlined, ErrorOutline, Refresh, Edit, EditNote,
} from "@mui/icons-material";
import { STATUS_STYLE, BULAN, TTD_OPTIONS, getTaxYearOptions, canEdit, getAmendBlock, canDownload } from "./bpuConstants";
import { FIELD, FOCUS, BTN_OUTLINE } from "./ui";

const selectOptions = (key, statusOptions, dynamic) => {
  switch (key) {
    case "masaBulan": return BULAN.map((b) => [b, b]);
    case "masaTahun": return getTaxYearOptions().map((y) => [String(y), String(y)]);
    case "status": return statusOptions.map((s) => [s, s]);
    case "ttd": return TTD_OPTIONS.map((s) => [s, s]);
    case "nitku": return (dynamic.nitku || []).map((v) => [v, v]);
    case "jenisPajak": return (dynamic.jenisPajak || []).map((v) => [v, v]);
    default: return [];
  }
};

function SortIcon({ dir }) {
  if (dir === "asc") return <ArrowUpward sx={{ fontSize: 14 }} />;
  if (dir === "desc") return <ArrowDownward sx={{ fontSize: 14 }} />;
  return <UnfoldMore sx={{ fontSize: 14 }} className="opacity-60" />;
}

const Cell = ({ col, row }) => {
  const v = row[col.key];
  if (col.key === "status" || col.key === "ttd") {
    return (
      <span className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap ${STATUS_STYLE[v] || "bg-gray-100 text-gray-800"}`}>
        {v}
      </span>
    );
  }
  if (col.key === "nomor" || col.key === "nitku") return <span className="font-medium tabular-nums">{v}</span>;
  return <span>{v}</span>;
};

export default function BpuDataTable({
  variant, columns, rows, state, selectable, selected, onToggleRow, onTogglePage,
  sort, onSort, filters, onFilter, showFilters, statusOptions, emptyText,
  onDetail, onEdit, onAmend, onDownload, onRetry, skeletonRows, dynamicOptions,
  label = "Tabel BPPU, dapat digulir horizontal", showDownload = true,
}) {
  const colCount = columns.length + 1 + (selectable ? 1 : 0);
  const allOnPage = rows.length > 0 && rows.every((r) => selected.includes(r.id));
  const someOnPage = rows.some((r) => selected.includes(r.id)) && !allOnPage;
  const checkRef = React.useRef(null);
  React.useEffect(() => {
    if (checkRef.current) checkRef.current.indeterminate = someOnPage;
  }, [someOnPage]);

  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={label}>
      <table className="w-full text-sm border-collapse min-w-[1100px]">
        <thead>
          <tr className="bg-yellow-400 text-gray-800">
            {selectable && (
              <th scope="col" className="p-3 w-10 text-left">
                <input
                  ref={checkRef}
                  type="checkbox"
                  aria-label="Pilih semua dokumen pada halaman ini"
                  checked={allOnPage}
                  onChange={onTogglePage}
                  disabled={rows.length === 0}
                  className={`w-4 h-4 ${FOCUS}`}
                />
              </th>
            )}
            <th scope="col" className="p-3 text-left font-medium min-w-[110px]">Aksi</th>
            {columns.map((c) => {
              const dir = sort.key === c.key ? sort.dir : null;
              return (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : "none"}
                  className={`p-3 text-left font-medium ${c.width}`}
                >
                  <button type="button" onClick={() => onSort(c.key)} className={`inline-flex items-center gap-1 text-left font-medium rounded ${FOCUS}`}>
                    <span>{c.label}</span>
                    <SortIcon dir={dir} />
                  </button>
                </th>
              );
            })}
          </tr>
          {showFilters && (
            <tr className="bg-gray-50 border-b border-gray-200">
              {selectable && <td className="p-2" />}
              <td className="p-2 text-center text-gray-400"><FilterList sx={{ fontSize: 18 }} aria-hidden="true" /></td>
              {columns.map((c) => (
                <td key={c.key} className="p-2">
                  {c.type === "text" ? (
                    <div className="relative">
                      <input
                        type="text"
                        aria-label={`Cari ${c.label}`}
                        placeholder="Cari..."
                        value={filters[c.key] || ""}
                        onChange={(e) => onFilter(c.key, e.target.value)}
                        className={`${FIELD} w-full pr-7`}
                      />
                      <FilterList sx={{ fontSize: 14 }} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    </div>
                  ) : (
                    <select
                      aria-label={`Filter ${c.label}`}
                      value={filters[c.key] || ""}
                      onChange={(e) => onFilter(c.key, e.target.value)}
                      className={`${FIELD} w-full`}
                    >
                      <option value="">Semua</option>
                      {selectOptions(c.key, statusOptions, dynamicOptions).map(([val, label]) => (
                        <option key={val} value={val}>{label}</option>
                      ))}
                    </select>
                  )}
                </td>
              ))}
            </tr>
          )}
        </thead>

        <tbody className="divide-y divide-gray-200">
          {state === "loading" &&
            Array.from({ length: skeletonRows }).map((_, i) => (
              <tr key={`sk-${i}`} aria-hidden="true">
                <td colSpan={colCount} className="p-3">
                  <div className="h-5 bg-gray-100 rounded animate-pulse motion-reduce:animate-none" />
                </td>
              </tr>
            ))}

          {state === "error" && (
            <tr>
              <td colSpan={colCount} className="p-12 text-center">
                <ErrorOutline className="text-red-500" sx={{ fontSize: 44 }} />
                <p className="mt-2 text-base font-medium text-gray-900" role="alert">Data tidak dapat dimuat.</p>
                <p className="text-sm text-gray-500 mb-4">Terjadi gangguan simulasi pada pemuatan data. Silakan coba lagi.</p>
                <button type="button" onClick={onRetry} className={BTN_OUTLINE}>
                  <Refresh fontSize="small" /> Coba lagi
                </button>
              </td>
            </tr>
          )}

          {state === "ready" && rows.length === 0 && (
            <tr>
              <td colSpan={colCount} className="p-12 text-center">
                <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <InboxOutlined className="text-gray-400" sx={{ fontSize: 40 }} />
                </div>
                <p className="text-base font-medium text-gray-700">{emptyText}</p>
              </td>
            </tr>
          )}

          {state === "ready" &&
            rows.map((row) => {
              const isSel = selected.includes(row.id);
              return (
                <tr key={row.id} className={`transition-colors hover:bg-gray-50 ${isSel ? "bg-blue-50" : "bg-white"}`}>
                  {selectable && (
                    <td className="p-3">
                      <input
                        type="checkbox"
                        aria-label={`Pilih ${row.nomor !== "-" ? row.nomor : "dokumen"}`}
                        checked={isSel}
                        onChange={() => onToggleRow(row.id)}
                        className={`w-4 h-4 ${FOCUS}`}
                      />
                    </td>
                  )}
                  <td className="p-3">
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => onDetail(row)} title="View" aria-label={`Lihat ${row.nomor !== "-" ? row.nomor : "konsep"}`}
                        className={`p-1.5 text-blue-600 hover:bg-blue-100 rounded transition-colors ${FOCUS}`}>
                        <Visibility sx={{ fontSize: 18 }} />
                      </button>
                      {canEdit(row.status) && (
                        <button type="button" onClick={() => onEdit(row)} title="Edit" aria-label={`Edit ${row.nomor !== "-" ? row.nomor : "konsep"}`}
                          className={`p-1.5 text-amber-600 hover:bg-amber-100 rounded transition-colors ${FOCUS}`}>
                          <Edit sx={{ fontSize: 18 }} />
                        </button>
                      )}
                      {variant === "diterbitkan" && canDownload(row.status) && (() => {
                        const block = getAmendBlock(row);
                        return (
                          <button type="button" onClick={() => !block && onAmend(row)} disabled={!!block} title={block || "Amend"}
                            aria-label={`Amend ${row.nomor}`} data-amend-state={block ? "locked" : "open"}
                            className={`p-1.5 rounded transition-colors ${block ? "text-gray-300 cursor-not-allowed" : "text-amber-600 hover:bg-amber-100"} ${FOCUS}`}>
                            <EditNote sx={{ fontSize: 18 }} />
                          </button>
                        );
                      })()}
                      {showDownload && variant === "diterbitkan" && canDownload(row.status) && (
                        <button type="button" onClick={() => onDownload(row)} title="Download" aria-label={`Download ${row.nomor}`}
                          className={`p-1.5 text-green-600 hover:bg-green-100 rounded transition-colors ${FOCUS}`}>
                          <GetApp sx={{ fontSize: 18 }} />
                        </button>
                      )}
                    </div>
                  </td>
                  {columns.map((c) => (
                    <td key={c.key} className="p-3 text-gray-800"><Cell col={c} row={row} /></td>
                  ))}
                </tr>
              );
            })}
        </tbody>
      </table>
    </div>
  );
}
