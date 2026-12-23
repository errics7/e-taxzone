import { configureTaxRules, getTaxRule, SCREENSHOT_RULES } from "./keluaranTaxRules";
import { calcLine, calcTotals, grossOf } from "./keluaranCalculation";
import {
  emptyKeluaranForm, setUangMuka, setPelunasan, derivePeriod, changeKode, hasSpecialData, validateDraft, validateSubmit, validateItem, newItem, buildPayload, getCalc,
} from "./keluaranFormLogic";
import { createKeluaranService } from "./keluaranService";
import { STATUS } from "./keluaranConstants";

// ATURAN UJI (bukan aturan pajak): hanya untuk menguji mesin hitung.
const TEST_RULE = { kode: "01", berlakuMulai: "2026-01-01", verified: true, sumber: "TEST", tarifPpnPersen: 10, ppnbmBerlaku: true, pembulatan: "HALF_UP" };
const item = (o = {}) => ({ ...newItem(), nama: "X", hargaSatuan: 100000, kuantitas: 123, diskon: 100000, tarifPpnbm: 10, ...o });
const full = (o = {}) => f0(o);
const f0 = (o = {}) => ({ ...emptyKeluaranForm("2026-12-06"), kodeTransaksi: "04", pembeli: { tin: "1234567890123456", nama: "PT A", alamat: "Jl", kodePos: "", email: "" }, items: [item()], ...o });

afterEach(() => configureTaxRules(SCREENSHOT_RULES));

test("Uang Muka dan Pelunasan saling eksklusif", () => {
  let f = setUangMuka(emptyKeluaranForm(""), true);
  expect([f.uangMuka, f.pelunasan]).toEqual([true, false]);
  f = setPelunasan(f, true);
  expect([f.uangMuka, f.pelunasan]).toEqual([false, true]);
  f = setUangMuka(f, true);
  expect([f.uangMuka, f.pelunasan]).toEqual([true, false]);
});
test("Masa & Tahun dari tanggal faktur (bukan tanggal sekarang)", () => {
  expect(derivePeriod("2026-12-06")).toMatchObject({ masaPajak: 12, masaLabel: "Desember", tahunPajak: 2026 });
  expect(derivePeriod("2025-01-31")).toMatchObject({ masaPajak: 1, tahunPajak: 2025 });
  expect(derivePeriod("")).toMatchObject({ masaPajak: null });
});
test("aritmetika baris (screenshot: 100.000 x 123 - 100.000 = 12.200.000)", () => {
  expect(grossOf(item())).toBe(12300000);
  const l = calcLine(item(), null);
  expect(l.totalHarga).toBe(12200000);
  expect(l.available).toBe(false);
  expect(l.ppn).toBeNull();
});
test("aturan screenshot: 12.200.000 -> PPN 12% = 1.464.000, PPnBM 10% = 1.220.000; kode 04-10 tetap belum tersedia", () => {
  const rule = getTaxRule("01", "2026-12-06");
  expect(calcLine(item(), rule)).toMatchObject({ totalHarga: 12200000, dpp: 12200000, tarifPpn: 12, ppn: 1464000, ppnbm: 1220000, available: true });
  expect(calcLine(item({ hargaSatuan: 1000000, kuantitas: 1, diskon: 0, tarifPpnbm: 0 }), rule).ppn).toBe(120000);
  ["04", "05", "06", "07", "08", "09", "10"].forEach((k) => expect(getTaxRule(k, "2026-12-06")).toBeNull());
  expect(getTaxRule("01", "2024-12-31")).toBeNull();
});
test("tanpa aturan terverifikasi: PPN tidak dihitung dan submit diblokir", () => {
  expect(getTaxRule("04", "2026-12-06")).toBeNull();
  const f = full();
  expect(getCalc(f).available).toBe(false);
  expect(validateSubmit(f).calc).toMatch(/belum tersedia/);
  expect(buildPayload(f).calculation).toEqual({ available: false, verified: false });
});
test("aturan hanya aktif bila verified:true dan dalam masa berlaku", () => {
  configureTaxRules([{ ...TEST_RULE, verified: false }]);
  expect(getTaxRule("01", "2026-12-06")).toBeNull();
  configureTaxRules([{ ...TEST_RULE, berlakuSampai: "2026-06-30" }]);
  expect(getTaxRule("01", "2026-12-06")).toBeNull();
  expect(getTaxRule("01", "2026-03-01")).not.toBeNull();
});
test("mesin hitung dengan aturan uji (bilangan bulat, tanpa floating point)", () => {
  configureTaxRules([TEST_RULE]);
  const l = calcLine(item(), getTaxRule("01", "2026-12-06"));
  expect(l).toMatchObject({ dpp: 12200000, ppn: 1220000, ppnbm: 1220000, tarifPpn: 10, available: true });
  const t = calcTotals([item(), item({ kuantitas: 2.5, hargaSatuan: 333, diskon: 0 })], getTaxRule("01", "2026-12-06"));
  expect(t.totalDpp).toBe(12200000 + 833); // 333 x 2,5 = 832,5 -> 833 (half up)
  expect(t.totalKeseluruhan).toBe(t.totalDpp + t.totalPpn + t.totalPpnbm);
});
test("DPP nilai lain mengikuti pecahan aturan; PPN dari DPP nilai lain", () => {
  const rule = { ...TEST_RULE, dppNilaiLain: { pembilang: 11, penyebut: 12 }, tarifPpnPersen: 12 };
  const l = calcLine(item({ hargaSatuan: 12000000, kuantitas: 1, diskon: 0, tarifPpnbm: 0 }), rule);
  expect([l.dpp, l.dppNilaiLain, l.ppn]).toEqual([12000000, 11000000, 1320000]);
});
test("validasi item: kuantitas, diskon, wajib", () => {
  expect(validateItem(item({ kuantitas: 0 })).kuantitas).toBeTruthy();
  expect(validateItem(item({ diskon: 99999999 })).diskon).toBeTruthy();
  expect(validateItem(item({ nama: " " })).nama).toBeTruthy();
  expect(validateItem(item({ hargaSatuan: null })).hargaSatuan).toBeTruthy();
  expect(validateItem(item(), { satuanRequired: true }).satuan).toBeTruthy();
  expect(validateItem(item({ tipe: "JASA" }), { only: "BARANG" }).tipe).toBeTruthy();
  expect(validateItem(item(), {})).toEqual({});
});
test("ganti kode mengosongkan field khusus; kode 10 wajib alasan", () => {
  let f = { ...full({ kodeTransaksi: "10" }), khusus: { referensiFasilitas: "", keteranganAktiva: "", alasanPemilihan: "x" } };
  expect(hasSpecialData(f)).toBe(true);
  f = changeKode(f, "07");
  expect(hasSpecialData(f)).toBe(false);
  expect(validateSubmit(full({ kodeTransaksi: "10" })).alasanPemilihan).toBeTruthy();
});
test("draft longgar, submit ketat; email tidak wajib", () => {
  expect(Object.keys(validateDraft(emptyKeluaranForm("2026-12-06")))).toEqual([]);
  expect(validateDraft(emptyKeluaranForm("")).tanggalFaktur).toBeTruthy();
  const e = validateSubmit(emptyKeluaranForm("2026-12-06"));
  expect(["kodeTransaksi", "tin", "nama", "alamatPembeli", "items"].every((k) => e[k])).toBe(true);
  expect(e.email).toBeUndefined();
});
test("payload menyimpan nilai tetap NORMAL/NIK/INDONESIA dan masa/tahun", () => {
  const p = buildPayload(full());
  expect(p).toMatchObject({ tipeFaktur: "NORMAL", masaPajak: 12, tahunPajak: 2026, simulasi: true });
  expect(p.pembeli).toMatchObject({ jenisIdentitas: "NIK", negara: "INDONESIA" });
});
test("service: simpan konsep tidak menduplikasi, submit memberi nomor simulasi, status mengunci edit/hapus", async () => {
  const s = createKeluaranService();
  const full = (o) => f0({ kodeTransaksi: "01", ...o });
  const a = await s.saveDraft(buildPayload(full()));
  const b = await s.saveDraft({ ...buildPayload(full()), id: a.id, referensi: "R1" });
  expect(b.id).toBe(a.id);
  expect(await s.listDocuments()).toHaveLength(1);
  expect(a.status).toBe(STATUS.DRAFT);
  expect(a.nomorFaktur).toBe("");
  const sub = await s.submitSimulation({ ...buildPayload(full()), id: a.id });
  expect(sub.status).toBe(STATUS.DISETUJUI);
  expect(sub.nomorFaktur).toMatch(/^SIM-202612-000001$/);
  await expect(s.saveDraft({ ...buildPayload(full()), id: a.id })).rejects.toMatchObject({ code: "CLIENT_VALIDATION" });
  const del = await s.deleteDocuments([a.id]);
  expect(del.blocked).toEqual([a.id]);
  expect(await s.listDocuments({ masaPajak: 11 })).toHaveLength(0);
  expect(await s.listDocuments({ masaPajak: 12, tahun: 2026 })).toHaveLength(1);
});
test("service: submit ditolak tanpa aturan terkonfirmasi", async () => {
  const s = createKeluaranService();
  await expect(s.submitSimulation(buildPayload(full()))).rejects.toMatchObject({ details: expect.objectContaining({ calc: expect.any(String) }) });
  expect(await s.listDocuments()).toHaveLength(0);
});
