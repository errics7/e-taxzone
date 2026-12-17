import React, { useState } from "react";
import toast from "react-hot-toast";
import { Close } from "@mui/icons-material";
import { buildErrorReport } from "./ebupotErrors";
import { FOCUS } from "./ui";

/**
 * Notifikasi gaya Coretax: kartu putih, garis kiri tebal, judul + pesan, tombol tutup.
 *  - sukses : garis HIJAU  (seperti "Success / Data successfully issued!")
 *  - gagal  : garis MERAH, memuat detail teknis (operasi, kode, status HTTP, pesan backend, endpoint)
 * Detail berasal dari buildErrorReport, yang tidak pernah memuat body/header/kredensial.
 */

export function ErrorDetails({ report, defaultOpen = false }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(report.text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch (e) { setCopied(false); }
  };
  return (
    <details className="mt-2 text-xs text-gray-700" open={defaultOpen}>
      <summary className={`cursor-pointer text-red-700 font-medium rounded ${FOCUS}`}>Detail teknis</summary>
      <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
        {report.lines.map(({ label, value }) => (
          <React.Fragment key={label}>
            <dt className="text-gray-500">{label}</dt>
            <dd className="font-mono break-words text-gray-900">{value}</dd>
          </React.Fragment>
        ))}
      </dl>
      {report.hint && <p className="mt-2 text-gray-700"><span className="font-medium">Saran:</span> {report.hint}</p>}
      <button type="button" onClick={copy} className={`mt-2 px-2 py-1 border border-gray-300 rounded bg-white hover:bg-gray-50 ${FOCUS}`}>
        {copied ? "Tersalin" : "Salin detail"}
      </button>
    </details>
  );
}

function NoticeCard({ t, tone, title, message, report }) {
  const isErr = tone === "error";
  return (
    <div role={isErr ? "alert" : "status"} data-tone={tone}
      className={`pointer-events-auto w-[min(92vw,440px)] bg-white rounded shadow-lg border border-gray-200 border-l-8 ${isErr ? "border-l-red-600" : "border-l-green-600"} px-4 py-3 transition-opacity duration-200 motion-reduce:transition-none ${t.visible ? "opacity-100" : "opacity-0"}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-base font-semibold text-gray-900">{title}</p>
          <p className="text-sm text-gray-700 mt-1 break-words">{message}</p>
        </div>
        <button type="button" aria-label="Tutup notifikasi" onClick={() => toast.dismiss(t.id)}
          className={`p-1 -mr-1 rounded text-gray-500 hover:text-gray-900 hover:bg-gray-100 ${FOCUS}`}>
          <Close fontSize="small" />
        </button>
      </div>
      {report && <ErrorDetails report={report} />}
    </div>
  );
}

export const notifySuccess = (message, title = "Success") => {
  toast.dismiss(); // notifikasi lama (mis. error percobaan sebelumnya) tidak menutupi yang baru
  return toast.custom((t) => <NoticeCard t={t} tone="success" title={title} message={message} />, { duration: 6000, position: "top-center" });
};

/** `error` boleh ServiceError / error axios / Error biasa. */
export const notifyError = (message, error, title = "Error") => {
  const report = error ? buildErrorReport(error) : null;
  return toast.custom((t) => <NoticeCard t={t} tone="error" title={title} message={message} report={report} />, { duration: 20000, position: "top-center" });
};
