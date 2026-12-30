import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useSelector } from "react-redux";
import { selectTaxpayerData } from "../../../../../redux/sptSlice";
import { PictureAsPdf } from "@mui/icons-material";
import { BTN_OUTLINE } from "../ui";
import { masukanService } from "../pajak-keluaran/keluaranService";
import { KREDIT, masukanStatus } from "./masukanConstants";
import KreditFlow, { KREDIT_ACTIONS } from "./KreditFlow";
import { downloadMasukanDoc } from "./masukanPdf";

/**
 * Panel pengkreditan pada detail/edit faktur Masukan (Coretax: Credit / Uncredit).
 * Belum: Kreditkan + Batal Kredit. Dikreditkan: Batal Kredit + Kembalikan ke Approved + Download PDF. Tidak Dikreditkan: Kreditkan + Kembalikan ke Approved.
 */
export default function KreditPanel({ id, onChanged }) {
  const taxpayer = useSelector(selectTaxpayerData);
  const [doc, setDoc] = useState(null);
  const [ask, setAsk] = useState(null); // kunci KREDIT_ACTIONS
  const load = useCallback(() => masukanService.getDocument(id).then(setDoc).catch(() => setDoc(null)), [id]);
  useEffect(() => { load(); }, [load]);
  if (!doc || doc.status !== "APPROVED") return null;
  const k = doc.kredit || KREDIT.BELUM;

  const download = async () => {
    try { await downloadMasukanDoc(await masukanService.getPdfSource(id), taxpayer); } catch (e) { toast.error(e.message || "Unduh PDF gagal."); }
  };

  const ms = masukanStatus(doc);
  return (
    <section aria-label="Status faktur" className="mb-4 border border-gray-200 rounded-lg bg-white p-3 flex flex-wrap items-center gap-3">
      <span className="text-sm text-gray-700">Status:</span>
      <span className={`px-3 py-1 rounded-full text-xs font-medium ${ms.cls}`}>{ms.label}</span>
      <div className="flex flex-wrap gap-2 sm:ml-auto">
        {Object.entries(KREDIT_ACTIONS).filter(([, act]) => act.from.includes(k)).map(([key, act]) => (
          <button key={key} type="button" className={BTN_OUTLINE} onClick={() => setAsk(key)}>{act.label}</button>
        ))}
        {k === KREDIT.YA && <button type="button" className={BTN_OUTLINE} onClick={download}><PictureAsPdf fontSize="small" className="text-red-600" /> Download PDF</button>}
      </div>
      <KreditFlow flow={ask ? { key: ask, ids: [id] } : null} onClose={() => setAsk(null)} onDone={async () => { setAsk(null); await load(); if (onChanged) onChanged(); }} />
    </section>
  );
}
