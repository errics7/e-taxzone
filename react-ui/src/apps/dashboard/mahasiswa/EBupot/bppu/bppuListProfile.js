import { COLUMNS, VARIANTS, ROUTES } from "../bpuConstants";
import { ebupotService, documentToRow } from "./bppuService";

const BPPU_CHIP_LABELS = {
  masaBulan: "Masa Pajak (Bulan)",
  masaTahun: "Masa Pajak (Tahun)",
  nomor: "Nomor Pemotongan",
  status: "Status",
  ttd: "Status Tanda Tangan Elektronik",
  nitku: "NITKU",
  jenisPajak: "Jenis Pajak",
};

export const BPPU_LIST_PROFILE = {
  service: ebupotService,
  toRow: documentToRow,
  columns: COLUMNS,
  variants: VARIANTS,
  routes: ROUTES,
  createLabel: "Buat eBupot BPU",
  exportPrefix: "ebupot-bppu",
  tableLabel: "Tabel BPPU, dapat digulir horizontal",
  chipLabels: BPPU_CHIP_LABELS,
};
