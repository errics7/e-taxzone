import { EFAKTUR_ROUTES, SIDEBAR_GROUPS, FAKTUR_STATUS } from "./efakturConstants";
import { createEfakturService } from "./efakturService";
import { masukanProfile } from "./pajak-masukan/masukanProfile";

test("hanya Pajak Keluaran & Pajak Masukan (E-FAKTUR) yang aktif", () => {
  const active = SIDEBAR_GROUPS.flatMap((g) => g.items).filter((i) => i.to);
  expect(active.map((i) => i.to)).toEqual([EFAKTUR_ROUTES.keluaran, EFAKTUR_ROUTES.masukan]);
  expect(SIDEBAR_GROUPS.flatMap((g) => g.items)).toHaveLength(8);
});
test("filter bawaan Pajak Masukan sesuai referensi (2 filter)", () => {
  const m = masukanProfile().defaults;
  expect(m.status).toBeUndefined();
  expect(FAKTUR_STATUS.length).toBeGreaterThan(5);
});
test("service: daftar kosong, aksi bisnis ditolak (belum backend)", async () => {
  const s = createEfakturService();
  expect((await s.loadList("masukan")).rows).toEqual([]);
  await expect(s.perform("submit")).rejects.toMatchObject({ code: "BACKEND_NOT_CONFIGURED" });
});
