import React, { useState } from "react";
import { NavLink, Route, Switch, Redirect, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { Tooltip } from "@mui/material";
import { Menu as MenuIcon, Close } from "@mui/icons-material";
import { selectTaxpayerData } from "../../../../redux/sptSlice";
import EFakturDashboard from "./EFakturDashboard";
import PajakKeluaranPage from "./pajak-keluaran/PajakKeluaranPage";
import KeluaranFormPage from "./pajak-keluaran/KeluaranFormPage";
import { KELUARAN_ROOT } from "./pajak-keluaran/keluaranConstants";
import PajakMasukanPage from "./pajak-masukan/PajakMasukanPage";
import MasukanFormPage from "./pajak-masukan/MasukanFormPage";
import { MASUKAN_ROOT } from "./pajak-masukan/masukanConstants";
import { FOCUS } from "./ui";
import { EFAKTUR_ROOT, EFAKTUR_ROUTES, SIDEBAR_GROUPS, NOT_AVAILABLE_TOOLTIP } from "./efakturConstants";

const itemCls = (active) =>
  `block text-sm px-3 py-2 rounded transition-colors border-l-4 ${FOCUS} ${
    active ? "bg-gray-200 text-gray-900 font-medium border-yellow-400" : "border-transparent text-gray-600 hover:text-gray-800 hover:bg-gray-100"
  }`;

function Sidebar({ onNavigate }) {
  const { pathname } = useLocation();
  const taxpayer = useSelector(selectTaxpayerData);
  return (
    <div className="p-4">
      <div className="bg-blue-900 text-white p-4 rounded-lg mb-4">
        <div className="text-sm font-medium">{taxpayer?.nik ? `${String(taxpayer.nik).substring(0, 4)}xxxxxxxxxxxxx` : "35xxxxxxxxxxxxxxx"}</div>
        <div className="text-sm mt-1">{taxpayer?.full_name || "Eva Monika Septiana"}</div>
      </div>
      <nav aria-label="Menu e-Faktur" className="space-y-1">
        <div className="text-sm font-medium mb-3 text-gray-800">e-Faktur</div>
        <NavLink to={EFAKTUR_ROUTES.dasbor} onClick={onNavigate} className={itemCls(pathname === EFAKTUR_ROUTES.dasbor)} isActive={() => pathname === EFAKTUR_ROUTES.dasbor}
          aria-current={pathname === EFAKTUR_ROUTES.dasbor ? "page" : undefined}>Dasbor</NavLink>
        {SIDEBAR_GROUPS.map((g) => (
          <div key={g.label}>
            <div className="text-xs font-medium text-gray-500 px-3 pt-3 pb-1">{g.label}</div>
            <ul className="space-y-1">
              {g.items.map((it) => {
                // Pajak Keluaran/Masukan "DOKUMEN LAINNYA" memakai label sama dengan "E-FAKTUR": hanya item bertanda `to` yang aktif.
                if (it.to) {
                  const active = pathname === it.to || ((it.to === KELUARAN_ROOT || it.to === MASUKAN_ROOT) && pathname.startsWith(`${it.to}/`));
                  return <li key={it.label}><NavLink to={it.to} onClick={onNavigate} className={itemCls(active)} isActive={() => active} aria-current={active ? "page" : undefined}>{it.label}</NavLink></li>;
                }
                return (
                  <li key={it.label}>
                    <Tooltip title={NOT_AVAILABLE_TOOLTIP} placement="right" arrow>
                      <span className="block">
                        <button type="button" disabled aria-disabled="true" className="w-full text-left text-sm px-3 py-2 rounded border-l-4 border-transparent text-gray-400 cursor-not-allowed">{it.label}</button>
                      </span>
                    </Tooltip>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}

export default function EFakturLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <div className="flex flex-1 min-w-0">
        <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-gray-200"><Sidebar /></aside>
        {mobileOpen && (
          <div className="lg:hidden fixed inset-0 z-40 flex">
            <div className="w-64 bg-white border-r border-gray-200 overflow-y-auto shadow-xl"><Sidebar onNavigate={() => setMobileOpen(false)} /></div>
            <button type="button" aria-label="Tutup menu" className="flex-1 bg-black/40" onClick={() => setMobileOpen(false)} />
          </div>
        )}
        <main className="flex-1 min-w-0">
          <div className="lg:hidden px-4 pt-3">
            <button type="button" onClick={() => setMobileOpen((o) => !o)} aria-expanded={mobileOpen}
              className={`inline-flex items-center gap-2 px-3 py-1.5 border border-gray-300 rounded text-sm bg-white ${FOCUS}`}>
              {mobileOpen ? <Close fontSize="small" /> : <MenuIcon fontSize="small" />} Menu e-Faktur
            </button>
          </div>
          <Switch>
            <Route exact path={EFAKTUR_ROOT} render={() => <Redirect to={EFAKTUR_ROUTES.dasbor} />} />
            <Route exact path={EFAKTUR_ROUTES.dasbor} component={EFakturDashboard} />
            <Route exact path={EFAKTUR_ROUTES.keluaran} component={PajakKeluaranPage} />
            <Route exact path={`${KELUARAN_ROOT}/formulir/baru`} render={() => <KeluaranFormPage key="create" mode="create" />} />
            <Route exact path={`${KELUARAN_ROOT}/formulir/:id/ubah`} render={() => <KeluaranFormPage key="edit" mode="edit" />} />
            <Route exact path={`${KELUARAN_ROOT}/formulir/:id/ganti`} render={() => <KeluaranFormPage key="amend" mode="amend" />} />
            <Route exact path={`${KELUARAN_ROOT}/formulir/:id`} render={() => <KeluaranFormPage key="view" mode="view" />} />
            <Route exact path={EFAKTUR_ROUTES.masukan} component={PajakMasukanPage} />
            <Route exact path={`${MASUKAN_ROOT}/formulir/baru`} render={() => <MasukanFormPage key="create" mode="create" />} />
            <Route exact path={`${MASUKAN_ROOT}/formulir/:id/ubah`} render={() => <MasukanFormPage key="edit" mode="edit" />} />
            <Route exact path={`${MASUKAN_ROOT}/formulir/:id`} render={() => <MasukanFormPage key="view" mode="view" />} />
            <Route path="*" render={() => <Redirect to={EFAKTUR_ROUTES.dasbor} />} />
          </Switch>
        </main>
      </div>
      <footer className="bg-white border-t border-gray-200 px-6 py-4">
        <p className="text-sm text-gray-600">Copyright © 2025 OOPedia Team</p>
      </footer>
    </div>
  );
}
