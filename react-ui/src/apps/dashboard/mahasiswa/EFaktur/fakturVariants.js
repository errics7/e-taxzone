import { KELUARAN_ROUTES, KELUARAN_TITLE, PARTY } from "./pajak-keluaran/keluaranConstants";
import { MASUKAN_ROUTES, MASUKAN_TITLE } from "./pajak-masukan/masukanConstants";
import { keluaranService, masukanService } from "./pajak-keluaran/keluaranService";

/** Pajak Keluaran dan Pajak Masukan memakai satu implementasi; perbedaannya hanya data ini (lawan transaksi, rute, service). */
export const VARIANTS = {
  keluaran: { kind: "keluaran", title: KELUARAN_TITLE, routes: KELUARAN_ROUTES, party: PARTY.keluaran, service: keluaranService },
  masukan: { kind: "masukan", title: MASUKAN_TITLE, routes: MASUKAN_ROUTES, party: PARTY.masukan, service: masukanService },
};
