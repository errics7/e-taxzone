import { MP_COLUMNS, MP_VARIANTS, MP_ROUTES, MP_CHIP_LABELS } from "./mpConstants";
import { MP_LIST_PROFILE_BASE } from "./mpService";

export const MP_LIST_PROFILE = {
  ...MP_LIST_PROFILE_BASE,
  columns: MP_COLUMNS,
  variants: MP_VARIANTS,
  routes: MP_ROUTES,
  createLabel: "Buat eBupot MP",
  exportPrefix: "ebupot-mp",
  tableLabel: "Tabel MP, dapat digulir horizontal",
  chipLabels: MP_CHIP_LABELS,
};
