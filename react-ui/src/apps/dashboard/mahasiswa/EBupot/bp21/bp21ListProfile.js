import { BP21_COLUMNS, BP21_VARIANTS, BP21_ROUTES, BP21_CHIP_LABELS } from "./bp21Constants";
import { BP21_LIST_PROFILE_BASE } from "./bp21Service";

export const BP21_LIST_PROFILE = {
  ...BP21_LIST_PROFILE_BASE,
  columns: BP21_COLUMNS,
  variants: BP21_VARIANTS,
  routes: BP21_ROUTES,
  createLabel: "Buat eBupot BP21",
  exportPrefix: "ebupot-bp21",
  tableLabel: "Tabel BP21, dapat digulir horizontal",
  chipLabels: BP21_CHIP_LABELS,
};
