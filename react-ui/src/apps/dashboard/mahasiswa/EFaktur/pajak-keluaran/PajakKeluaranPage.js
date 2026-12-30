import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useHistory } from "react-router-dom";
import toast from "react-hot-toast";
import { Tooltip } from "@mui/material";
import { EditNote, FileDownloadOutlined, Add, Delete, TaskAlt, Edit, Visibility, Refresh, Send, InboxOutlined, ErrorOutline } from "@mui/icons-material";
import { Dialog, DialogContent, DialogActions } from "@mui/material";
import { useSelector } from "react-redux";
import { selectTaxpayerData } from "../../../../../redux/sptSlice";
import { ConfirmDialog } from "../../EBupot/BpuDialogs";
import SimulasiTandaTanganDialog from "../SimulasiTandaTanganDialog";
import { keluaranMaster } from "./keluaranMaster";
import { BULAN } from "../../EBupot/bpuConstants";
import { BTN_PRIMARY, BTN_OUTLINE, BTN_DANGER, BTN_TOOL, FIELD, FOCUS, TH } from "../ui";
import { rp } from "../EFakturFields";
import { EFAKTUR_ROUTES, EFAKTUR_SIM_NOTICE } from "../efakturConstants";
import { STATUS_META, statusLabel, can, blockedReason } from "./keluaranConstants";
import { formatNomor } from "./nomorFaktur";
import { downloadFakturPdfDoc } from "../fakturDocx";
import { VARIANTS } from "../fakturVariants";

export default function PajakKeluaranPage({ variant = "keluaran", service: serviceProp }) {
  const V = VARIANTS[variant];
  const service = serviceProp || V.service;
  const KELUARAN_ROUTES = V.routes; // eslint-disable-line no-shadow
  const KELUARAN_TITLE = V.title; // eslint-disable-line no-shadow
  const PL = V.party.label;
  const history = useHistory();
  const [masa, setMasa] = useState("");
  const [tahun, setTahun] = useState("");
  const [rows, setRows] = useState([]);
  const [years, setYears] = useState([]);
  const [state, setState] = useState("loading");
  const [selected, setSelected] = useState([]);
  const [confirm, setConfirm] = useState(null); // {ids}
  const [submitFlow, setSubmitFlow] = useState(null); // {ids, skipped, step:'confirm'|'sign'}
  const [results, setResults] = useState(null);
  const taxpayer = useSelector(selectTaxpayerData);
  const vctx = useCallback((doc) => {
    const a = keluaranMaster.getAddresses(taxpayer);
    const b = keluaranMaster.getBusinessCodes(taxpayer, doc && doc.alamatId);
    return { alamatRequired: a.available, kodeBisnisRequired: b.available };
  }, [taxpayer]);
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

  const chosen = rows.filter((r) => selected.includes(r.id));
  const allSubmittable = chosen.length > 0 && chosen.every((r) => can(r.status, "submit"));
  const canSubmitOne = selected.length === 1 && allSubmittable;
  const canUpload = selected.length > 1 && allSubmittable;
  const canAmendOne = chosen.length === 1 && can(chosen[0].status, "amend");
  const startSubmit = () => {
    if (!selected.length) { toast("Pilih faktur yang akan di-submit.", { icon: "ℹ️" }); return; }
    const eligible = rows.filter((r) => selected.includes(r.id) && can(r.status, "submit")).map((r) => r.id);
    if (!eligible.length) { toast.error("Faktur terpilih tidak dapat di-submit karena statusnya."); return; }
    setSubmitFlow({ ids: eligible, skipped: selected.length - eligible.length, step: "confirm" });
  };
  const doSign = async (signer) => {
    const res = await service.signAndApprove(submitFlow.ids, signer, vctx);
    setSubmitFlow(null); setResults(res);
    const okN = res.filter((r) => r.ok).length;
    (okN === res.length ? toast.success : okN ? toast : toast.error)(`${okN} faktur berhasil, ${res.length - okN} gagal.`);
    setSelected([]); await reload();
  };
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

  const download = async (id) => { try { const d = await service.getDocument(id); if (!d || d.status !== "APPROVED") throw new Error("PDF hanya tersedia untuk faktur Approved."); await downloadFakturPdfDoc(d, { kind: "keluaran", taxpayer }); } catch (e) { toast.error(e.message || "Unduh PDF gagal."); } };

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
          <Tooltip title={canSubmitOne ? "" : "Pilih tepat 1 faktur yang belum Approved untuk Submit."}><span><button type="button" className={`${BTN_OUTLINE} disabled:opacity-50 disabled:cursor-not-allowed`} disabled={!canSubmitOne} onClick={startSubmit}><TaskAlt fontSize="small" /> Submit</button></span></Tooltip>
          <Tooltip title={canUpload ? "" : "Pilih lebih dari 1 faktur yang belum Approved untuk Upload Faktur."}><span><button type="button" className={`${BTN_OUTLINE} disabled:opacity-50 disabled:cursor-not-allowed`} disabled={!canUpload} onClick={startSubmit}><Send fontSize="small" /> Upload Faktur</button></span></Tooltip>
          <Tooltip title={canAmendOne ? "" : "Pilih tepat 1 faktur berstatus Approved atau Cancelled untuk Amend."}><span><button type="button" className={`${BTN_OUTLINE} disabled:opacity-50 disabled:cursor-not-allowed`} disabled={!canAmendOne} onClick={() => history.push(KELUARAN_ROUTES.ganti(chosen[0].id))}><EditNote fontSize="small" /> Amend</button></span></Tooltip>
          <button type="button" className={`${BTN_DANGER} sm:ml-auto`} onClick={() => askDelete(selected)}><Delete fontSize="small" /> Hapus Dokumen</button>
        </div>

        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={`Tabel ${KELUARAN_TITLE}, dapat digulir horizontal`}>
          <table className="w-full text-sm border-collapse min-w-[900px]">
            <thead>
              <tr className="bg-yellow-400 text-gray-800">
                <th className="p-3 w-10"><input type="checkbox" aria-label="Pilih semua dokumen" checked={allSel} disabled={!rows.length} onChange={() => setSelected(allSel ? [] : rows.map((r) => r.id))} /></th>
                {["Aksi", `Nama ${PL}`, "Nomor Faktur", "DPP", "PPN", "Masa Pajak", "Tahun", "Status"].map((h) => <th key={h} scope="col" className={`${TH} ${["DPP", "PPN"].includes(h) ? "text-right" : ""}`}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {state === "loading" && Array.from({ length: 3 }).map((_, i) => <tr key={i} aria-hidden="true">{Array.from({ length: 9 }).map((__, j) => <td key={j} className="p-3"><div className="h-4 bg-gray-200 rounded animate-pulse motion-reduce:animate-none" /></td>)}</tr>)}
              {state === "error" && <tr><td colSpan={9} className="p-10 text-center" role="alert"><ErrorOutline className="text-red-500" fontSize="large" /><p className="font-medium text-gray-700 mt-2">Gagal memuat data</p><button type="button" className={`${BTN_OUTLINE} mt-3`} onClick={reload}>Coba lagi</button></td></tr>}
              {state === "ready" && rows.length === 0 && <tr><td colSpan={9} className="p-10 text-center"><InboxOutlined className="text-gray-400" fontSize="large" /><p className="font-medium text-gray-700 mt-2">Belum ada faktur</p><p className="text-sm text-gray-500">Tidak ada faktur simulasi untuk filter ini. Gunakan Buat Faktur untuk memulai.</p></td></tr>}
              {state === "ready" && rows.map((r) => (
                <tr key={r.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="p-3"><input type="checkbox" aria-label={`Pilih ${r[V.party.key]?.nama || r.id}`} checked={selected.includes(r.id)} onChange={() => setSelected((s) => (s.includes(r.id) ? s.filter((x) => x !== r.id) : [...s, r.id]))} /></td>
                  <td className="p-3 whitespace-nowrap">
                    <IconBtn label="Lihat" ok onClick={() => history.push(KELUARAN_ROUTES.lihat(r.id))}><Visibility fontSize="small" /></IconBtn>
                    <IconBtn label="Edit" ok={can(r.status, "edit")} reason={blockedReason(r.status, "edit")} onClick={() => history.push(KELUARAN_ROUTES.ubah(r.id))}><Edit fontSize="small" /></IconBtn>
                    <IconBtn label="Hapus" danger ok={can(r.status, "delete")} reason={blockedReason(r.status, "delete")} onClick={() => askDelete([r.id])}><Delete fontSize="small" /></IconBtn>
                    {r.status === "APPROVED" && variant === "keluaran" && <IconBtn label="Download PDF" ok onClick={() => download(r.id)}><FileDownloadOutlined fontSize="small" className="text-green-700" /></IconBtn>}
                  </td>
                  <td className="p-3">{r[V.party.key]?.nama || <span className="text-gray-400">—</span>}</td>
                  <td className="p-3 tabular-nums">{formatNomor(r.nomorFaktur) || <span className="text-gray-400" title="Belum diterbitkan">—</span>}</td>
                  <td className="p-3 text-right tabular-nums">{rp(r.totals?.totalDpp)}</td>
                  <td className="p-3 text-right tabular-nums" title={r.totals?.totalPpn === null ? "Perhitungan belum tersedia" : undefined}>{rp(r.totals?.totalPpn)}</td>
                  <td className="p-3">{BULAN[r.masaPajak - 1]}</td><td className="p-3">{r.tahunPajak}</td>
                  <td className="p-3"><span title={`Status Coretax: ${STATUS_META[r.status]?.coretax}`} className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap ${STATUS_META[r.status]?.cls || ""}`}>{statusLabel(r.status)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="p-3 text-xs text-gray-500 border-t border-gray-200">Faktur ini dokumen simulasi, bukan faktur pajak resmi.</p>
      </div>

      <ConfirmDialog open={submitFlow?.step === "confirm"} tone="primary" title="Confirmation" confirmLabel="Ya" onConfirm={() => setSubmitFlow((f) => ({ ...f, step: "sign" }))} onClose={() => setSubmitFlow(null)}>
        <p>Apakah Anda yakin ingin submit <b>{submitFlow?.ids.length}</b> faktur pajak keluaran?</p>
        {submitFlow?.skipped > 0 && <p className="text-amber-800">{submitFlow.skipped} faktur terpilih dilewati karena statusnya tidak dapat di-submit.</p>}
      </ConfirmDialog>
      <SimulasiTandaTanganDialog open={submitFlow?.step === "sign"} count={submitFlow?.ids.length || 0} onConfirm={doSign} onClose={() => setSubmitFlow(null)} />
      <Dialog open={Boolean(results)} onClose={() => setResults(null)} maxWidth="sm" fullWidth aria-labelledby="hasil-title">
        <h2 id="hasil-title" className="px-6 pt-5 text-lg font-semibold text-blue-900 m-0">Hasil Proses Submit</h2>
        <DialogContent>
          <p className="text-xs text-gray-500 mb-2">Hasil dicatat per faktur. Ini simulasi, bukan penerbitan resmi.</p>
          <ul className="space-y-2 text-sm">
            {(results || []).map((r) => {
              const d = rows.find((x) => x.id === r.id);
              return (
                <li key={r.id} className={`border rounded p-2 ${r.ok ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50"}`}>
                  <b>{d?.[V.party.key]?.nama || r.id}</b>: {r.ok ? `Berhasil — ${formatNomor(r.nomorFaktur)}` : `Gagal — ${r.message}`}
                  {r.errors && <ul className="list-disc ml-5 mt-1 text-red-800">{r.errors.map((m) => <li key={m}>{m}</li>)}</ul>}
                </li>
              );
            })}
          </ul>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}><button type="button" className={BTN_PRIMARY} onClick={() => setResults(null)}>Tutup</button></DialogActions>
      </Dialog>
      <ConfirmDialog open={Boolean(confirm)} title="Hapus Dokumen" confirmLabel={busy ? "Menghapus…" : "Ya, hapus"} onConfirm={doDelete} onClose={() => setConfirm(null)}>
        <p>Hapus {confirm?.ids.length} dokumen terpilih? Hanya dokumen berstatus Created/Saved_Invalid yang dapat dihapus.</p>
      </ConfirmDialog>
    </div>
  );
}
