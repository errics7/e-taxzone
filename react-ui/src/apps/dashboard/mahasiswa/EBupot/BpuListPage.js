import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useHistory, useLocation } from "react-router-dom";
import toast from "react-hot-toast";
import { useSelector } from "react-redux";
import { selectTaxpayerData } from "../../../../redux/sptSlice";
import { Menu, MenuItem, Popover } from "@mui/material";
import {
  Add, Delete, Verified, Monitor, UploadFile, PlaylistAddCheck, Refresh, Description,
  TableChart, PictureAsPdf, FilterList, ViewColumn, Close, ExpandMore, Cancel,
} from "@mui/icons-material";
import { STATUS, STATUS_BY_VARIANT, BULAN, getTaxYearOptions, canIssue, canCancel } from "./bpuConstants";
import AdvancedFilterPanel from "./AdvancedFilterPanel";
import BpuDataTable from "./BpuDataTable";
import { ConfirmDialog, ImportDialog, MonitoringDialog } from "./BpuDialogs";
import SignDocumentDialog from "./SignDocumentDialog";
import { notifySuccess, notifyError } from "./notify";
import { SIGN_MODE, SIGN_COPY } from "./bpuSignLogic";
import { exportCsv, exportExcel, exportPdf, saveBlob } from "./exportUtils";
import {
  BTN_PRIMARY, BTN_DANGER, BTN_SUCCESS, BTN_OUTLINE, BTN_TOOL, FOCUS, FIELD,
} from "./ui";

// Default: masa pajak berjalan (dinamis). Setelah menyimpan dari formulir, filter diarahkan ke masa pajak dokumen tersebut.
const initialFilters = (saved) => {
  const now = new Date();
  const base = { masaBulan: BULAN[now.getMonth()], masaTahun: String(now.getFullYear()), nomor: "", status: "", ttd: "", nitku: "", jenisPajak: "" };
  if (saved) {
    base.masaBulan = saved.masaPajak ? BULAN[saved.masaPajak - 1] : "";
    base.masaTahun = saved.tahun ? String(saved.tahun) : "";
  }
  return base;
};


const info = (msg) => toast(msg, { icon: "ℹ️", duration: 4500 });

/** profile (wajib): { service, toRow, columns, variants, routes, createLabel, exportPrefix, tableLabel, chipLabels }.
 *  BPPU: bppu/bppuListProfile.js, MP: mp/mpListProfile.js. */
export default function BpuListPage({ variant, profile }) {
  const { service, toRow, columns: ALL_COLUMNS, variants, routes, createLabel, exportPrefix, tableLabel, chipLabels } = profile;
  const showDownload = profile.showDownload !== false; // MP Diterbitkan: Download disembunyikan sementara (profil), fungsi tetap ada
  const cfg = variants[variant];
  const statusOptions = STATUS_BY_VARIANT[variant];
  const history = useHistory();
  const location = useLocation();
  const saved = location.state && location.state.saved;

  const [uiState, setUiState] = useState("loading"); // loading | ready | error
  const [filters, setFilters] = useState(() => initialFilters(saved));
  const [source, setSource] = useState([]);
  const [nitkuOptions, setNitkuOptions] = useState([]);
  const [showColFilters, setShowColFilters] = useState(true);
  const [sort, setSort] = useState({ key: null, dir: null });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selected, setSelected] = useState([]);
  const [visibleKeys, setVisibleKeys] = useState(ALL_COLUMNS.map((c) => c.key));
  const [colAnchor, setColAnchor] = useState(null);
  const [massAnchor, setMassAnchor] = useState(null);
  const [confirm, setConfirm] = useState(null); // {type:"delete", ids}
  const [sign, setSign] = useState(null); // {mode, ids} -> modal Sign Document
  const lastSign = useRef(null); // pertahankan isi modal selama animasi tutup
  if (sign) lastSign.current = sign;
  const shownSign = sign || lastSign.current;
  const [importOpen, setImportOpen] = useState(false);
  const [monitorOpen, setMonitorOpen] = useState(false);
  const alive = useRef(true);

  const reload = useCallback(async () => {
    setUiState("loading");
    try {
      const docs = await service.listDocuments(variant);
      if (!alive.current) return;
      const rows = docs.map(toRow);
      setSource(rows);
      setSelected((sel) => sel.filter((id) => rows.some((r) => r.id === id)));
      setUiState("ready");
    } catch (e) {
      if (alive.current) setUiState("error");
    }
  }, [variant, service, toRow]);

  useEffect(() => {
    alive.current = true;
    reload();
    service.getNitkuOptions().then((r) => alive.current && setNitkuOptions(r.items || [])).catch(() => {});
    return () => { alive.current = false; };
  }, [reload, service]);

  const dynamicOptions = useMemo(() => {
    const uniq = (k) => [...new Set(source.map((r) => r[k]).filter((v) => v && v !== "-"))].sort();
    return { nitku: uniq("nitku"), jenisPajak: uniq("jenisPajak") };
  }, [source]);

  const columns = ALL_COLUMNS.filter((c) => visibleKeys.includes(c.key));

  const filtered = useMemo(() => {
    let rows = source.filter((r) =>
      Object.entries(filters).every(([k, v]) => {
        if (!v) return true;
        const col = ALL_COLUMNS.find((c) => c.key === k);
        if (col && col.type === "text") return String(r[k]).toLowerCase().includes(v.toLowerCase());
        // Konsep yang Masa Pajaknya belum diisi tetap tampil agar tidak "hilang" dari daftar.
        if ((k === "masaBulan" || k === "masaTahun") && r[k] === "-") return true;
        return String(r[k]) === v;
      })
    );
    if (sort.key && sort.dir) {
      const col = ALL_COLUMNS.find((c) => c.key === sort.key);
      const val = (r) => (col.sort === "bulan" ? BULAN.indexOf(r[col.key]) : r[col.key]);
      rows = [...rows].sort((a, b) => {
        const x = val(a), y = val(b);
        const c = typeof x === "number" ? x - y : String(x).localeCompare(String(y), "id");
        return sort.dir === "asc" ? c : -c;
      });
    }
    return rows;
  }, [source, filters, sort, ALL_COLUMNS]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const from = filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const to = Math.min(safePage * pageSize, filtered.length);

  // ---- handlers ----
  const changeFilter = (key, value) => { setFilters((f) => ({ ...f, [key]: value })); setPage(1); };
  const applyAdvanced = ({ tahun, nitku }) => {
    setFilters((f) => ({ ...f, masaTahun: String(tahun), nitku }));
    setPage(1);
    toast.success("Filter diterapkan.");
  };
  const resetFilters = () => { setFilters(initialFilters()); setPage(1); };
  const onSort = (key) => {
    setSort((s) => {
      if (s.key !== key) return { key, dir: "asc" };
      if (s.dir === "asc") return { key, dir: "desc" };
      return { key: null, dir: null };
    });
    setPage(1);
  };
  const toggleRow = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const togglePage = () => {
    const ids = pageRows.map((r) => r.id);
    const all = ids.every((id) => selected.includes(id));
    setSelected((s) => (all ? s.filter((id) => !ids.includes(id)) : [...new Set([...s, ...ids])]));
  };
  const refresh = () => { reload(); };
  const retry = () => { reload(); };

  const doExport = (kind) => {
    if (filtered.length === 0) { toast.error("Tidak ada data untuk diekspor."); return; }
    const name = `${exportPrefix}-${variant}`;
    try {
      if (kind === "csv") exportCsv(filtered, columns, name);
      if (kind === "xlsx") exportExcel(filtered, columns, name);
      if (kind === "pdf") exportPdf(filtered, columns, name, cfg.title);
      toast.success(`Ekspor ${kind.toUpperCase()} berhasil (${filtered.length} baris).`);
    } catch (e) {
      toast.error("Ekspor gagal. Silakan coba lagi.");
    }
  };

  const runConfirm = () => {
    const { ids } = confirm;
    setConfirm(null);
    service.removeDocuments(ids)
      .then(() => { setSelected((s) => s.filter((id) => !ids.includes(id))); toast.success(`${ids.length} dokumen dihapus.`); return reload(); })
      .catch((e) => notifyError("Penghapusan gagal.", e));
  };

  // Terbitkan / Cancel: periksa status dulu, lalu buka modal Sign Document.
  const startSign = (mode) => {
    const rows = source.filter((r) => selected.includes(r.id));
    const allowed = mode === SIGN_MODE.ISSUE ? canIssue : canCancel;
    const bad = rows.filter((r) => !allowed(r.status));
    if (rows.length === 0) return;
    if (bad.length) {
      toast.error(mode === SIGN_MODE.ISSUE
        ? `${bad.length} dokumen berstatus ${[...new Set(bad.map((r) => r.status))].join("/")}. Hanya dokumen Siap Ditandatangani yang dapat diterbitkan.`
        : `${bad.length} dokumen tidak dapat dibatalkan karena statusnya ${[...new Set(bad.map((r) => r.status))].join("/")}.`);
      return;
    }
    setSign({ mode, ids: rows.map((r) => r.id) });
  };

  // Resolve hanya bila backend sukses; bila gagal, error dilempar ke modal dan status TIDAK berubah.
  const confirmSign = async (signature) => {
    const { mode, ids } = sign;
    if (mode === SIGN_MODE.ISSUE) await service.issue(ids, signature);
    else await service.cancel(ids, signature);
    setSign(null);
    setSelected([]);
    notifySuccess(SIGN_COPY[mode].success);
    reload();
  };

  const taxpayer = useSelector(selectTaxpayerData);
  const doDownload = async (ids) => {
    for (const id of ids) {
      try {
        const { blob, filename } = await service.download(id, { pemotong: { npwp: taxpayer?.nik || "", nama: taxpayer?.full_name || "" } });
        saveBlob(blob, filename || `bukti-potong-${id}.pdf`);
      } catch (e) {
        notifyError("Unduh dokumen gagal.", e);
        return;
      }
    }
  };

  const hasSel = selected.length > 0;
  // Dokumen Dibatalkan tidak dapat diapa-apakan kecuali dihapus (konfirmasi pengguna).
  const canDeleteCancelled = hasSel && source.filter((r) => selected.includes(r.id)).every((r) => r.status === STATUS.CANCELLED);
  const ask = (type, ids = selected) => {
    // Dokumen hasil Amend sebelumnya sudah diterbitkan: tidak boleh dihapus agar data tidak hilang.
    if (type === "delete" && variant === "belum-terbit" && source.some((r) => ids.includes(r.id) && r.amended)) {
      toast.error("Dokumen hasil Amend tidak dapat dihapus karena sebelumnya sudah diterbitkan.");
      return;
    }
    setConfirm({ type, ids });
  };

  const chips = Object.entries(filters).filter(([, v]) => v);
  const chipValue = (k, v) => (k === "nitku" ? (nitkuOptions.find((n) => n.value === v)?.label || v) : v);
  const busy = uiState === "loading";

  const confirmCopy = {
    delete: {
      title: "Hapus dokumen?", tone: "danger", label: "Hapus",
      body: (n) => <p>{n} dokumen {variant === "tidak-valid" ? "yang sudah dibatalkan akan dihapus dari daftar Tidak Valid" : "konsep akan dihapus dari daftar Belum Terbit"}. Tindakan ini tidak dapat dibatalkan.</p>,
    },
  };
  const cc = confirm ? confirmCopy[confirm.type] : null;

  return (
    <div className="p-4 md:p-6">
      {/* Header */}
      <nav aria-label="Breadcrumb" className="text-sm text-gray-500 mb-1">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li><Link to="/home" className={`hover:underline rounded ${FOCUS}`}>Beranda</Link></li>
          <li aria-hidden="true">/</li>
          <li>eBupot</li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-gray-800">{cfg.crumb}</li>
        </ol>
      </nav>
      <h1 className="text-2xl font-bold text-blue-900 mb-4">{cfg.title}</h1>

      {/* Tombol aksi */}
      <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="Aksi dokumen">
        {variant === "belum-terbit" && (
          <>
            <button type="button" className={BTN_PRIMARY}
              onClick={() => history.push(routes.create)}>
              <Add fontSize="small" /> {createLabel}
            </button>
            <button type="button" className={BTN_DANGER} disabled={!hasSel} onClick={() => ask("delete")}
              title={hasSel ? "Hapus dokumen terpilih" : "Pilih dokumen terlebih dahulu"}>
              <Delete fontSize="small" /> Hapus
            </button>
            <button type="button" className={BTN_SUCCESS} disabled={!hasSel} onClick={() => startSign(SIGN_MODE.ISSUE)}
              title={hasSel ? "Terbitkan dokumen terpilih" : "Pilih dokumen terlebih dahulu"}>
              <Verified fontSize="small" /> Terbitkan
            </button>
            <button type="button" className={BTN_OUTLINE} onClick={() => setMonitorOpen(true)}>
              <Monitor fontSize="small" /> Monitoring
            </button>
            <button type="button" className={BTN_OUTLINE} onClick={() => setImportOpen(true)}>
              <UploadFile fontSize="small" /> Impor Data
            </button>
            <button type="button" className={BTN_OUTLINE} aria-haspopup="menu" onClick={(e) => setMassAnchor(e.currentTarget)}>
              <PlaylistAddCheck fontSize="small" /> Proses Massal <ExpandMore fontSize="small" />
            </button>
            <Menu anchorEl={massAnchor} open={Boolean(massAnchor)} onClose={() => setMassAnchor(null)}>
              <MenuItem disabled={!hasSel} onClick={() => { setMassAnchor(null); startSign(SIGN_MODE.ISSUE); }}>Terbitkan Massal</MenuItem>
              <MenuItem disabled={!hasSel} onClick={() => { setMassAnchor(null); ask("delete"); }}>Hapus Massal</MenuItem>
              {!hasSel && <li className="px-4 py-2 text-xs text-gray-500 list-none">Pilih dokumen untuk mengaktifkan menu ini.</li>}
            </Menu>
          </>
        )}
        {variant === "diterbitkan" && (
          <>
            <button type="button" className={BTN_DANGER} disabled={!hasSel} onClick={() => startSign(SIGN_MODE.CANCEL)}
              title={hasSel ? "Cancel dokumen terpilih" : "Pilih dokumen terlebih dahulu"}>
              <Cancel fontSize="small" /> Cancel
            </button>
            {showDownload && (
              <button type="button" className={BTN_OUTLINE} disabled={!hasSel}
                title={hasSel ? "Download dokumen terpilih" : "Pilih dokumen terlebih dahulu"}
                onClick={() => doDownload(selected)}>
                <Description fontSize="small" /> Download
              </button>
            )}
            <button type="button" className={BTN_OUTLINE} onClick={() => setMonitorOpen(true)}>
              <Monitor fontSize="small" /> Monitoring
            </button>
          </>
        )}
        {variant === "tidak-valid" && (
          <>
            <button type="button" className={BTN_DANGER} disabled={!canDeleteCancelled} onClick={() => ask("delete")}
              title={canDeleteCancelled ? "Hapus dokumen terpilih" : "Pilih dokumen berstatus Dibatalkan terlebih dahulu"}>
              <Delete fontSize="small" /> Hapus
            </button>
            <button type="button" className={BTN_OUTLINE} onClick={() => setMonitorOpen(true)}>
              <Monitor fontSize="small" /> Monitoring
            </button>
          </>
        )}
      </div>

      <AdvancedFilterPanel
        applied={{ tahun: Number(filters.masaTahun) || getTaxYearOptions()[0], nitku: filters.nitku }}
        nitkuOptions={nitkuOptions}
        onApply={applyAdvanced}
        disabled={busy}
      />

      {/* Filter bawaan / aktif */}
      <div className="flex flex-wrap items-center gap-2 mb-3 min-h-[28px]" aria-label="Filter aktif">
        <span className="text-sm text-gray-600">Filter aktif:</span>
        {chips.length === 0 && <span className="text-sm text-gray-400">Tidak ada</span>}
        {chips.map(([k, v]) => (
          <span key={k} className="inline-flex items-center gap-1 bg-blue-50 text-blue-900 border border-blue-200 rounded-full pl-3 pr-1 py-0.5 text-sm">
            {chipLabels[k]}: {chipValue(k, v)}
            <button type="button" aria-label={`Hapus filter ${chipLabels[k]}`} onClick={() => changeFilter(k, "")}
              className={`p-0.5 rounded-full hover:bg-blue-100 ${FOCUS}`}>
              <Close sx={{ fontSize: 14 }} />
            </button>
          </span>
        ))}
        <button type="button" onClick={resetFilters} className={`text-sm text-blue-700 hover:underline rounded ${FOCUS}`}>
          Atur ulang
        </button>
      </div>

      {/* Toolbar tabel */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex flex-wrap gap-2" role="toolbar" aria-label="Toolbar tabel">
          <button type="button" className={BTN_TOOL} onClick={refresh} disabled={busy}><Refresh sx={{ fontSize: 18 }} /> Refresh</button>
          <button type="button" className={BTN_TOOL} onClick={() => doExport("csv")}><Description sx={{ fontSize: 18 }} /> Export to CSV</button>
          <button type="button" className={BTN_TOOL} onClick={() => doExport("xlsx")}><TableChart sx={{ fontSize: 18 }} className="text-green-700" /> Export to Excel</button>
          <button type="button" className={BTN_TOOL} onClick={() => doExport("pdf")}><PictureAsPdf sx={{ fontSize: 18 }} className="text-red-600" /> Export to PDF</button>
          <button type="button" className={`${BTN_TOOL} ${showColFilters ? "bg-gray-100" : ""}`} aria-pressed={showColFilters}
            onClick={() => setShowColFilters((s) => !s)}><FilterList sx={{ fontSize: 18 }} /> Filter</button>
          <button type="button" className={BTN_TOOL} aria-haspopup="dialog" onClick={(e) => setColAnchor(e.currentTarget)}>
            <ViewColumn sx={{ fontSize: 18 }} /> Atur Kolom
          </button>
        </div>
        {cfg.selectable && (
          <span className="text-sm text-gray-600" aria-live="polite">{selected.length} dokumen dipilih</span>
        )}
      </div>

      <Popover anchorEl={colAnchor} open={Boolean(colAnchor)} onClose={() => setColAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}>
        <fieldset className="p-4 min-w-[300px]">
          <legend className="text-sm font-semibold text-blue-900 mb-2">Tampilkan kolom</legend>
          {ALL_COLUMNS.map((c) => {
            const on = visibleKeys.includes(c.key);
            return (
              <label key={c.key} className="flex items-center gap-2 py-1 text-sm cursor-pointer">
                <input type="checkbox" checked={on} className={`w-4 h-4 ${FOCUS}`}
                  disabled={on && visibleKeys.length === 1}
                  onChange={() => setVisibleKeys((k) => (on ? k.filter((x) => x !== c.key) : ALL_COLUMNS.map((x) => x.key).filter((x) => x === c.key || k.includes(x))))} />
                {c.label}
              </label>
            );
          })}
          <button type="button" className={`mt-2 text-sm text-blue-700 hover:underline rounded ${FOCUS}`}
            onClick={() => setVisibleKeys(ALL_COLUMNS.map((c) => c.key))}>Tampilkan semua</button>
        </fieldset>
      </Popover>

      {/* Tabel */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm" aria-busy={busy}>
        <BpuDataTable label={tableLabel} showDownload={showDownload}
          variant={variant}
          columns={columns}
          rows={pageRows}
          state={uiState}
          selectable={cfg.selectable}
          selected={selected}
          onToggleRow={toggleRow}
          onTogglePage={togglePage}
          sort={sort}
          onSort={onSort}
          filters={filters}
          onFilter={changeFilter}
          showFilters={showColFilters}
          statusOptions={statusOptions}
          emptyText={cfg.emptyText}
          dynamicOptions={dynamicOptions}
          onDetail={(row) => history.push(routes.view(row.id))}
          onEdit={(row) => history.push(routes.edit(row.id))}
          onAmend={(row) => history.push(routes.amend(row.id))}
          onDownload={(row) => doDownload([row.id])}
          onRetry={retry}
          skeletonRows={Math.min(pageSize, 6)}
        />

        {/* Pagination */}
        <div className="bg-gray-50 px-4 py-3 border-t border-gray-200 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-gray-700" aria-live="polite">
            Menampilkan {from} hingga {to} dari {filtered.length} data
          </span>
          <nav aria-label="Paginasi" className="flex flex-wrap items-center gap-2">
            {[["«", 1, "Halaman pertama"], ["‹", safePage - 1, "Halaman sebelumnya"]].map(([l, p, a]) => (
              <button key={a} type="button" aria-label={a} onClick={() => setPage(p)} disabled={safePage <= 1}
                className={`px-3 py-1 border border-gray-300 rounded text-sm bg-white hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS}`}>{l}</button>
            ))}
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              const start = Math.max(1, Math.min(safePage - 2, totalPages - 4));
              const n = start + i;
              return (
                <button key={n} type="button" onClick={() => setPage(n)} aria-current={n === safePage ? "page" : undefined}
                  className={`px-3 py-1 rounded text-sm transition-colors ${FOCUS} ${n === safePage ? "bg-blue-900 text-white" : "border border-gray-300 bg-white hover:bg-gray-100"}`}>{n}</button>
              );
            })}
            {[["›", safePage + 1, "Halaman berikutnya"], ["»", totalPages, "Halaman terakhir"]].map(([l, p, a]) => (
              <button key={a} type="button" aria-label={a} onClick={() => setPage(p)} disabled={safePage >= totalPages}
                className={`px-3 py-1 border border-gray-300 rounded text-sm bg-white hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS}`}>{l}</button>
            ))}
            <label className="sr-only" htmlFor="bpu-page-size">Data per halaman</label>
            <select id="bpu-page-size" value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className={`${FIELD} ml-2`}>
              {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n} per halaman</option>)}
            </select>
          </nav>
        </div>
      </div>

      <p className="mt-3 text-xs text-gray-500">Data dokumen belum terhubung dengan backend. Konsep yang Anda simpan hanya ada di memori halaman ini dan hilang saat halaman dimuat ulang.</p>

      {/* Dialog */}
      <ConfirmDialog open={Boolean(confirm)} title={cc?.title} tone={cc?.tone} confirmLabel={cc?.label}
        onConfirm={runConfirm} onClose={() => setConfirm(null)}>
        {cc && cc.body(confirm.ids.length)}
      </ConfirmDialog>
      <SignDocumentDialog open={Boolean(sign)} mode={shownSign?.mode} count={shownSign?.ids.length || 0}
        onConfirm={confirmSign} onClose={() => setSign(null)} service={service} />
      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)}
        onSubmit={(file) => { setImportOpen(false); info(`Berkas "${file.name}" dipilih. Pemrosesan impor belum diimplementasikan pada tahap ini.`); }} />
      <MonitoringDialog open={monitorOpen} onClose={() => setMonitorOpen(false)} />
    </div>
  );
}
