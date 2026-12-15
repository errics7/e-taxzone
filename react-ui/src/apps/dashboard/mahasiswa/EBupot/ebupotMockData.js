/**
 * E-Bupot Unifikasi (BPPU) — mock data & konfigurasi halaman (frontend only).
 *
 * Semua data di file ini adalah DATA SIMULASI untuk keperluan UI/UX.
 * Bukan data perpajakan sungguhan. Tidak ada pemanggilan API / backend.
 *
 * Sumber istilah: Buku Manual Coretax 2024 – SPT Masa PPh Unifikasi (BPU Not Issued /
 * BPU Issued / Invalid). Label status selain yang tercantum di manual ditandai
 * "KEPUTUSAN" dan perlu dikonfirmasi (lihat CATATAN_KEPUTUSAN di bawah).
 */

export const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export const TAHUN_OPTIONS = [2026, 2025, 2024];
export const DEFAULT_TAHUN = 2026;
export const DEFAULT_BULAN = "Desember";

// NITKU simulasi (prefix 999 = bukan NPWP sungguhan)
export const NITKU_OPTIONS = [
  { value: "9990000000000001000000", label: "9990000000000001000000 - Kantor Pusat" },
  { value: "9990000000000001000001", label: "9990000000000001000001 - Cabang Malang" },
  { value: "9990000000000001000002", label: "9990000000000001000002 - Cabang Surabaya" },
];

export const JENIS_PAJAK_OPTIONS = [
  "PPh Pasal 4 ayat (2)",
  "PPh Pasal 15",
  "PPh Pasal 22",
  "PPh Pasal 23",
  "PPh Pasal 26",
];

// Status — "Draft" dan "Siap Ditandatangani" mengacu ke Save Draft / Submit di manual.
// "Normal", "Pengganti" (Amend), "Dibatalkan" (CANCELLED), "Dihapus" -> KEPUTUSAN.
export const STATUS_BY_VARIANT = {
  "belum-terbit": ["Draft", "Siap Ditandatangani"],
  diterbitkan: ["Normal", "Pengganti"],
  "tidak-valid": ["Dibatalkan", "Dihapus"],
};

export const TTD_OPTIONS = ["Belum Ditandatangani", "Sudah Ditandatangani"];

export const STATUS_STYLE = {
  Draft: "bg-yellow-100 text-yellow-800",
  "Siap Ditandatangani": "bg-blue-100 text-blue-800",
  Normal: "bg-green-100 text-green-800",
  Pengganti: "bg-blue-100 text-blue-800",
  Dibatalkan: "bg-red-100 text-red-800",
  Dihapus: "bg-gray-100 text-gray-800",
  "Belum Ditandatangani": "bg-gray-100 text-gray-800",
  "Sudah Ditandatangani": "bg-green-100 text-green-800",
};

export const COLUMNS = [
  { key: "masaBulan", label: "Masa Pajak (Bulan)", type: "select", sort: "bulan", width: "min-w-[150px]" },
  { key: "masaTahun", label: "Masa Pajak (Tahun)", type: "select", sort: "number", width: "min-w-[150px]" },
  { key: "nomor", label: "Nomor Pemotongan", type: "text", sort: "text", width: "min-w-[170px]" },
  { key: "status", label: "Status", type: "select", sort: "text", width: "min-w-[170px]" },
  { key: "ttd", label: "Status Tanda Tangan Elektronik", type: "select", sort: "text", width: "min-w-[210px]" },
  { key: "nitku", label: "NITKU/Nomor Identitas Sub Unit Organisasi", type: "select", sort: "text", width: "min-w-[260px]" },
  { key: "jenisPajak", label: "Jenis Pajak", type: "select", sort: "text", width: "min-w-[180px]" },
];

export const VARIANTS = {
  "belum-terbit": {
    title: "EBUPOT BPU BELUM TERBIT",
    crumb: "Belum Terbit",
    selectable: true,
    emptyText: "Tidak ada data yang ditemukan.",
  },
  diterbitkan: {
    title: "EBUPOT BPU DITERBITKAN",
    crumb: "Diterbitkan",
    selectable: true,
    emptyText: "Tidak ada data yang ditemukan.",
  },
  "tidak-valid": {
    title: "EBUPOT BPU TIDAK VALID",
    crumb: "Tidak Valid",
    selectable: false,
    emptyText: "Tidak ada data yang ditemukan.",
  },
};

// Hal-hal yang tidak dijelaskan manual/screenshot dan butuh keputusan lanjutan.
export const CATATAN_KEPUTUSAN = [
  "Label status 'Normal', 'Pengganti', 'Dihapus' serta 'Siap Ditandatangani' (manual hanya menyebut Draft/Submit, Issued, Cancelled).",
  "Isi menu 'Proses Massal' (diasumsikan Terbitkan Massal dan Hapus Massal).",
  "Isi layar 'Monitoring' dan format berkas 'Impor Data' (manual hanya menyebut XML Upload).",
  "Halaman 'Bukti Potong Saya' belum ada di manual BPPU.",
];

// ---------------------------------------------------------------------------
// Pembangkit data deterministik (tanpa Math.random agar tampilan stabil)
// ---------------------------------------------------------------------------

const pad = (n, l) => String(n).padStart(l, "0");
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";

const build = (variant, spec) =>
  spec.map(([bulanIdx, tahun, jenisIdx, nitkuIdx, status], i) => {
    const yy = String(tahun).slice(2);
    return {
      id: `${variant}-${i + 1}`,
      masaBulan: BULAN[bulanIdx],
      masaTahun: tahun,
      nomor: `${yy}${pad(bulanIdx + 1, 2)}${pad(i + 1, 4)}${LETTERS[(i * 7) % LETTERS.length]}${(i * 3) % 10}`,
      status,
      ttd: variant === "belum-terbit" ? "Belum Ditandatangani" : "Sudah Ditandatangani",
      nitku: NITKU_OPTIONS[nitkuIdx].value,
      jenisPajak: JENIS_PAJAK_OPTIONS[jenisIdx],
    };
  });

// [bulanIdx, tahun, jenisIdx, nitkuIdx, status]
const D = "Draft";
const S = "Siap Ditandatangani";
const BELUM = [
  [11, 2026, 3, 0, D], [11, 2026, 3, 0, S], [11, 2026, 2, 1, D], [11, 2026, 0, 0, D],
  [11, 2026, 3, 2, S], [11, 2026, 1, 1, D], [11, 2026, 4, 0, D], [11, 2026, 3, 1, D],
  [11, 2026, 2, 0, S], [11, 2026, 3, 2, D], [11, 2026, 0, 1, D],
  [10, 2026, 3, 0, D], [10, 2026, 2, 2, S], [10, 2026, 3, 1, D],
  [9, 2025, 3, 0, D], [11, 2025, 0, 0, D],
];

const N = "Normal";
const P = "Pengganti";
const TERBIT = [
  [11, 2026, 3, 0, N], [11, 2026, 3, 1, N], [11, 2026, 2, 0, P], [11, 2026, 0, 2, N],
  [11, 2026, 3, 0, N], [11, 2026, 4, 1, N],
  [10, 2026, 3, 0, N], [10, 2026, 3, 1, N], [10, 2026, 1, 0, N], [10, 2026, 2, 2, P],
  [9, 2026, 3, 0, N], [9, 2025, 3, 0, N], [8, 2025, 0, 1, N], [7, 2025, 3, 0, P],
];

const TIDAK_VALID = [
  [11, 2026, 3, 0, "Dibatalkan"], [11, 2026, 2, 1, "Dihapus"], [11, 2026, 3, 2, "Dibatalkan"],
  [10, 2026, 0, 0, "Dihapus"], [7, 2025, 3, 1, "Dibatalkan"],
];

export const MOCK_DATA = {
  "belum-terbit": build("belum-terbit", BELUM),
  diterbitkan: build("diterbitkan", TERBIT),
  "tidak-valid": build("tidak-valid", TIDAK_VALID),
};

export const MONITORING_MOCK = [
  { id: 1, berkas: "impor-bppu-desember-2026.xml", waktu: "14 Des 2026 09:12", status: "Selesai", ket: "12 dari 12 baris diproses" },
  { id: 2, berkas: "impor-bppu-november-2026.xml", waktu: "02 Des 2026 15:40", status: "Selesai", ket: "9 dari 10 baris diproses" },
  { id: 3, berkas: "impor-bppu-oktober-2026.xml", waktu: "03 Nov 2026 10:05", status: "Gagal", ket: "Struktur berkas tidak sesuai skema" },
];

export const monthIndex = (name) => BULAN.indexOf(name);
