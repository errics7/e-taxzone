/**
 * Konstanta bersama modul E-Faktur (simulasi pembelajaran E-TaxZone — BUKAN e-Faktur resmi DJP/Coretax).
 * Tahap ini: initial UI/UX saja. Istilah status mengikuti Buku Manual Coretax "Pelaporan SPT Masa PPN" (hlm. 19);
 * item yang belum jelas ditandai "perlu dikonfirmasi".
 */
import { BULAN } from "../EBupot/bpuConstants";

export const EFAKTUR_ROOT = "/home/efaktur";
export const EFAKTUR_NAME = "e-Faktur";
export const EFAKTUR_NAV_LABEL = "E-Faktur";
export const EFAKTUR_SIM_NOTICE =
  "Simulasi pembelajaran E-TaxZone. Bukan e-Faktur resmi DJP/Coretax dan belum terhubung ke backend.";

export const EFAKTUR_ROUTES = {
  dasbor: `${EFAKTUR_ROOT}/dasbor`,
  keluaran: `${EFAKTUR_ROOT}/pajak-keluaran`,
  masukan: `${EFAKTUR_ROOT}/pajak-masukan`,
};

/** Struktur sidebar (dari referensi Coretax). Hanya item dengan `to` yang bisa dibuka; sisanya tampil tapi nonaktif. */
export const SIDEBAR_GROUPS = [
  {
    label: "E-FAKTUR",
    items: [
      { label: "Pajak Keluaran", to: EFAKTUR_ROUTES.keluaran },
      { label: "Pajak Masukan", to: EFAKTUR_ROUTES.masukan },
      { label: "Retur Pajak Keluaran" },
      { label: "Retur Pajak Masukan" },
    ],
  },
  {
    label: "DOKUMEN LAINNYA",
    items: [
      { label: "Pajak Keluaran" },
      { label: "Pajak Masukan" },
      { label: "Retur Dokumen Lain Keluaran" },
      { label: "Retur Dokumen Lain Masukan" },
    ],
  },
];
export const NOT_AVAILABLE_TOOLTIP = "Belum tersedia pada tahap simulasi ini";

/** Status Faktur Pajak (kode Coretax → label Indonesia). Daftar mengikuti manual; label "perlu dikonfirmasi". */
export const FAKTUR_STATUS = [
  { code: "CREATED", label: "Dibuat" },
  { code: "APPROVED", label: "Disetujui" },
  { code: "SAVED_INVALID", label: "Tersimpan (Tidak Valid)" },
  { code: "SIGNING_IN_PROCESS", label: "Proses Penandatanganan" },
  { code: "AMENDED", label: "Faktur Pengganti" },
  { code: "CANCELLED", label: "Dibatalkan" },
  { code: "DELETED", label: "Dihapus" },
  { code: "WAITING_FOR_AMENDMENT", label: "Menunggu Penggantian" },
  { code: "WAITING_FOR_CANCELLATION", label: "Menunggu Pembatalan" },
];

/** Legenda Dasbor Faktur Pajak (sesuai screenshot referensi). Semua 0 — tanpa angka palsu. */
export const DASHBOARD_LEGEND = [
  "Disetujui & Dilaporkan", "Disetujui Belum Dilaporkan", "Dibatalkan", "Faktur Pengganti", "Dibuat",
  "Tersimpan (Tidak Valid)", "Dihapus", "Menunggu Pembatalan", "Menunggu Penggantian",
];

export const MONITORING_ITEMS = ["Monitoring Faktur Pajak", "Monitoring Pelaporan"]; // perlu dikonfirmasi isi sebenarnya
export const BULK_ITEMS = ["Kirim Faktur (Submit)", "Hapus Faktur", "Unggah XML"]; // perlu dikonfirmasi isi sebenarnya

export const monthOptions = BULAN.map((b) => ({ value: b, label: b }));
export const yearOptions = (now = new Date()) => {
  const y = now.getFullYear();
  return [y + 1, y, y - 1, y - 2].map((v) => ({ value: String(v), label: String(v) }));
};
export const defaultPeriod = (now = new Date()) => ({ bulan: BULAN[now.getMonth()], tahun: String(now.getFullYear()) });

export const KELUARAN_PROFILE_DEFAULTS = { status: ["CREATED", "APPROVED", "SAVED_INVALID"] };
