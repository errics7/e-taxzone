import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useHistory } from "react-router-dom";
import toast from "react-hot-toast";
import { Tooltip } from "@mui/material";
import { Add, Delete, Edit, Visibility, Refresh, UploadFile, PlaylistAddCheck, Send, InboxOutlined, ErrorOutline } from "@mui/icons-material";
import { ConfirmDialog } from "../../EBupot/BpuDialogs";
import { BULAN } from "../../EBupot/bpuConstants";
import { BTN_PRIMARY, BTN_OUTLINE, BTN_DANGER, BTN_TOOL, FIELD, FOCUS, TH } from "../ui";
import { rp } from "../EFakturFields";
import { EFAKTUR_ROUTES, EFAKTUR_SIM_NOTICE } from "../efakturConstants";
import { KELUARAN_ROUTES, KELUARAN_TITLE, STATUS_META, statusLabel, can, blockedReason } from "./keluaranConstants";
import { keluaranService } from "./keluaranService";

const NOT_INTEGRATED = (name) => `${name} belum terintegrasi pada tahap simulasi ini.`;

export default function PajakKeluaranPage({ service = keluaranService }) {
  const history = useHistory();
  const [masa, setMasa] = useState("");
  const [tahun, setTahun] = useState("");
  const [rows, setRows] = useState([]);
  const [years, setYears] = useState([]);
  const [state, setState] = useState("loading");
  const [selected, setSelected] = useState([]);
  const [confirm, setConfirm] = useState(null); // {ids}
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
  const info = (m) => toast(m, { icon: "ℹ️" });

  const askDelete = (ids) => {
    if (!ids.length) { toast("Pilih dokumen yang akan dihapus.", { icon: "ℹ️" }); return; }
    setConfirm({ ids });
  };
  const doDelete = async () => {
    setBusy(true);
    try {
      const r = await service.deleteDocuments(confirm.ids);
      if (r.deleted.length) toast.success(`${r.deleted.length} dokumen berhasil dihapus.`);
      if (r.blocked.length) toast.error(`${r.blocked.length} dokumen tidak dapat dihapus karena statusnya.`);
      setConfirm(null); await reload();
    } catch (e) { toast.error(e.message || "Gagal menghapus."); } finally { setBusy(false); }
  };

  const IconBtn = ({ label, ok, reason, onClick, children, danger }) => (
    <Tooltip title={ok ? label : reason}>
      <span>
        <button type="button" aria-label={label} disabled={!ok} onClick={onClick}
          className={`p-1 rounded ${danger ? "text-red-600" : "text-blue-900"} hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed ${FOCUS}`}>{children}</button>
      </span>
    </Tooltip>
  );

  return (
    <div className="p-4 sm:p-6">
      <nav aria-label="Breadcrumb" className="text-sm text-gray-600 mb-2">
        <Link to="/home" className="hover:underline">Beranda</Link> <span aria-hidden="true">›</span>{" "}
        <Link to={EFAKTUR_ROUTES.dasbor} className="hover:underline">e-Faktur</Link> <span aria-hidden="true">›</span>{" "}
        <span className="text-gray-900" aria-current="page">{KELUARAN_TITLE}</span>
      </nav>
      <h1 className="text-xl font-semibold text-gray-900 mb-1">{KELUARAN_TITLE}</h1>
      <p className="text-xs text-gray-500 mb-4">{EFAKTUR_SIM_NOTICE} Data simulasi hanya tersimpan selama halaman tidak dimuat ulang.</p>

      <div className="bg-white border border-gray-200 rounded-lg">
        <div className="flex flex-wrap items-center gap-2 p-3 border-b border-gray-200">
          <span className="font-medium text-gray-900 mr-auto">{KELUARAN_TITLE}</span>
          <select aria-label="Filter Masa Pajak" className={FIELD} value={masa} onChange={(e) => setMasa(e.target.value)}>
            <option value="">Semua Masa</option>
            {BULAN.map((b, i) => <option key={b} value={i + 1}>{b}</option>)}
          </select>
          <select aria-label="Filter Tahun Pajak" className={FIELD} value={tahun} onChange={(e) => setTahun(e.target.value)}>
            <option value="">Semua Tahun</option>
            {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <Tooltip title="Muat ulang"><span><button type="button" aria-label="Muat ulang" className={BTN_TOOL} onClick={reload} disabled={state === "loading"}><Refresh fontSize="small" /></button></span></Tooltip>
        </div>

        <div className="flex flex-wrap items-center gap-2 p-3 border-b border-gray-200">
          <button type="button" className={BTN_PRIMARY} onClick={() => history.push(KELUARAN_ROUTES.baru)}><Add fontSize="small" /> Buat Faktur</button>
          <Tooltip describeChild title={NOT_INTEGRATED("Impor Data")}><button type="button" aria-disabled="true" className={`${BTN_OUTLINE} opacity-60 cursor-not-allowed`} onClick={() => info(NOT_INTEGRATED("Impor Data"))}><UploadFile fontSize="small" /> Impor Data</button></Tooltip>
          <Tooltip describeChild title={NOT_INTEGRATED("XML Monitoring")}><button type="button" aria-disabled="true" className={`${BTN_TOOL} opacity-60 cursor-not-allowed`} onClick={() => info(NOT_INTEGRATED("XML Monitoring"))}><PlaylistAddCheck fontSize="small" /> XML Monitoring</button></Tooltip>
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            <Tooltip describeChild title={NOT_INTEGRATED("Upload Faktur")}><button type="button" aria-disabled="true" className={`${BTN_OUTLINE} opacity-60 cursor-not-allowed`} onClick={() => info(NOT_INTEGRATED("Upload Faktur"))}><Send fontSize="small" /> Upload Faktur</button></Tooltip>
            <button type="button" className={BTN_DANGER} onClick={() => askDelete(selected)}><Delete fontSize="small" /> Hapus Dokumen</button>
          </div>
        </div>

        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Tabel Faktur Pajak Keluaran, dapat digulir horizontal">
          <table className="w-full text-sm border-collapse min-w-[900px]">
            <thead>
              <tr className="bg-yellow-400 text-gray-800">
                <th className="p-3 w-10"><input type="checkbox" aria-label="Pilih semua dokumen" checked={allSel} disabled={!rows.length} onChange={() => setSelected(allSel ? [] : rows.map((r) => r.id))} /></th>
                {["Aksi", "Nama Pembeli", "Nomor Faktur", "DPP", "PPN", "Masa Pajak", "Tahun", "Status"].map((h) => <th key={h} scope="col" className={`${TH} ${["DPP", "PPN"].includes(h) ? "text-right" : ""}`}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {state === "loading" && Array.from({ length: 3 }).map((_, i) => <tr key={i} aria-hidden="true">{Array.from({ length: 9 }).map((__, j) => <td key={j} className="p-3"><div className="h-4 bg-gray-200 rounded animate-pulse motion-reduce:animate-none" /></td>)}</tr>)}
              {state === "error" && <tr><td colSpan={9} className="p-10 text-center" role="alert"><ErrorOutline className="text-red-500" fontSize="large" /><p className="font-medium text-gray-700 mt-2">Gagal memuat data</p><button type="button" className={`${BTN_OUTLINE} mt-3`} onClick={reload}>Coba lagi</button></td></tr>}
              {state === "ready" && rows.length === 0 && <tr><td colSpan={9} className="p-10 text-center"><InboxOutlined className="text-gray-400" fontSize="large" /><p className="font-medium text-gray-700 mt-2">Belum ada faktur</p><p className="text-sm text-gray-500">Tidak ada faktur simulasi untuk filter ini. Gunakan Buat Faktur untuk memulai.</p></td></tr>}
              {state === "ready" && rows.map((r) => (
                <tr key={r.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="p-3"><input type="checkbox" aria-label={`Pilih ${r.pembeli?.nama || r.id}`} checked={selected.includes(r.id)} onChange={() => setSelected((s) => (s.includes(r.id) ? s.filter((x) => x !== r.id) : [...s, r.id]))} /></td>
                  <td className="p-3 whitespace-nowrap">
                    <IconBtn label="Lihat" ok onClick={() => history.push(KELUARAN_ROUTES.lihat(r.id))}><Visibility fontSize="small" /></IconBtn>
                    <IconBtn label="Edit" ok={can(r.status, "edit")} reason={blockedReason(r.status, "edit")} onClick={() => history.push(KELUARAN_ROUTES.ubah(r.id))}><Edit fontSize="small" /></IconBtn>
                    <IconBtn label="Hapus" danger ok={can(r.status, "delete")} reason={blockedReason(r.status, "delete")} onClick={() => askDelete([r.id])}><Delete fontSize="small" /></IconBtn>
                  </td>
                  <td className="p-3">{r.pembeli?.nama || <span className="text-gray-400">—</span>}</td>
                  <td className="p-3 tabular-nums">{r.nomorFaktur || <span className="text-gray-400" title="Belum diterbitkan">—</span>}</td>
                  <td className="p-3 text-right tabular-nums">{rp(r.totals?.totalDpp)}</td>
                  <td className="p-3 text-right tabular-nums" title={r.totals?.totalPpn === null ? "Perhitungan belum tersedia" : undefined}>{rp(r.totals?.totalPpn)}</td>
                  <td className="p-3">{BULAN[r.masaPajak - 1]}</td><td className="p-3">{r.tahunPajak}</td>
                  <td className="p-3"><span className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap ${STATUS_META[r.status]?.cls || ""}`}>{statusLabel(r.status)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="p-3 text-xs text-gray-500 border-t border-gray-200">Status simulasi berbeda dari status Coretax (mis. Draft = CREATED, Disetujui (Simulasi) = APPROVED). Faktur ini bukan faktur pajak resmi.</p>
      </div>

      <ConfirmDialog open={Boolean(confirm)} title="Hapus Dokumen" confirmLabel={busy ? "Menghapus…" : "Ya, hapus"} onConfirm={doDelete} onClose={() => setConfirm(null)}>
        <p>Hapus {confirm?.ids.length} dokumen terpilih? Hanya dokumen berstatus Draft/Siap Diproses/Tidak Valid yang dapat dihapus.</p>
      </ConfirmDialog>
    </div>
  );
}
