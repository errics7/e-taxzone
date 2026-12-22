import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Menu, MenuItem, Popover, Tooltip } from "@mui/material";
import {
  Refresh, Description, TableChart, PictureAsPdf, FilterList, ViewColumn, ExpandMore, Close,
  ArrowUpward, ArrowDownward, UnfoldMore, InboxOutlined, ErrorOutline,
} from "@mui/icons-material";
import Combobox from "../EBupot/Combobox";
import { exportCsv, exportExcel, exportPdf } from "../EBupot/exportUtils";
import {
  BTN_PRIMARY, BTN_OUTLINE, BTN_TOOL, FIELD, FOCUS, TH,
} from "./ui";
import { EFAKTUR_ROUTES, EFAKTUR_SIM_NOTICE, NOT_AVAILABLE_TOOLTIP, MONITORING_ITEMS, BULK_ITEMS, monthOptions, yearOptions } from "./efakturConstants";
import { efakturService } from "./efakturService";

const info = (msg) => toast(msg, { icon: "ℹ️", duration: 4000 });

/** Dropdown tombol (Monitoring / Bulk Process). Item bersifat nonaktif sampai ada fungsi bisnis. */
function ToolMenu({ label, items }) {
  const [anchor, setAnchor] = useState(null);
  return (
    <>
      <button type="button" className={BTN_OUTLINE} aria-haspopup="menu" aria-expanded={Boolean(anchor)} onClick={(e) => setAnchor(e.currentTarget)}>
        {label} <ExpandMore fontSize="small" />
      </button>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        {items.map((it) => (
          <Tooltip key={it} title={NOT_AVAILABLE_TOOLTIP} placement="right" arrow>
            <span>
              <MenuItem disabled sx={{ fontSize: "0.875rem" }}>{it}</MenuItem>
            </span>
          </Tooltip>
        ))}
      </Menu>
    </>
  );
}

function SortIcon({ dir }) {
  if (dir === "asc") return <ArrowUpward sx={{ fontSize: 14 }} />;
  if (dir === "desc") return <ArrowDownward sx={{ fontSize: 14 }} />;
  return <UnfoldMore sx={{ fontSize: 14 }} className="opacity-60" />;
}

/**
 * profile: { kind, title, columns:[{key,label,sortable?,filter?:"text"|"select"|"date",options?}], periodFilters:{bulan:[..],tahun:"2026",status?:[..]}, exportPrefix }
 * Halaman bersama untuk Pajak Keluaran & Pajak Masukan (pola BpuListPage). Data dimuat hanya saat pengguna menekan "Muat data".
 */
export default function EFakturListPage({ profile, service = efakturService }) {
  const { kind, title, columns: ALL, defaults, exportPrefix } = profile;
  const [filters, setFilters] = useState(defaults);
  const [draft, setDraft] = useState(defaults);
  const [panelOpen, setPanelOpen] = useState(false);
  const [colFilters, setColFilters] = useState({});
  const [sort, setSort] = useState({ key: null, dir: null });
  const [state, setState] = useState("idle"); // idle | loading | ready | error
  const [rows, setRows] = useState([]);
  const [visible, setVisible] = useState(ALL.map((c) => c.key));
  const [colAnchor, setColAnchor] = useState(null);
  const [selected, setSelected] = useState([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const filterCount = (defaults.bulan.length ? 1 : 0) + (defaults.tahun ? 1 : 0) + (defaults.status ? 1 : 0);
  const columns = ALL.filter((c) => visible.includes(c.key));

  const load = async () => {
    setState("loading");
    try {
      const res = await service.loadList(kind, filters);
      if (!alive.current) return;
      setRows(res.rows); setSelected([]); setPage(1); setState("ready");
    } catch (e) {
      if (alive.current) setState("error");
    }
  };

  const shown = useMemo(() => {
    let r = rows.filter((row) => Object.entries(colFilters).every(([k, v]) => !v || String(row[k] ?? "").toLowerCase().includes(String(v).toLowerCase())));
    if (sort.key && sort.dir) {
      r = r.slice().sort((a, b) => String(a[sort.key] ?? "").localeCompare(String(b[sort.key] ?? ""), "id", { numeric: true }) * (sort.dir === "asc" ? 1 : -1));
    }
    return r;
  }, [rows, colFilters, sort]);
  const pages = Math.max(1, Math.ceil(shown.length / pageSize));
  const pageRows = shown.slice((page - 1) * pageSize, page * pageSize);
  const allOnPage = pageRows.length > 0 && pageRows.every((r) => selected.includes(r.id));
  const cycleSort = (key) => setSort((s) => (s.key !== key ? { key, dir: "asc" } : s.dir === "asc" ? { key, dir: "desc" } : { key: null, dir: null }));
  const exportable = state === "ready" && shown.length > 0;
  const doExport = (fn, ...a) => fn(shown, columns, exportPrefix, ...a);

  const chips = [
    ["Masa Pajak", filters.bulan.join(", ")],
    ["Tahun", filters.tahun],
    ...(filters.status ? [["Status Faktur", filters.status.join(", ")]] : []),
  ].filter(([, v]) => v);

  const toggleBulan = (b) => setDraft((d) => ({ ...d, bulan: d.bulan.includes(b) ? d.bulan.filter((x) => x !== b) : [...d.bulan, b] }));

  return (
    <div className="p-4 sm:p-6">
      <nav aria-label="Breadcrumb" className="text-sm text-gray-600 mb-2">
        <Link to="/home" className="hover:underline">Beranda</Link> <span aria-hidden="true">›</span>{" "}
        <Link to={EFAKTUR_ROUTES.dasbor} className="hover:underline">e-Faktur</Link> <span aria-hidden="true">›</span>{" "}
        <span className="text-gray-900" aria-current="page">{title}</span>
      </nav>
      <h1 className="text-xl font-semibold text-gray-900 mb-1">{title}</h1>
      <p className="text-xs text-gray-500 mb-4">{EFAKTUR_SIM_NOTICE}</p>

      <div className="bg-white border border-gray-200 rounded-lg">
        <div className="flex flex-wrap items-center gap-2 p-3 border-b border-gray-200">
          <ToolMenu label="Monitoring" items={MONITORING_ITEMS} />
          <ToolMenu label="Bulk Process" items={BULK_ITEMS} />
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            <Tooltip title="Muat ulang"><span>
              <button type="button" aria-label="Muat ulang" className={BTN_TOOL} onClick={load} disabled={state === "loading" || state === "idle"}><Refresh fontSize="small" /></button>
            </span></Tooltip>
            <Tooltip title={exportable ? "Ekspor CSV" : "Belum ada data untuk diekspor"}><span>
              <button type="button" aria-label="Ekspor CSV" className={BTN_TOOL} disabled={!exportable} onClick={() => doExport(exportCsv)}><Description fontSize="small" /></button>
            </span></Tooltip>
            <Tooltip title={exportable ? "Ekspor Excel" : "Belum ada data untuk diekspor"}><span>
              <button type="button" aria-label="Ekspor Excel" className={BTN_TOOL} disabled={!exportable} onClick={() => doExport(exportExcel)}><TableChart fontSize="small" /></button>
            </span></Tooltip>
            <Tooltip title={exportable ? "Ekspor PDF" : "Belum ada data untuk diekspor"}><span>
              <button type="button" aria-label="Ekspor PDF" className={BTN_TOOL} disabled={!exportable} onClick={() => doExport(exportPdf, title)}><PictureAsPdf fontSize="small" /></button>
            </span></Tooltip>
            <button type="button" className={BTN_TOOL} aria-expanded={panelOpen} onClick={() => { setDraft(filters); setPanelOpen((o) => !o); }}>
              <FilterList fontSize="small" /> Filter
              <span className="ml-1 min-w-5 px-1.5 rounded-full bg-blue-900 text-white text-xs leading-5 text-center" aria-label={`${filterCount} filter aktif`}>{filterCount}</span>
            </button>
            <button type="button" className={BTN_TOOL} aria-haspopup="dialog" onClick={(e) => setColAnchor(e.currentTarget)}><ViewColumn fontSize="small" /> Atur Kolom</button>
          </div>
        </div>

        {panelOpen && (
          <div className="p-4 border-b border-gray-200 bg-gray-50" role="region" aria-label="Panel filter">
            <div className="grid gap-4 sm:grid-cols-3">
              <fieldset>
                <legend className="text-sm font-medium text-gray-700 mb-1">Masa Pajak</legend>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 max-h-40 overflow-y-auto">
                  {monthOptions.map((m) => (
                    <label key={m.value} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={draft.bulan.includes(m.value)} onChange={() => toggleBulan(m.value)} /> {m.label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div>
                <label htmlFor={`${kind}-tahun`} className="text-sm font-medium text-gray-700 block mb-1">Tahun</label>
                <Combobox id={`${kind}-tahun`} value={draft.tahun} options={yearOptions()} onChange={(v) => setDraft((d) => ({ ...d, tahun: v }))} ariaLabel="Tahun" />
              </div>
              {draft.status && (
                <fieldset>
                  <legend className="text-sm font-medium text-gray-700 mb-1">Status Faktur</legend>
                  <div className="space-y-1">
                    {profile.statusOptions.map((s) => (
                      <label key={s.code} className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={draft.status.includes(s.code)}
                          onChange={() => setDraft((d) => ({ ...d, status: d.status.includes(s.code) ? d.status.filter((x) => x !== s.code) : [...d.status, s.code] }))} /> {s.code}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
            </div>
            <div className="flex gap-2 mt-4">
              <button type="button" className={BTN_PRIMARY} onClick={() => { setFilters(draft); setPanelOpen(false); setState("idle"); setRows([]); info("Filter diterapkan. Tekan Muat data untuk menampilkan daftar."); }}>Terapkan</button>
              <button type="button" className={BTN_OUTLINE} onClick={() => { setDraft(defaults); }}>Atur ulang</button>
              <button type="button" className={BTN_TOOL} onClick={() => setPanelOpen(false)}>Tutup</button>
            </div>
          </div>
        )}

        <Popover open={Boolean(colAnchor)} anchorEl={colAnchor} onClose={() => setColAnchor(null)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}>
          <div className="p-3 min-w-56" role="group" aria-label="Pilih kolom">
            {ALL.map((c) => (
              <label key={c.key} className="flex items-center gap-2 text-sm py-1">
                <input type="checkbox" checked={visible.includes(c.key)} disabled={visible.length === 1 && visible.includes(c.key)}
                  onChange={() => setVisible((v) => (v.includes(c.key) ? v.filter((k) => k !== c.key) : ALL.map((x) => x.key).filter((k) => k === c.key || v.includes(k))))} /> {c.label}
              </label>
            ))}
          </div>
        </Popover>

        <div className="px-3 py-2 border-b border-gray-200 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-gray-500 text-xs font-medium">Filter bawaan</span>
          {chips.map(([k, v]) => (
            <span key={k} className="inline-flex items-center gap-1 bg-gray-100 border border-gray-200 rounded-full px-3 py-0.5 text-xs">{k}: {v}</span>
          ))}
        </div>

        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={`Tabel ${title}, dapat digulir horizontal`}>
          <table className="w-full text-sm border-collapse min-w-[900px]">
            <thead>
              <tr className="bg-yellow-400 text-gray-800">
                <th scope="col" className="p-3 w-24 text-left">
                  <div className="flex items-center gap-2">
                    <input type="checkbox" aria-label="Pilih semua di halaman ini" checked={allOnPage} disabled={pageRows.length === 0}
                      onChange={() => setSelected(allOnPage ? selected.filter((id) => !pageRows.some((r) => r.id === id)) : Array.from(new Set([...selected, ...pageRows.map((r) => r.id)])))} />
                    <span className="font-medium">Aksi</span>
                  </div>
                </th>
                {columns.map((c) => (
                  <th key={c.key} scope="col" className={TH} aria-sort={sort.key === c.key ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}>
                    {c.sortable ? (
                      <button type="button" className={`inline-flex items-center gap-1 font-medium ${FOCUS}`} onClick={() => cycleSort(c.key)}>{c.label} <SortIcon dir={sort.key === c.key ? sort.dir : null} /></button>
                    ) : c.label}
                  </th>
                ))}
              </tr>
              <tr className="bg-yellow-50 border-b border-gray-200">
                <th className="p-2" aria-hidden="true" />
                {columns.map((c) => (
                  <th key={c.key} className="p-2 font-normal">
                    {c.filter === "select" ? (
                      <select aria-label={`Filter ${c.label}`} className={`${FIELD} w-full`} value={colFilters[c.key] || ""} onChange={(e) => setColFilters((f) => ({ ...f, [c.key]: e.target.value }))}>
                        <option value="">Pilih…</option>
                        {c.options.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    ) : (
                      <input aria-label={`Filter ${c.label}`} className={`${FIELD} w-full`} type={c.filter === "date" ? "text" : "text"}
                        placeholder={c.filter === "date" ? "dd-mm-yyyy" : "ketik nilai lengkap…"} value={colFilters[c.key] || ""}
                        onChange={(e) => { setColFilters((f) => ({ ...f, [c.key]: e.target.value })); setPage(1); }} />
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {state === "loading" && Array.from({ length: 3 }).map((_, i) => (
                <tr key={i} aria-hidden="true">{Array.from({ length: columns.length + 1 }).map((__, j) => <td key={j} className="p-3"><div className="h-4 bg-gray-200 rounded animate-pulse motion-reduce:animate-none" /></td>)}</tr>
              ))}
              {state === "idle" && (
                <tr><td colSpan={columns.length + 1} className="p-10 text-center">
                  <InboxOutlined className="text-gray-400" fontSize="large" />
                  <p className="font-medium text-gray-700 mt-2">Data belum dimuat</p>
                  <p className="text-sm text-gray-500 mb-4">Atur filter bila perlu, lalu muat data agar daftar tampil.</p>
                  <button type="button" className={BTN_PRIMARY} onClick={load}>Muat data</button>
                </td></tr>
              )}
              {state === "error" && (
                <tr><td colSpan={columns.length + 1} className="p-10 text-center" role="alert">
                  <ErrorOutline className="text-red-500" fontSize="large" />
                  <p className="font-medium text-gray-700 mt-2">Gagal memuat data</p>
                  <button type="button" className={`${BTN_OUTLINE} mt-3`} onClick={load}>Coba lagi</button>
                </td></tr>
              )}
              {state === "ready" && shown.length === 0 && (
                <tr><td colSpan={columns.length + 1} className="p-10 text-center">
                  <InboxOutlined className="text-gray-400" fontSize="large" />
                  <p className="font-medium text-gray-700 mt-2">Tidak ada data</p>
                  <p className="text-sm text-gray-500">Belum ada faktur pada simulasi ini untuk filter yang dipilih.</p>
                </td></tr>
              )}
              {state === "ready" && pageRows.map((r) => (
                <tr key={r.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="p-3"><input type="checkbox" aria-label={`Pilih ${r.nomorFaktur || r.id}`} checked={selected.includes(r.id)} onChange={() => setSelected((s) => (s.includes(r.id) ? s.filter((x) => x !== r.id) : [...s, r.id]))} /></td>
                  {columns.map((c) => <td key={c.key} className="p-3">{r[c.key]}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {state === "ready" && shown.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm text-gray-600 border-t border-gray-200">
            <span>{selected.length} dipilih · {shown.length} data</span>
            <div className="flex items-center gap-2">
              <label htmlFor={`${kind}-ps`}>Baris</label>
              <select id={`${kind}-ps`} className={FIELD} value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}>
                {[10, 25, 50].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
              <button type="button" className={BTN_TOOL} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Sebelumnya</button>
              <span>{page} / {pages}</span>
              <button type="button" className={BTN_TOOL} disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Berikutnya</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
