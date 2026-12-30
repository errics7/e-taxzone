import React, { useEffect, useRef, useState } from "react";
import { NavLink, Route, Switch, Redirect, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { Tooltip } from "@mui/material";
import { ExpandMore, Menu as MenuIcon, Close } from "@mui/icons-material";
import { selectTaxpayerData } from "../../../../redux/sptSlice";
import BpuFormPage from "./bppu/BpuFormPage";
import BpuBelumTerbit from "./bppu/BpuBelumTerbit";
import BpuDiterbitkan from "./bppu/BpuDiterbitkan";
import BpuTidakValid from "./bppu/BpuTidakValid";
import BuktiPotongSaya from "./BuktiPotongSaya";
import MpFormPage from "./mp/MpFormPage";
import { MpBelumTerbit, MpDiterbitkan, MpTidakValid } from "./mp/MpListPages";
import { MP_ROOT, MP_MENU_LABEL, MP_MENU_TOOLTIP } from "./mp/mpConstants";
import Bp21FormPage from "./bp21/Bp21FormPage";
import { Bp21BelumTerbit, Bp21Diterbitkan, Bp21TidakValid } from "./bp21/Bp21ListPages";
import { BP21_ROOT, BP21_MENU_LABEL, BP21_MENU_TOOLTIP } from "./bp21/bp21Constants";
import Bpa1FormPage from "./bpa1/Bpa1FormPage";
import { Bpa1BelumTerbit, Bpa1Diterbitkan, Bpa1TidakValid } from "./bpa1/Bpa1ListPages";
import { BPA1_ROOT, BPA1_MENU_LABEL, BPA1_MENU_TOOLTIP } from "./bpa1/bpa1Constants";
import { FOCUS } from "./ui";

const ROOT = "/home/ebupot";

const itemCls = (active, indent) =>
  `block text-sm px-3 py-2 rounded transition-colors border-l-4 ${indent ? "ml-3" : ""} ${FOCUS} ${
    active ? "bg-gray-200 text-gray-900 font-medium border-yellow-400" : "border-transparent text-gray-600 hover:text-gray-800 hover:bg-gray-100"
  }`;

const BPPU_LINKS = [["belum-terbit", "Belum Terbit"], ["diterbitkan", "Diterbitkan"], ["tidak-valid", "Tidak Valid"]];

/** Accordion submenu (dipakai BPPU dan MP). Animasi: grid-template-rows 0fr <-> 1fr; tertutup = invisible + tabIndex -1. */
function SidebarGroup({ label, ariaLabel, tooltip, root, links, open, onToggle, panelId, inArea, pathname, onNavigate }) {
  const header = (
    <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={panelId}
      data-active={inArea ? "true" : "false"}
      className={`w-full flex items-center justify-between gap-2 text-sm px-3 py-2 rounded border-l-4 text-left transition-colors ${FOCUS} ${
        inArea ? "border-yellow-400 text-gray-900 font-medium bg-gray-50" : "border-transparent text-gray-600 hover:text-gray-800 hover:bg-gray-100"
      }`}>
      <span>{label}</span>
      <ExpandMore fontSize="small" className={`shrink-0 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-0" : "-rotate-90"}`} />
    </button>
  );
  return (
    <>
      {tooltip ? <Tooltip title={tooltip} placement="right" arrow enterDelay={300} describeChild>{header}</Tooltip> : header}
      <div id={panelId} role="group" aria-label={ariaLabel || label}
        className={`grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className={`min-h-0 overflow-hidden ${open ? "" : "invisible"}`} style={{ transition: open ? "none" : "visibility 0s linear 200ms" }}>
          <div className="space-y-1 pt-1">
            {links.map(([slug, text]) => {
              const to = `${root}/${slug}`;
              const active = pathname === to || (slug === "belum-terbit" && pathname.startsWith(`${root}/formulir`));
              return (
                <NavLink key={slug} to={to} onClick={onNavigate} className={itemCls(active, true)} isActive={() => active} tabIndex={open ? 0 : -1}>
                  {text}
                </NavLink>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}

/**
 * Dua state yang sengaja dipisah:
 *  - menu AKTIF   : diturunkan dari URL (pathname) -> `active` / `inBppu`.
 *  - accordion    : `bppuOpen`, milik EBupotLayout (diangkat ke atas agar tidak ter-reset
 *                   ketika drawer mobile dibuka/ditutup). Tidak pernah dipaksa terbuka oleh URL.
 */
function Sidebar({ onNavigate, bppuOpen, onToggleBppu, mpOpen, onToggleMp, bp21Open, onToggleBp21, bpa1Open, onToggleBpa1, panelId = "sidebar-bppu" }) {
  const { pathname } = useLocation();
  const taxpayer = useSelector(selectTaxpayerData);
  const inBppu = pathname.startsWith(`${ROOT}/bppu`);
  const inMp = pathname.startsWith(MP_ROOT);
  const inBp21 = pathname.startsWith(BP21_ROOT);
  const inBpa1 = pathname.startsWith(BPA1_ROOT);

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

        <SidebarGroup label="BPPU" root={`${ROOT}/bppu`} links={BPPU_LINKS} open={bppuOpen} onToggle={onToggleBppu} panelId={panelId}
          inArea={inBppu} pathname={pathname} onNavigate={onNavigate} />
        <SidebarGroup label={MP_MENU_LABEL} ariaLabel="MP" tooltip={MP_MENU_TOOLTIP} root={MP_ROOT} links={BPPU_LINKS} open={mpOpen} onToggle={onToggleMp}
          panelId={`${panelId.replace("bppu", "mp")}`} inArea={inMp} pathname={pathname} onNavigate={onNavigate} />

        <SidebarGroup label={BP21_MENU_LABEL} ariaLabel="BP21" tooltip={BP21_MENU_TOOLTIP} root={BP21_ROOT} links={BPPU_LINKS} open={bp21Open} onToggle={onToggleBp21}
          panelId={`${panelId.replace("bppu", "bp21")}`} inArea={inBp21} pathname={pathname} onNavigate={onNavigate} />

        <SidebarGroup label={BPA1_MENU_LABEL} ariaLabel="BPA1" tooltip={BPA1_MENU_TOOLTIP} root={BPA1_ROOT} links={BPPU_LINKS} open={bpa1Open} onToggle={onToggleBpa1}
          panelId={`${panelId.replace("bppu", "bpa1")}`} inArea={inBpa1} pathname={pathname} onNavigate={onNavigate} />
      </nav>
    </div>
  );
}

/** Accordion tunggal: hanya SATU grup terbuka. Masuk ke area baru (klik menu/navbar) -> grup itu terbuka, lainnya menutup. Klik header = buka/tutup grup itu. */
function useSingleAccordion(area) {
  const [openKey, setOpenKey] = useState(area);
  const was = useRef(area);
  useEffect(() => {
    if (area && area !== was.current) setOpenKey(area);
    was.current = area;
  }, [area]);
  const toggle = (key) => () => setOpenKey((k) => (k === key ? null : key));
  return [openKey, toggle];
}

export default function EBupotLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();
  const inBppu = pathname.startsWith(`${ROOT}/bppu`);
  const inMp = pathname.startsWith(MP_ROOT);
  const inBp21 = pathname.startsWith(BP21_ROOT);
  const inBpa1 = pathname.startsWith(BPA1_ROOT);
  const area = inBppu ? "bppu" : inMp ? "mp" : inBp21 ? "bp21" : inBpa1 ? "bpa1" : null;
  const [openKey, toggleKey] = useSingleAccordion(area);
  const [bppuOpen, toggleBppu] = [openKey === "bppu", toggleKey("bppu")];
  const [mpOpen, toggleMp] = [openKey === "mp", toggleKey("mp")];
  const [bp21Open, toggleBp21] = [openKey === "bp21", toggleKey("bp21")];
  const [bpa1Open, toggleBpa1] = [openKey === "bpa1", toggleKey("bpa1")];

  return (
    <>
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <div className="flex flex-1 min-w-0">
          {/* Sidebar desktop */}
          <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-gray-200">
            <Sidebar bppuOpen={bppuOpen} onToggleBppu={toggleBppu} mpOpen={mpOpen} onToggleMp={toggleMp} bp21Open={bp21Open} onToggleBp21={toggleBp21} bpa1Open={bpa1Open} onToggleBpa1={toggleBpa1} />
          </aside>

          {/* Sidebar mobile (drawer sederhana) */}
          {mobileOpen && (
            <div className="lg:hidden fixed inset-0 z-40 flex">
              <div className="w-64 bg-white border-r border-gray-200 overflow-y-auto shadow-xl">
                <Sidebar onNavigate={() => setMobileOpen(false)} bppuOpen={bppuOpen} onToggleBppu={toggleBppu} mpOpen={mpOpen} onToggleMp={toggleMp} bp21Open={bp21Open} onToggleBp21={toggleBp21} bpa1Open={bpa1Open} onToggleBpa1={toggleBpa1} panelId="sidebar-bppu-mobile" />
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
              <Route exact path={`${ROOT}/bppu/formulir/:id/ganti`} render={() => <BpuFormPage key="amend" mode="amend" />} />
              <Route exact path={`${ROOT}/bppu/formulir/:id`} render={() => <BpuFormPage key="view" mode="view" />} />
              <Route exact path={`${ROOT}/bppu/belum-terbit`} component={BpuBelumTerbit} />
              <Route exact path={`${ROOT}/bppu/diterbitkan`} component={BpuDiterbitkan} />
              <Route exact path={`${ROOT}/bppu/tidak-valid`} component={BpuTidakValid} />
              <Route exact path={MP_ROOT} render={() => <Redirect to={`${MP_ROOT}/belum-terbit`} />} />
              <Route exact path={`${MP_ROOT}/formulir/baru`} render={() => <MpFormPage mode="create" />} />
              <Route exact path={`${MP_ROOT}/formulir/:id/ubah`} render={() => <MpFormPage key="edit" mode="edit" />} />
              <Route exact path={`${MP_ROOT}/formulir/:id/ganti`} render={() => <MpFormPage key="amend" mode="amend" />} />
              <Route exact path={`${MP_ROOT}/formulir/:id`} render={() => <MpFormPage key="view" mode="view" />} />
              <Route exact path={`${MP_ROOT}/belum-terbit`} component={MpBelumTerbit} />
              <Route exact path={`${MP_ROOT}/diterbitkan`} component={MpDiterbitkan} />
              <Route exact path={`${MP_ROOT}/tidak-valid`} component={MpTidakValid} />
              <Route exact path={BP21_ROOT} render={() => <Redirect to={`${BP21_ROOT}/belum-terbit`} />} />
              <Route exact path={`${BP21_ROOT}/formulir/baru`} render={() => <Bp21FormPage mode="create" />} />
              <Route exact path={`${BP21_ROOT}/formulir/:id/ubah`} render={() => <Bp21FormPage key="edit" mode="edit" />} />
              <Route exact path={`${BP21_ROOT}/formulir/:id/ganti`} render={() => <Bp21FormPage key="amend" mode="amend" />} />
              <Route exact path={`${BP21_ROOT}/formulir/:id`} render={() => <Bp21FormPage key="view" mode="view" />} />
              <Route exact path={`${BP21_ROOT}/belum-terbit`} component={Bp21BelumTerbit} />
              <Route exact path={`${BP21_ROOT}/diterbitkan`} component={Bp21Diterbitkan} />
              <Route exact path={`${BP21_ROOT}/tidak-valid`} component={Bp21TidakValid} />
              <Route exact path={BPA1_ROOT} render={() => <Redirect to={`${BPA1_ROOT}/belum-terbit`} />} />
              <Route exact path={`${BPA1_ROOT}/formulir/baru`} render={() => <Bpa1FormPage mode="create" />} />
              <Route exact path={`${BPA1_ROOT}/formulir/:id/ubah`} render={() => <Bpa1FormPage key="edit" mode="edit" />} />
              <Route exact path={`${BPA1_ROOT}/formulir/:id/ganti`} render={() => <Bpa1FormPage key="amend" mode="amend" />} />
              <Route exact path={`${BPA1_ROOT}/formulir/:id`} render={() => <Bpa1FormPage key="view" mode="view" />} />
              <Route exact path={`${BPA1_ROOT}/belum-terbit`} component={Bpa1BelumTerbit} />
              <Route exact path={`${BPA1_ROOT}/diterbitkan`} component={Bpa1Diterbitkan} />
              <Route exact path={`${BPA1_ROOT}/tidak-valid`} component={Bpa1TidakValid} />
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
