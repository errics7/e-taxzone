import React, { useState } from "react";
import { NavLink, Route, Switch, Redirect, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { ExpandMore, ChevronRight, Menu as MenuIcon, Close } from "@mui/icons-material";
import { selectTaxpayerData } from "../../../../redux/sptSlice";
import BpuFormPage from "./BpuFormPage";
import BpuBelumTerbit from "./BpuBelumTerbit";
import BpuDiterbitkan from "./BpuDiterbitkan";
import BpuTidakValid from "./BpuTidakValid";
import BuktiPotongSaya from "./BuktiPotongSaya";
import { FOCUS } from "./ui";

const ROOT = "/home/ebupot";

const itemCls = (active, indent) =>
  `block text-sm px-3 py-2 rounded transition-colors border-l-4 ${indent ? "ml-3" : ""} ${FOCUS} ${
    active ? "bg-gray-200 text-gray-900 font-medium border-yellow-400" : "border-transparent text-gray-600 hover:text-gray-800 hover:bg-gray-100"
  }`;

function Sidebar({ onNavigate }) {
  const { pathname } = useLocation();
  const taxpayer = useSelector(selectTaxpayerData);
  const inBppu = pathname.startsWith(`${ROOT}/bppu`);
  const [bppuOpen, setBppuOpen] = useState(true);
  const open = bppuOpen || inBppu;

  return (
    <div className="p-4">
      <div className="bg-blue-900 text-white p-4 rounded-lg mb-4">
        <div className="text-sm font-medium">
          {taxpayer?.nik ? `${String(taxpayer.nik).substring(0, 4)}xxxxxxxxxxxxx` : "35xxxxxxxxxxxxxxx"}
        </div>
        <div className="text-sm mt-1">{taxpayer?.full_name || "Eva Monika Septiana"}</div>
      </div>

      <nav aria-label="Menu E-Bupot" className="space-y-1">
        <div className="text-sm font-medium mb-3 text-gray-800">E-Bupot</div>

        <NavLink to={`${ROOT}/bukti-potong-saya`} onClick={onNavigate}
          className={itemCls(pathname === `${ROOT}/bukti-potong-saya`)} aria-current={pathname === `${ROOT}/bukti-potong-saya` ? "page" : undefined}>
          Bukti Potong Saya
        </NavLink>

        <button type="button" onClick={() => setBppuOpen((o) => !o)} aria-expanded={open} aria-controls="sidebar-bppu"
          className={`w-full flex items-center justify-between text-sm px-3 py-2 rounded border-l-4 border-transparent text-left ${FOCUS} ${inBppu ? "text-gray-900 font-medium" : "text-gray-600 hover:text-gray-800 hover:bg-gray-100"}`}>
          <span>BPPU</span>
          {open ? <ExpandMore fontSize="small" /> : <ChevronRight fontSize="small" />}
        </button>
        {open && (
          <div id="sidebar-bppu" className="space-y-1">
            {[["belum-terbit", "Belum Terbit"], ["diterbitkan", "Diterbitkan"], ["tidak-valid", "Tidak Valid"]].map(([slug, label]) => {
              const to = `${ROOT}/bppu/${slug}`;
              const active = pathname === to || (slug === "belum-terbit" && pathname.startsWith(`${ROOT}/bppu/formulir`));
              return (
                <NavLink key={slug} to={to} onClick={onNavigate} className={itemCls(active, true)} isActive={() => active}>
                  {label}
                </NavLink>
              );
            })}
          </div>
        )}
      </nav>
    </div>
  );
}

export default function EBupotLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <div className="flex flex-1 min-w-0">
          {/* Sidebar desktop */}
          <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-gray-200">
            <Sidebar />
          </aside>

          {/* Sidebar mobile (drawer sederhana) */}
          {mobileOpen && (
            <div className="lg:hidden fixed inset-0 z-40 flex">
              <div className="w-64 bg-white border-r border-gray-200 overflow-y-auto shadow-xl">
                <Sidebar onNavigate={() => setMobileOpen(false)} />
              </div>
              <button type="button" aria-label="Tutup menu" className="flex-1 bg-black/40" onClick={() => setMobileOpen(false)} />
            </div>
          )}

          <main className="flex-1 min-w-0">
            <div className="lg:hidden px-4 pt-3">
              <button type="button" onClick={() => setMobileOpen((o) => !o)} aria-expanded={mobileOpen}
                className={`inline-flex items-center gap-2 px-3 py-1.5 border border-gray-300 rounded text-sm bg-white ${FOCUS}`}>
                {mobileOpen ? <Close fontSize="small" /> : <MenuIcon fontSize="small" />} Menu E-Bupot
              </button>
            </div>
            <Switch>
              <Route exact path={ROOT} render={() => <Redirect to={`${ROOT}/bppu/belum-terbit`} />} />
              <Route exact path={`${ROOT}/bppu`} render={() => <Redirect to={`${ROOT}/bppu/belum-terbit`} />} />
              <Route exact path={`${ROOT}/bppu/formulir/baru`} render={() => <BpuFormPage mode="create" />} />
              <Route exact path={`${ROOT}/bppu/formulir/:id/ubah`} render={() => <BpuFormPage key="edit" mode="edit" />} />
              <Route exact path={`${ROOT}/bppu/formulir/:id`} render={() => <BpuFormPage key="view" mode="view" />} />
              <Route exact path={`${ROOT}/bppu/belum-terbit`} component={BpuBelumTerbit} />
              <Route exact path={`${ROOT}/bppu/diterbitkan`} component={BpuDiterbitkan} />
              <Route exact path={`${ROOT}/bppu/tidak-valid`} component={BpuTidakValid} />
              <Route exact path={`${ROOT}/bukti-potong-saya`} component={BuktiPotongSaya} />
              <Route path="*" render={() => <Redirect to={`${ROOT}/bppu/belum-terbit`} />} />
            </Switch>
          </main>
        </div>

        <footer className="bg-white border-t border-gray-200 px-6 py-4">
          <p className="text-sm text-gray-600">Copyright © 2025 OOPedia Team</p>
        </footer>
      </div>
    </>
  );
}
