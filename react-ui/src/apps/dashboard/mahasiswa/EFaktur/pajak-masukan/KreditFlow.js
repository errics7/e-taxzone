import React, { useState } from "react";
import toast from "react-hot-toast";
import { ConfirmDialog } from "../../EBupot/BpuDialogs";
import SimulasiTandaTanganDialog from "../SimulasiTandaTanganDialog";
import { masukanService } from "../pajak-keluaran/keluaranService";
import { KREDIT } from "./masukanConstants";

/**
 * Aksi status Faktur Masukan (Coretax: Credit / Uncredit / kembali ke Approved).
 * `from` = keputusan kredit asal yang diperbolehkan; tombol hanya aktif bila SEMUA faktur terpilih memenuhi `from`.
 * Alur: tombol -> Confirmation (Batal/Ya) -> Sign Document (simulasi, seperti Submit Keluaran) -> status berubah.
 */
export const KREDIT_ACTIONS = {
  kreditkan: { target: KREDIT.YA, from: [KREDIT.BELUM, KREDIT.TIDAK], label: "Kreditkan", status: "credit", done: "Credited" },
  batal: { target: KREDIT.TIDAK, from: [KREDIT.BELUM, KREDIT.YA], label: "Batal Kredit", status: "uncredit", done: "Uncredited" },
  kembali: { target: KREDIT.BELUM, from: [KREDIT.YA, KREDIT.TIDAK], label: "Kembalikan ke Approved", status: "approved", done: "Approved" },
};

export const kreditOfDoc = (r) => (r && r.status === "APPROVED" ? r.kredit || KREDIT.BELUM : null);
export const actionEnabled = (key, docs) => docs.length > 0 && docs.every((r) => { const k = kreditOfDoc(r); return k && KREDIT_ACTIONS[key].from.includes(k); });

export default function KreditFlow({ flow, onClose, onDone }) {
  const [step, setStep] = useState("confirm");
  const act = flow ? KREDIT_ACTIONS[flow.key] : null;
  React.useEffect(() => { if (flow) setStep("confirm"); }, [flow]);
  const sign = async () => {
    const r = await masukanService.decideKredit(flow.ids, act.target);
    if (!r.ok) throw new Error(r.results.find((x) => !x.ok).message);
    toast.success(`${flow.ids.length} faktur berstatus ${act.done}.`);
    onDone();
  };
  return (
    <>
      <ConfirmDialog open={Boolean(flow) && step === "confirm"} tone="primary" title="Confirmation" confirmLabel="Ya" onConfirm={() => setStep("sign")} onClose={onClose}>
        <p>Apakah Anda yakin ingin mengubah status menjadi <b>{act ? act.status : ""}</b> dari <b>{flow ? flow.ids.length : 0}</b> faktur pajak masukan ini?</p>
      </ConfirmDialog>
      <SimulasiTandaTanganDialog open={Boolean(flow) && step === "sign"} count={flow ? flow.ids.length : 0} onConfirm={sign} onClose={onClose} />
    </>
  );
}
