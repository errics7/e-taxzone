import { BPA1_COLUMNS, BPA1_VARIANTS, BPA1_ROUTES, BPA1_CHIP_LABELS } from "./bpa1Constants";
import { BPA1_LIST_PROFILE_BASE } from "./bpa1Service";

export const BPA1_LIST_PROFILE = {
  ...BPA1_LIST_PROFILE_BASE,
  columns: BPA1_COLUMNS,
  variants: BPA1_VARIANTS,
  routes: BPA1_ROUTES,
  createLabel: "Buat eBupot BPA1",
  exportPrefix: "ebupot-bpa1",
  tableLabel: "Tabel BPA1, dapat digulir horizontal",
  chipLabels: BPA1_CHIP_LABELS,
};
