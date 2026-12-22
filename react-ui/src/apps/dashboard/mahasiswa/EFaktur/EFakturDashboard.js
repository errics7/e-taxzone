import React, { useState } from "react";
import { Link } from "react-router-dom";
import { BULAN } from "../EBupot/bpuConstants";
import { FIELD } from "./ui";
import { DASHBOARD_LEGEND, EFAKTUR_SIM_NOTICE, EFAKTUR_ROUTES } from "./efakturConstants";

const pad = (n) => String(n).padStart(2, "0");

function Card({ title, children }) {
  return (
    <section aria-label={title} className="bg-white border border-gray-200 rounded-lg">
      <h2 className="px-4 py-3 border-b border-gray-200 font-medium text-gray-900">{title}</h2>
      <div className="p-4">{children}</div>
    </section>
  );
}
const Empty = () => (
  <div className="py-10 text-center text-sm text-gray-500" role="status">Tidak Ada Data Tersedia!</div>
);

export default function EFakturDashboard() {
  const now = new Date();
  const [period, setPeriod] = useState(`${now.getFullYear()}-${pad(now.getMonth() + 1)}`);
  const [y, m] = period.split("-");
  const label = m ? `${BULAN[Number(m) - 1]} ${y}` : "";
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
        <span className="text-sm text-gray-600" aria-live="polite">{label}</span>
      </div>

      <div className="space-y-4">
        <Card title="Dasbor Faktur Pajak">
          <p className="text-sm font-medium text-gray-800 mb-3">Total: 0</p>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-sm">
            {DASHBOARD_LEGEND.map((l) => (
              <li key={l} className="flex items-center justify-between border border-gray-100 rounded px-3 py-2">
                <span className="text-gray-700">{l}</span><span className="font-medium tabular-nums">0</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-gray-500 mt-3">Angka 0 = belum ada faktur pada simulasi ini (belum terhubung ke backend).</p>
        </Card>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Dasbor Pembayaran dan Pelaporan SPT Masa PPN"><Empty /></Card>
          <Card title="Dasbor Pembayaran sebelum Pelaporan SPT Masa PPN"><Empty /></Card>
        </div>
        <p className="text-sm text-gray-600">Menu aktif tahap ini: <Link className="text-blue-900 underline" to={EFAKTUR_ROUTES.keluaran}>Pajak Keluaran</Link> dan <Link className="text-blue-900 underline" to={EFAKTUR_ROUTES.masukan}>Pajak Masukan</Link>.</p>
      </div>
    </div>
  );
}
