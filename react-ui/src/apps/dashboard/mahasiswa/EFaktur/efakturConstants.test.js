import { EFAKTUR_ROUTES, SIDEBAR_GROUPS, FAKTUR_STATUS } from "./efakturConstants";
import { createEfakturService } from "./efakturService";
import { keluaranProfile } from "./pajak-keluaran/keluaranProfile";
import { masukanProfile } from "./pajak-masukan/masukanProfile";

test("hanya Pajak Keluaran & Pajak Masukan (E-FAKTUR) yang aktif", () => {
  const active = SIDEBAR_GROUPS.flatMap((g) => g.items).filter((i) => i.to);
  expect(active.map((i) => i.to)).toEqual([EFAKTUR_ROUTES.keluaran, EFAKTUR_ROUTES.masukan]);
  expect(SIDEBAR_GROUPS.flatMap((g) => g.items)).toHaveLength(8);
});
test("filter bawaan sesuai referensi (3 dan 2 filter)", () => {
  const k = keluaranProfile().defaults; const m = masukanProfile().defaults;
  expect(k.status).toEqual(["CREATED", "APPROVED", "SAVED_INVALID"]);
  expect(k.bulan).toHaveLength(1);
  expect(m.status).toBeUndefined();
  expect(FAKTUR_STATUS.length).toBeGreaterThan(5);
});
test("service: daftar kosong, aksi bisnis ditolak (belum backend)", async () => {
  const s = createEfakturService();
  expect((await s.loadList("keluaran")).rows).toEqual([]);
  await expect(s.perform("submit")).rejects.toMatchObject({ code: "BACKEND_NOT_CONFIGURED" });
});
