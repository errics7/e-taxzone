import React, { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, IconButton } from "@mui/material";
import toast from "react-hot-toast";
import { Close } from "@mui/icons-material";
import Combobox from "./Combobox";
import { RequiredMark } from "./BpuFormFields";
import { buildErrorReport } from "./ebupotErrors";
import { ErrorDetails, notifyError } from "./notify";
import {
  SIGNING_TYPE, KO_DJP, SIGN_COPY, emptySignature, credentialHints, validateSignature, toSignaturePayload,
} from "./bpuSignLogic";
import { BTN_PRIMARY, BTN_OUTLINE, FIELD } from "./ui";

const Row = ({ id, label, required, error, hint, children }) => (
  <div className="grid gap-1 sm:gap-4 sm:grid-cols-[minmax(0,180px)_minmax(0,1fr)] items-start py-1.5">
    <label htmlFor={id} className="text-sm text-gray-700 sm:pt-2">{label}{required && <RequiredMark />}</label>
    <div className="min-w-0">
      {children}
      {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-gray-500">{hint}</p>}
      {error && <p id={`${id}-err`} role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  </div>
);

/**
 * Modal Sign Document (Terbitkan / Ganti / Batalkan).
 * onConfirm(signaturePayload) harus mengembalikan Promise: resolve = backend sukses,
 * reject = gagal. Modal TIDAK mengubah status dokumen apa pun; itu urusan backend.
 * Kredensial hanya hidup di state komponen ini dan dihapus saat modal ditutup.
 */
export default function SignDocumentDialog({ open, mode, count = 1, onConfirm, onClose, service }) {
  const [sig, setSig] = useState(emptySignature);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(null);
  const [providers, setProviders] = useState({ status: "loading", items: [] });
  const alive = useRef(true);
  const copy = SIGN_COPY[mode] || SIGN_COPY.issue;
  const hints = credentialHints(sig.providerId);

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  useEffect(() => {
    if (!open) return undefined;
    setSig(emptySignature()); setErrors({}); setFailure(null); setBusy(false);
    setProviders({ status: "loading", items: [] });
    let live = true;
    service.getSignerProviders()
      .then((r) => live && setProviders({ status: r.available ? "ready" : "unavailable", items: r.items || [] }))
      .catch(() => live && setProviders({ status: "error", items: [] }));
    return () => { live = false; };
  }, [open, service]);

  const patch = (k, v) => { setSig((s) => ({ ...s, [k]: v })); setErrors((e) => { if (!e[k]) return e; const n = { ...e }; delete n[k]; return n; }); };
  const options = [KO_DJP, ...providers.items];
  const providerHint =
    providers.status === "unavailable" ? "Daftar penyedia sertifikat elektronik lainnya belum tersedia (menunggu integrasi backend)."
    : providers.status === "error" ? "Daftar penyedia sertifikat elektronik gagal dimuat; hanya KO DJP yang tersedia."
    : undefined;

  const close = () => { if (busy) return; setSig(emptySignature()); onClose(); };

  const confirm = async () => {
    const errs = validateSignature(sig);
    setErrors(errs);
    if (Object.keys(errs).length) {
      const first = ["providerId", "signerId", "signerPassword"].find((k) => errs[k]);
      const el = document.getElementById(`sign-${first}`);
      if (el) el.focus();
      return;
    }
    toast.dismiss(); // buang notifikasi percobaan sebelumnya
    setBusy(true); setFailure(null);
    try {
      await onConfirm(toSignaturePayload(sig));
      if (alive.current) { setSig(emptySignature()); setBusy(false); }
    } catch (e) {
      if (!alive.current) return;
      setFailure(buildErrorReport(e));
      setBusy(false);
      notifyError(copy.failure, e);
    }
  };

  return (
    <Dialog open={open} onClose={close} maxWidth="md" fullWidth aria-labelledby="sign-title" disableEscapeKeyDown={busy}>
      <div className="flex items-center justify-between px-6 pt-5 pb-2">
        <h2 id="sign-title" className="text-xl font-semibold text-blue-900 m-0">Sign Document</h2>
        <IconButton aria-label="Tutup" onClick={close} disabled={busy} size="small"><Close fontSize="small" /></IconButton>
      </div>
      <DialogContent sx={{ pt: 1, overflow: "visible" }}>
        <p className="text-sm text-gray-600 mb-3">{copy.note(count)}</p>
        <form noValidate onSubmit={(ev) => { ev.preventDefault(); confirm(); }} autoComplete="off">
          <fieldset className="border border-gray-200 rounded">
            <legend className="sr-only">Signature</legend>
            <div className="bg-gray-50 border-b border-gray-200 px-4 py-2 text-sm font-semibold text-gray-800" aria-hidden="true">Signature</div>
            <div className="px-4 py-3">
              <Row id="sign-signingType" label="Signing Type" required>
                <input id="sign-signingType" type="text" value={SIGNING_TYPE.label} disabled className={`${FIELD} w-full bg-gray-100 text-gray-700`} />
              </Row>
              <Row id="sign-providerId" label="Signer Provider" required error={errors.providerId} hint={providerHint}>
                <Combobox id="sign-providerId" value={sig.providerId} options={options} onChange={(v) => patch("providerId", v)}
                  loading={providers.status === "loading"} invalid={!!errors.providerId}
                  describedBy={[errors.providerId && "sign-providerId-err", providerHint && "sign-providerId-hint"].filter(Boolean).join(" ") || undefined} />
              </Row>
              <Row id="sign-signerId" label="Signer ID" required error={errors.signerId} hint={hints.id}>
                <input id="sign-signerId" type="text" value={sig.signerId} onChange={(e) => patch("signerId", e.target.value)}
                  autoComplete="off" spellCheck={false} aria-invalid={!!errors.signerId || undefined}
                  aria-describedby={[errors.signerId && "sign-signerId-err", hints.id && "sign-signerId-hint"].filter(Boolean).join(" ") || undefined}
                  className={`${FIELD} w-full ${errors.signerId ? "border-red-500" : ""}`} />
              </Row>
              <Row id="sign-signerPassword" label="Signer Password" required error={errors.signerPassword} hint={hints.password}>
                <input id="sign-signerPassword" type="password" value={sig.signerPassword} onChange={(e) => patch("signerPassword", e.target.value)}
                  autoComplete="new-password" aria-invalid={!!errors.signerPassword || undefined}
                  aria-describedby={[errors.signerPassword && "sign-signerPassword-err", hints.password && "sign-signerPassword-hint"].filter(Boolean).join(" ") || undefined}
                  className={`${FIELD} w-full ${errors.signerPassword ? "border-red-500" : ""}`} />
              </Row>
            </div>
          </fieldset>

          {failure && (
            <div role="alert" data-testid="sign-failure" className="mt-4 border border-red-200 border-l-8 border-l-red-600 bg-red-50 rounded px-4 py-3">
              <p className="text-sm font-semibold text-red-800">{copy.failure}</p>
              <p className="text-sm text-gray-800 mt-1">{failure.message}</p>
              <ErrorDetails report={failure} defaultOpen />
              <p className="text-xs text-gray-600 mt-2">Anda dapat memperbaiki isian lalu menekan Confirm Sign untuk mencoba lagi.</p>
            </div>
          )}

          <div className="flex flex-wrap gap-2 mt-5 mb-1">
            <button type="submit" className={`${BTN_PRIMARY} !bg-yellow-400 !text-gray-900 hover:!bg-yellow-500`} disabled={busy}>
              {busy ? "Memproses..." : "Confirm Sign"}
            </button>
            <button type="button" className={BTN_OUTLINE} onClick={close} disabled={busy}>Close</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
