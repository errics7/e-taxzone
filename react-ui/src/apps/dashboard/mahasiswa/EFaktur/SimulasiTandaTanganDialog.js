import React, { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, IconButton } from "@mui/material";
import { Close } from "@mui/icons-material";
import Combobox from "../EBupot/Combobox";
import { RequiredMark } from "../EBupot/BpuFormFields";
import { BTN_PRIMARY, BTN_OUTLINE, FIELD } from "./ui";

export const SIGNER_PROVIDERS = [{ value: "SIMULASI_ETAXZONE", label: "Simulasi E-TaxZone" }];

const Row = ({ id, label, required, error, hint, children }) => (
  <div className="grid gap-1 sm:gap-4 sm:grid-cols-[minmax(0,180px)_minmax(0,1fr)] items-start py-1.5">
    <label htmlFor={id} className="text-sm text-gray-700 sm:pt-2">{label}{required && <RequiredMark />}</label>
    <div className="min-w-0">
      {children}
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
      {error && <p id={`${id}-err`} role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  </div>
);

/**
 * Konfirmasi tanda tangan SIMULASI (satu dialog untuk submit dari tabel dan dari form).
 * Signer ID/Password hanya isian simulasi: TIDAK divalidasi, TIDAK dikirim ke service, TIDAK disimpan. onConfirm(signer) -> Promise; dialog hanya menutup bila ditutup oleh pemanggil.
 */
export default function SimulasiTandaTanganDialog({ open, count = 1, onConfirm, onClose }) {
  const [provider, setProvider] = useState("");
  const [signerId, setSignerId] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { if (open) { setProvider(""); setSignerId(""); setPassword(""); setErrors({}); setFailure(""); setBusy(false); } }, [open]);

  const confirm = async () => {
    if (busy) return; // cegah klik ganda
    const e = {};
    if (!provider) e.provider = "Signer Provider wajib dipilih.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true); setFailure("");
    try {
      await onConfirm({ provider: SIGNER_PROVIDERS.find((p) => p.value === provider).label, nama: "Pengguna" });
    } catch (err) {
      if (alive.current) setFailure(err.message || "Proses gagal.");
    } finally { if (alive.current) setBusy(false); }
  };
  const close = () => { if (!busy) onClose(); };

  return (
    <Dialog open={open} onClose={close} maxWidth="md" fullWidth aria-labelledby="sim-sign-title" disableEscapeKeyDown={busy}>
      <div className="flex items-center justify-between px-6 pt-5 pb-2">
        <h2 id="sim-sign-title" className="text-xl font-semibold text-blue-900 m-0">Sign Document</h2>
        <IconButton aria-label="Tutup" onClick={close} disabled={busy} size="small"><Close fontSize="small" /></IconButton>
      </div>
      <DialogContent sx={{ pt: 1, overflow: "visible" }}>
        <form noValidate autoComplete="off" onSubmit={(ev) => { ev.preventDefault(); confirm(); }}>
          <fieldset className="border border-gray-200 rounded">
            <legend className="sr-only">Signature</legend>
            <div className="bg-gray-50 border-b border-gray-200 px-4 py-2 text-sm font-semibold text-gray-800" aria-hidden="true">Signature</div>
            <div className="px-4 py-3">
              <Row id="sim-type" label="Signing Type" required>
                <input id="sim-type" type="text" value="Tax Payer Signature" disabled className={`${FIELD} w-full bg-gray-100 text-gray-700`} />
              </Row>
              <Row id="sim-provider" label="Signer Provider" required error={errors.provider}>
                <Combobox id="sim-provider" value={provider} options={SIGNER_PROVIDERS} onChange={(v) => { setProvider(v); setErrors((x) => ({ ...x, provider: undefined })); }} invalid={Boolean(errors.provider)} placeholder="Please select" />
              </Row>
              <Row id="sim-id" label="Signer ID">
                <input id="sim-id" type="text" value={signerId} maxLength={100} autoComplete="off" onChange={(e) => setSignerId(e.target.value)} className={`${FIELD} w-full`} />
              </Row>
              <Row id="sim-password" label="Signer Password">
                <input id="sim-password" type="password" value={password} maxLength={100} autoComplete="new-password" onChange={(e) => setPassword(e.target.value)} className={`${FIELD} w-full`} />
              </Row>
            </div>
          </fieldset>
          {failure && <p role="alert" className="mt-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded p-2">{failure}</p>}
          <div className="flex flex-wrap gap-2 mt-5 mb-1">
            <button type="submit" disabled={busy} className={`${BTN_PRIMARY} !bg-yellow-400 !text-gray-900 hover:!bg-yellow-500`}>{busy ? "Memproses..." : "Confirm Sign"}</button>
            <button type="button" className={BTN_OUTLINE} onClick={close} disabled={busy}>Close</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
