import React, { useState } from "react";
import { Dialog, DialogTitle, DialogContent, DialogActions, IconButton } from "@mui/material";
import { Close, UploadFile } from "@mui/icons-material";
import { STATUS_STYLE } from "./bpuConstants";
import { BTN_PRIMARY, BTN_OUTLINE, BTN_DANGER, BTN_SUCCESS, FOCUS } from "./ui";

const Title = ({ children, onClose }) => (
  <DialogTitle sx={{ pr: 6 }}>
    <span className="text-lg font-semibold text-blue-900">{children}</span>
    <IconButton aria-label="Tutup" onClick={onClose} size="small" sx={{ position: "absolute", right: 12, top: 12 }}>
      <Close fontSize="small" />
    </IconButton>
  </DialogTitle>
);

/** Konfirmasi umum (Hapus / Terbitkan / Batalkan / Proses Massal). */
export function ConfirmDialog({ open, title, tone = "danger", confirmLabel, onConfirm, onClose, children }) {
  const btn = tone === "danger" ? BTN_DANGER : tone === "success" ? BTN_SUCCESS : BTN_PRIMARY;
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth aria-labelledby="bpu-confirm-title">
      <Title onClose={onClose}>{title}</Title>
      <DialogContent><div className="text-sm text-gray-700 space-y-2" id="bpu-confirm-title">{children}</div></DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <button type="button" onClick={onClose} className={BTN_OUTLINE}>Batal</button>
        <button type="button" onClick={onConfirm} className={btn}>{confirmLabel}</button>
      </DialogActions>
    </Dialog>
  );
}

/** Detail ringkas (baca-saja). */
export function DetailDialog({ row, onClose }) {
  return (
    <Dialog open={Boolean(row)} onClose={onClose} maxWidth="sm" fullWidth>
      <Title onClose={onClose}>Detail Bukti Pemotongan</Title>
      <DialogContent>
        {row && (
          <dl className="grid grid-cols-[minmax(0,180px)_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm">
            {[
              ["Nomor Pemotongan", row.nomor],
              ["Masa Pajak", `${row.masaBulan} ${row.masaTahun}`],
              ["Status", row.status],
              ["Status Tanda Tangan Elektronik", row.ttd],
              ["NITKU/Nomor Identitas Sub Unit Organisasi", row.nitku],
              ["Jenis Pajak", row.jenisPajak],
            ].map(([k, v]) => (
              <React.Fragment key={k}>
                <dt className="text-gray-500">{k}</dt>
                <dd className="text-gray-900 font-medium break-words">
                  {k === "Status" || k.startsWith("Status Tanda") ? (
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${STATUS_STYLE[v] || ""}`}>{v}</span>
                  ) : v}
                </dd>
              </React.Fragment>
            ))}
          </dl>
        )}
        <p className="mt-4 text-xs text-gray-500">Data simulasi untuk keperluan antarmuka. Rincian penghasilan dan DPP belum disertakan pada tahap ini.</p>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <button type="button" onClick={onClose} className={BTN_OUTLINE}>Tutup</button>
      </DialogActions>
    </Dialog>
  );
}

/** Impor Data — hanya memilih berkas; tidak diproses/diunggah. */
export function ImportDialog({ open, onClose, onSubmit }) {
  const [file, setFile] = useState(null);
  const close = () => { setFile(null); onClose(); };
  return (
    <Dialog open={open} onClose={close} maxWidth="sm" fullWidth>
      <Title onClose={close}>Impor Data</Title>
      <DialogContent>
        <p className="text-sm text-gray-700 mb-3">Pilih berkas untuk membuat bukti pemotongan secara massal. Pada tahap ini berkas tidak diunggah maupun diproses.</p>
        <label htmlFor="bpu-import-file" className={`flex flex-col items-center justify-center gap-2 border-2 border-dashed border-gray-300 rounded-lg p-8 cursor-pointer hover:bg-gray-50 transition-colors focus-within:ring-2 focus-within:ring-blue-600`}>
          <UploadFile className="text-blue-900" />
          <span className="text-sm text-gray-700">{file ? file.name : "Klik untuk memilih berkas (.xml)"}</span>
          <input id="bpu-import-file" type="file" accept=".xml" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        </label>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <button type="button" onClick={close} className={BTN_OUTLINE}>Batal</button>
        <button type="button" disabled={!file} onClick={() => { onSubmit(file); setFile(null); }} className={BTN_PRIMARY}>Impor</button>
      </DialogActions>
    </Dialog>
  );
}

/** Monitoring — belum ada sumber data proses; tampilkan empty state. */
export function MonitoringDialog({ open, onClose }) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <Title onClose={onClose}>Monitoring</Title>
      <DialogContent>
        <div className="text-center py-8">
          <p className="text-base font-medium text-gray-700">Belum ada proses yang tercatat.</p>
          <p className="text-sm text-gray-500 mt-1">Riwayat proses impor dan proses massal akan tampil di sini setelah terhubung dengan backend.</p>
        </div>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <button type="button" onClick={onClose} className={`${BTN_OUTLINE} ${FOCUS}`}>Tutup</button>
      </DialogActions>
    </Dialog>
  );
}
