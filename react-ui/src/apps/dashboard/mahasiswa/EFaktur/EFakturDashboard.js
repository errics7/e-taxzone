import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BULAN } from "../EBupot/bpuConstants";
import { FIELD } from "./ui";
import { EFAKTUR_SIM_NOTICE, EFAKTUR_ROUTES } from "./efakturConstants";
import { keluaranService, masukanService } from "./pajak-keluaran/keluaranService";
import { summarize } from "./dashboardLogic";
import { rp } from "./EFakturFields";

const pad = (n) => String(n).padStart(2, "0");
const COLORS = { DRAFT: "#d97706", SIAP_DIPROSES: "#0284c7", DIPROSES: "#2563eb", APPROVED: "#16a34a", TIDAK_VALID: "#dc2626", DIBATALKAN: "#6b7280" };

function Card({ title, children }) {
  return (
    <section aria-label={title} className="bg-white border border-gray-200 rounded-lg">
      <h2 className="px-4 py-3 border-b border-gray-200 font-medium text-gray-900">{title}</h2>
      <div className="p-4">{children}</div>
    </section>
  );
}
const Empty = ({ text = "Tidak Ada Data Tersedia!" }) => <div className="py-10 text-center text-sm text-gray-500" role="status">{text}</div>;

function StatusPie({ items, total }) {
  const R = 60; const C = 2 * Math.PI * R; let off = 0;
  return (
    <div className="flex flex-wrap items-center gap-6">
      <svg viewBox="0 0 160 160" className="w-40 h-40 shrink-0" role="img" aria-label={`Diagram status faktur, total ${total}`}>
        <g transform="rotate(-90 80 80)">
          {items.map((s) => { const len = (s.count / total) * C; const el = <circle key={s.key} cx="80" cy="80" r={R} fill="none" stroke={COLORS[s.key]} strokeWidth="32" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-off} />; off += len; return el; })}
        </g>
      </svg>
      <ul className="text-sm space-y-1">
        {items.map((s) => <li key={s.key} className="flex items-center gap-2"><span className="inline-block w-3 h-3 rounded-sm" style={{ background: COLORS[s.key] }} aria-hidden="true" />{s.label}: <b className="tabular-nums">{s.count}</b></li>)}
      </ul>
    </div>
  );
}

function ValueBars({ values }) {
  const rows = [["DPP", values.dpp], ["PPN", values.ppn], ["PPnBM", values.ppnbm]];
  const max = Math.max(...rows.map((r) => r[1]), 1);
  return (
    <ul className="space-y-3" aria-label="Ringkasan nilai transaksi">
      {rows.map(([k, v]) => (
        <li key={k}>
          <div className="flex justify-between text-sm mb-1"><span>{k}</span><span className="tabular-nums">Rp {rp(v)}</span></div>
          <div className="h-4 bg-gray-100 rounded"><div className="h-4 rounded bg-blue-900" style={{ width: `${(v / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

export default function EFakturDashboard({ service = keluaranService, masukan = masukanService }) {
  const now = new Date();
  const [period, setPeriod] = useState(`${now.getFullYear()}-${pad(now.getMonth() + 1)}`);
  const [docs, setDocs] = useState(null);
  const [y, m] = period.split("-");
  useEffect(() => {
    let alive = true; setDocs(null);
    service.listDocuments({ masaPajak: Number(m), tahun: Number(y) }).then((d) => alive && setDocs(d)).catch(() => alive && setDocs([]));
    return () => { alive = false; };
  }, [service, y, m]);
  const [mdocs, setMdocs] = useState(null);
  useEffect(() => {
    let alive = true; setMdocs(null);
    masukan.listDocuments({ masaPajak: Number(m), tahun: Number(y) }).then((d) => alive && setMdocs(d)).catch(() => alive && setMdocs([]));
    return () => { alive = false; };
  }, [masukan, y, m]);
  const msum = mdocs ? summarize(mdocs) : null;
  const sum = docs ? summarize(docs) : null;

  return (
    <div className="p-4 sm:p-6">
      <nav aria-label="Breadcrumb" className="text-sm text-gray-600 mb-2">
        <Link to="/home" className="hover:underline">Beranda</Link> <span aria-hidden="true">›</span>{" "}
        <span className="text-gray-900" aria-current="page">e-Faktur</span>
      </nav>
      <h1 className="text-xl font-semibold text-gray-900 mb-1">Dasbor e-Faktur</h1>
      <p className="text-xs text-gray-500 mb-4">{EFAKTUR_SIM_NOTICE}</p>

      <div className="mb-4 flex items-center gap-2">
        <label htmlFor="efaktur-periode" className="text-sm text-gray-700">Periode</label>
        <input id="efaktur-periode" type="month" className={FIELD} value={period} onChange={(e) => e.target.value && setPeriod(e.target.value)} />
        <span className="text-sm text-gray-600" aria-live="polite">{m ? `${BULAN[Number(m) - 1]} ${y}` : ""}</span>
      </div>

      <div className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Dasbor Faktur Pajak">
            {!sum ? <Empty text="Memuat…" /> : sum.total === 0 ? <><p className="text-sm font-medium text-gray-800 mb-2">Total: 0</p><Empty text="Belum ada faktur pada periode ini." /></> : (
              <><p className="text-sm font-medium text-gray-800 mb-3">Total: {sum.total}</p><StatusPie items={sum.byStatus} total={sum.total} /></>
            )}
          </Card>
          <Card title="Dasbor Pembayaran dan Pelaporan SPT Masa PPN">
            {!sum ? <Empty text="Memuat…" /> : !sum.values ? <Empty text={sum.total ? "Perhitungan pajak belum tersedia untuk faktur pada periode ini (aturan belum terkonfirmasi)." : "Tidak Ada Data Tersedia!"} /> : (
              <>
                <ValueBars values={sum.values} />
                {sum.excluded > 0 && <p className="text-xs text-amber-800 mt-3">{sum.excluded} faktur tidak ikut dihitung karena perhitungan pajaknya belum tersedia.</p>}
                <p className="text-xs text-gray-500 mt-2">Faktur berstatus Cancelled tidak dihitung. Nilai ini ringkasan simulasi, bukan pelaporan SPT.</p>
              </>
            )}
          </Card>
        </div>
        <Card title="Dasbor Faktur Pajak Masukan">
          {!msum ? <Empty text="Memuat…" /> : msum.total === 0 ? <Empty text="Belum ada faktur masukan pada periode ini." /> : (
            <><p className="text-sm font-medium text-gray-800 mb-3">Total: {msum.total}</p><StatusPie items={msum.byStatus} total={msum.total} />
              {msum.values && <p className="text-sm mt-3">PPN Masukan: <b className="tabular-nums">Rp {rp(msum.values.ppn)}</b></p>}
              <p className="text-xs text-gray-500 mt-2">Ringkasan simulasi, bukan pelaporan SPT.</p></>
          )}
        </Card>
        <Card title="Dasbor Pembayaran sebelum Pelaporan SPT Masa PPN"><Empty /></Card>
        <p className="text-sm text-gray-600">Menu aktif tahap ini: <Link className="text-blue-900 underline" to={EFAKTUR_ROUTES.keluaran}>Pajak Keluaran</Link> dan <Link className="text-blue-900 underline" to={EFAKTUR_ROUTES.masukan}>Pajak Masukan</Link>.</p>
      </div>
    </div>
  );
}
