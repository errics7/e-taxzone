import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useHistory } from "react-router-dom";
import toast from "react-hot-toast";
import { Tooltip } from "@mui/material";
import { Add, Delete, Edit, Visibility, Refresh, InboxOutlined, ErrorOutline, FileDownloadOutlined } from "@mui/icons-material";
import { useSelector } from "react-redux";
import { selectTaxpayerData } from "../../../../../redux/sptSlice";
import { ConfirmDialog } from "../../EBupot/BpuDialogs";
import { BULAN } from "../../EBupot/bpuConstants";
import { BTN_PRIMARY, BTN_OUTLINE, BTN_DANGER, BTN_TOOL, FIELD, FOCUS, TH } from "../ui";
import { rp } from "../EFakturFields";
import { EFAKTUR_ROUTES, EFAKTUR_SIM_NOTICE } from "../efakturConstants";
import { STATUS_META, statusLabel, can, blockedReason } from "../pajak-keluaran/keluaranConstants";
import { masukanService } from "../pajak-keluaran/keluaranService";
import { formatNomor } from "../pajak-keluaran/nomorFaktur";
import { MASUKAN_ROUTES, MASUKAN_TITLE, masukanStatus } from "./masukanConstants";
import KreditFlow, { KREDIT_ACTIONS, actionEnabled } from "./KreditFlow";
import { downloadMasukanDoc } from "./masukanPdf";


export default function PajakMasukanPage() {
  const service = masukanService;
  const history = useHistory();
  const taxpayer = useSelector(selectTaxpayerData);
  const [masa, setMasa] = useState("");
  const [tahun, setTahun] = useState("");
  const [rows, setRows] = useState([]);
  const [years, setYears] = useState([]);
  const [state, setState] = useState("loading");
  const [selected, setSelected] = useState([]);
  const [confirmDel, setConfirmDel] = useState(null);
  const [kreditFlow, setKreditFlow] = useState(null); // { key, ids }
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const reload = useCallback(async () => {
    setState("loading");
    try {
      const [docs, every] = await Promise.all([service.listDocuments({ masaPajak: masa, tahun }), service.listDocuments()]);
      if (!alive.current) return;
      setRows(docs); setYears(Array.from(new Set(every.map((d) => d.tahunPajak))).sort((a, b) => b - a));
      setSelected((s) => s.filter((id) => docs.some((d) => d.id === id)));
      setState("ready");
    } catch (e) { if (alive.current) setState("error"); }
  }, [service, masa, tahun]);
  useEffect(() => { reload(); }, [reload]);

  const yearOptions = useMemo(() => Array.from(new Set([...years, new Date().getFullYear()])).sort((a, b) => b - a), [years]);
  const allSel = rows.length > 0 && selected.length === rows.length;
  const hasSel = selected.length > 0;

  const chosenDocs = rows.filter((r) => selected.includes(r.id));
  const startKredit = (key) => setKreditFlow({ key, ids: chosenDocs.map((r) => r.id) });
  const kreditTip = (key) => (actionEnabled(key, chosenDocs) ? "" : hasSel ? "Status faktur terpilih tidak sesuai untuk tindakan ini." : "Pilih faktur terlebih dahulu.");
  const kreditBtn = (key) => (
    <Tooltip key={key} title={kreditTip(key)}><span><button type="button" className={`${BTN_OUTLINE} disabled:opacity-50 disabled:cursor-not-allowed`} disabled={!actionEnabled(key, chosenDocs)} onClick={() => startKredit(key)}>{KREDIT_ACTIONS[key].label}</button></span></Tooltip>
  );
  const doDelete = async () => {
    setBusy(true);
    try {
      const r = await service.deleteDocuments(confirmDel.ids);
      if (r.deleted.length) toast.success(`${r.deleted.length} dokumen berhasil dihapus.`);
      if (r.blocked.length) toast.error(`${r.blocked.length} dokumen tidak dapat dihapus karena statusnya.`);
      setConfirmDel(null); await reload();
    } catch (e) { toast.error(e.message || "Gagal menghapus."); } finally { setBusy(false); }
  };
  const askDelete = (ids) => { if (!ids.length) { toast("Pilih dokumen yang akan dihapus.", { icon: "ℹ️" }); return; } setConfirmDel({ ids }); };
  const download = async (id) => { try { await downloadMasukanDoc(await service.getPdfSource(id), taxpayer); } catch (e) { toast.error(e.message || "Unduh PDF gagal."); } };

  const IconBtn = ({ label, ok = true, reason, onClick, children, danger, green }) => (
    <Tooltip title={ok ? label : reason}>
      <span>
        <button type="button" aria-label={label} disabled={!ok} onClick={onClick}
          className={`p-1 rounded ${danger ? "text-red-600" : green ? "text-green-700" : "text-blue-900"} hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed ${FOCUS}`}>{children}</button>
      </span>
    </Tooltip>
  );
  const HEADS = ["Aksi", "Nama Penjual", "Nomor Faktur", "DPP", "PPN", "Masa Pajak", "Tahun", "Status"];
  const N = HEADS.length + 1;

  return (
    <div className="p-4 sm:p-6">
      <nav aria-label="Breadcrumb" className="text-sm text-gray-600 mb-2">
        <Link to="/home" className="hover:underline">Beranda</Link> <span aria-hidden="true">›</span>{" "}
        <Link to={EFAKTUR_ROUTES.dasbor} className="hover:underline">e-Faktur</Link> <span aria-hidden="true">›</span>{" "}
        <span className="text-gray-900" aria-current="page">{MASUKAN_TITLE}</span>
      </nav>
      <h1 className="text-xl font-semibold text-gray-900 mb-1">{MASUKAN_TITLE}</h1>
      <p className="text-xs text-gray-500 mb-4">{EFAKTUR_SIM_NOTICE} Data simulasi hanya tersimpan selama halaman tidak dimuat ulang.</p>

      <div className="bg-white border border-gray-200 rounded-lg">
        <div className="flex flex-wrap items-center gap-2 p-3 border-b border-gray-200">
          <span className="font-medium text-gray-900 mr-auto">{MASUKAN_TITLE}</span>
          <select aria-label="Filter Masa Pajak" className={FIELD} value={masa} onChange={(e) => setMasa(e.target.value)}>
            <option value="">Semua Masa</option>{BULAN.map((b, i) => <option key={b} value={i + 1}>{b}</option>)}
          </select>
          <select aria-label="Filter Tahun Pajak" className={FIELD} value={tahun} onChange={(e) => setTahun(e.target.value)}>
            <option value="">Semua Tahun</option>{yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <Tooltip title="Muat ulang"><span><button type="button" aria-label="Muat ulang" className={BTN_TOOL} onClick={reload} disabled={state === "loading"}><Refresh fontSize="small" /></button></span></Tooltip>
        </div>
        <div className="flex flex-wrap items-center gap-2 p-3 border-b border-gray-200">
          <button type="button" className={BTN_PRIMARY} onClick={() => history.push(MASUKAN_ROUTES.baru)}><Add fontSize="small" /> Buat Faktur</button>
          {kreditBtn("kreditkan")}
          {kreditBtn("batal")}
          {kreditBtn("kembali")}
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            <button type="button" className={BTN_DANGER} onClick={() => askDelete(selected)}><Delete fontSize="small" /> Hapus Dokumen</button>
          </div>
        </div>

        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={`Tabel ${MASUKAN_TITLE}, dapat digulir horizontal`}>
          <table className="w-full text-sm border-collapse min-w-[1000px]">
            <thead>
              <tr className="bg-yellow-400 text-gray-800">
                <th className="p-3 w-10"><input type="checkbox" aria-label="Pilih semua dokumen" checked={allSel} disabled={!rows.length} onChange={() => setSelected(allSel ? [] : rows.map((r) => r.id))} /></th>
                {HEADS.map((h) => <th key={h} scope="col" className={`${TH} ${["DPP", "PPN"].includes(h) ? "text-right" : ""}`}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {state === "loading" && Array.from({ length: 3 }).map((_, i) => <tr key={i} aria-hidden="true">{Array.from({ length: N }).map((__, j) => <td key={j} className="p-3"><div className="h-4 bg-gray-200 rounded animate-pulse motion-reduce:animate-none" /></td>)}</tr>)}
              {state === "error" && <tr><td colSpan={N} className="p-10 text-center" role="alert"><ErrorOutline className="text-red-500" fontSize="large" /><p className="font-medium text-gray-700 mt-2">Gagal memuat data</p><button type="button" className={`${BTN_OUTLINE} mt-3`} onClick={reload}>Coba lagi</button></td></tr>}
              {state === "ready" && rows.length === 0 && <tr><td colSpan={N} className="p-10 text-center"><InboxOutlined className="text-gray-400" fontSize="large" /><p className="font-medium text-gray-700 mt-2">Belum ada faktur</p><p className="text-sm text-gray-500">Tidak ada faktur simulasi untuk filter ini. Gunakan Buat Faktur untuk memulai.</p></td></tr>}
              {state === "ready" && rows.map((r) => {
                const ms = masukanStatus(r);
                return (
                  <tr key={r.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="p-3"><input type="checkbox" aria-label={`Pilih ${r.penjual?.nama || r.id}`} checked={selected.includes(r.id)} onChange={() => setSelected((s) => (s.includes(r.id) ? s.filter((x) => x !== r.id) : [...s, r.id]))} /></td>
                    <td className="p-3 whitespace-nowrap">
                      <IconBtn label="Lihat" onClick={() => history.push(MASUKAN_ROUTES.lihat(r.id))}><Visibility fontSize="small" /></IconBtn>
                      <IconBtn label="Edit" ok={can(r.status, "edit") || r.status === "APPROVED"} reason={blockedReason(r.status, "edit")} onClick={() => history.push(MASUKAN_ROUTES.ubah(r.id))}><Edit fontSize="small" /></IconBtn>
                      <IconBtn label="Hapus" danger ok={can(r.status, "delete")} reason={blockedReason(r.status, "delete")} onClick={() => askDelete([r.id])}><Delete fontSize="small" /></IconBtn>
                      {ms && ms.label === "Credited" && <IconBtn label="Download PDF" green onClick={() => download(r.id)}><FileDownloadOutlined fontSize="small" /></IconBtn>}
                    </td>
                    <td className="p-3">{r.penjual?.nama || <span className="text-gray-400">—</span>}</td>
                    <td className="p-3 tabular-nums">{formatNomor(r.nomorFaktur) || <span className="text-gray-400">—</span>}</td>
                    <td className="p-3 text-right tabular-nums">{rp(r.totals?.totalDpp)}</td>
                    <td className="p-3 text-right tabular-nums">{rp(r.totals?.totalPpn)}</td>
                    <td className="p-3">{BULAN[r.masaPajak - 1]}</td><td className="p-3">{r.tahunPajak}</td>
                    <td className="p-3"><span className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap ${ms ? ms.cls : STATUS_META[r.status]?.cls || ""}`}>{ms ? ms.label : statusLabel(r.status)}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="p-3 text-xs text-gray-500 border-t border-gray-200">Faktur ini dokumen simulasi, bukan faktur pajak resmi.</p>
      </div>

      <KreditFlow flow={kreditFlow} onClose={() => setKreditFlow(null)} onDone={() => { setKreditFlow(null); setSelected([]); reload(); }} />
      <ConfirmDialog open={Boolean(confirmDel)} tone="danger" title="Hapus Dokumen" confirmLabel={busy ? "Menghapus…" : "Ya, Hapus"} onConfirm={doDelete} onClose={() => !busy && setConfirmDel(null)}>
        <p>Dokumen yang dipilih akan dihapus. Lanjutkan?</p>
      </ConfirmDialog>
    </div>
  );
}
