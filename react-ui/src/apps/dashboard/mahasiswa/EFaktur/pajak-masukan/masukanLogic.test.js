import { createMasukanService } from "./masukanService";
import { emptyMasukanForm, buildPayload, validateDraft, validateSave, newItem, validateItem, summarizeMasukan, docToForm } from "./masukanLogic";
import { calcLine, calcTotals } from "./masukanCalculation";
import { normalizeNomor, formatNomor, isNomorComplete, caretAfterDigits } from "./nomorFaktur";
import { DOC_STATUS, KREDIT } from "./masukanConstants";

const NO1 = "0100250000000001"; const NO2 = "0100250000000002"; const NO3 = "0100250000000003";
const item = (o = {}) => ({ ...newItem(), nama: "Barang", hargaSatuan: 1000000, kuantitas: 1, diskon: 0, ...o });
const form = (o = {}) => ({ ...emptyMasukanForm("2026-12-06"), nomorFaktur: formatNomor(NO1), kodeTransaksi: "01", penjual: { tin: "1234567890123456", nama: "PT Penjual", alamat: "Jl. A", kodePos: "", email: "" }, items: [item()], ...o });
const pay = (f) => buildPayload(f);

describe("Nomor Faktur", () => {
  test("hanya angka, format XX.XX.XX.XXX-XXXXXXX, maks 16 digit", () => {
    expect(formatNomor("0100250000000000")).toBe("01.00.25.000-0000000");
    expect(formatNomor("01a0b0c25")).toBe("01.00.25");
    expect(formatNomor("abc")).toBe("");
    expect(formatNomor("01002500000000001234")).toBe("01.00.25.000-0000000");
    expect(normalizeNomor("01.00.25.000-0000000")).toBe("0100250000000000");
  });
  test("paste dalam berbagai bentuk menghasilkan format yang sama (idempoten)", () => {
    const want = "01.00.25.000-0000000";
    for (const raw of ["0100250000000000", "01.00.25.000-0000000", " 01 00 25 000 0000000 ", "01-00-25-000-0000000"]) expect(formatNomor(raw)).toBe(want);
    expect(formatNomor(formatNomor("0100250"))).toBe(formatNomor("0100250"));
  });
  test("progresif tanpa pemisah menggantung; validasi panjang", () => {
    expect(formatNomor("0100")).toBe("01.00");
    expect(formatNomor("01002500")).toBe("01.00.25.00");
    expect(formatNomor("010025000")).toBe("01.00.25.000");
    expect(formatNomor("0100250000")).toBe("01.00.25.000-0");
    expect(isNomorComplete("01.00.25.000-000000")).toBe(false);
    expect(isNomorComplete("0100250000000000")).toBe(true);
  });
  test("posisi kursor mengikuti jumlah digit", () => {
    expect(caretAfterDigits("01.00.25", 3)).toBe(4);
    expect(caretAfterDigits("01.00", 0)).toBe(0);
    expect(caretAfterDigits("01.00", 4)).toBe(5);
  });
});

describe("Perhitungan", () => {
  test("DPP default = Total Harga; DPP Lainnya = DPP; PPN = 12% DPP Lainnya; PPnBM manual", () => {
    const l = calcLine(item({ hargaSatuan: 100000, kuantitas: 2, diskon: 50000, ppnbm: 7000 }));
    expect(l).toMatchObject({ totalHarga: 150000, dpp: 150000, dppLain: 150000, tarifPpn: 12, ppn: 18000, ppnbm: 7000 });
  });
  test("DPP manual tidak ditimpa perubahan harga; DPP Lainnya otomatis mengikuti DPP manual", () => {
    const l = calcLine(item({ hargaSatuan: 999999, dppManual: true, dpp: 100000 }));
    expect(l.dpp).toBe(100000); expect(l.dppLain).toBe(100000); expect(l.ppn).toBe(12000);
  });
  test("DPP Lainnya manual tidak ditimpa perubahan DPP; PPN dari DPP Lainnya (contoh referensi: 10.000 -> 1.200)", () => {
    const a = calcLine(item({ dppManual: true, dpp: 100000, dppLainManual: true, dppLain: 10000 }));
    expect(a).toMatchObject({ dpp: 100000, dppLain: 10000, ppn: 1200 });
    const b = calcLine(item({ dppManual: true, dpp: 500000, dppLainManual: true, dppLain: 10000 }));
    expect(b).toMatchObject({ dppLain: 10000, ppn: 1200 });
    // checkbox dimatikan -> kembali mengikuti DPP, nilai manual tetap tersimpan pada data
    const c = calcLine({ ...item({ dppManual: true, dpp: 500000, dppLainManual: true, dppLain: 10000 }), dppLainManual: false });
    expect(c).toMatchObject({ dppLain: 500000, ppn: 60000 });
  });
  test("pembulatan bilangan bulat tanpa galat floating point", () => {
    expect(calcLine(item({ hargaSatuan: 1, kuantitas: 1 })).ppn).toBe(0); // 0,12 -> 0
    expect(calcLine(item({ hargaSatuan: 5, kuantitas: 1 })).ppn).toBe(1); // 0,6 -> 1
    expect(calcLine(item({ hargaSatuan: 123456789, kuantitas: 1 })).ppn).toBe(14814815); // 14.814.814,68
    expect(calcLine(item({ hargaSatuan: 29.99 * 100, kuantitas: 3 })).totalHarga).toBe(8997);
  });
  test("total & Total Faktur = DPP + PPN + PPnBM", () => {
    const t = calcTotals([item({ ppnbm: 1000 }), item({ hargaSatuan: 500000, dppLainManual: true, dppLain: 100000 })]);
    expect(t).toMatchObject({ totalHarga: 1500000, totalDpp: 1500000, totalPpn: 120000 + 12000, totalPpnbm: 1000, totalKeseluruhan: 1500000 + 132000 + 1000 });
    expect(calcTotals([])).toMatchObject({ totalDpp: 0, totalPpn: 0, totalKeseluruhan: 0 });
  });
  test("validasi item: DPP/DPP Lainnya manual wajib terisi; diskon tidak melebihi nilai", () => {
    expect(validateItem(item({ dppManual: true, dpp: null })).dpp).toBeTruthy();
    expect(validateItem(item({ dppLainManual: true, dppLain: null })).dppLain).toBeTruthy();
    expect(validateItem(item({ diskon: 2000000 })).diskon).toBeTruthy();
    expect(Object.keys(validateItem(item()))).toEqual([]);
  });
});

describe("Form & validasi", () => {
  test("payload: NORMAL/NIK/INDONESIA, nomor terformat, tanpa referensi, total konsisten", () => {
    const p = pay(form());
    expect(p).toMatchObject({ tipeFaktur: "NORMAL", masaPajak: 12, tahunPajak: 2026, nomorFaktur: "01.00.25.000-0000001" });
    expect(p.penjual).toMatchObject({ jenisIdentitas: "NIK", negara: "INDONESIA" });
    expect(p).not.toHaveProperty("referensi");
    expect(p.totals).toMatchObject({ totalDpp: 1000000, totalPpn: 120000, totalPpnbm: 0, totalKeseluruhan: 1120000 });
  });
  test("draft longgar; simpan faktur wajib nomor 16 digit, penjual, alamat, item", () => {
    expect(Object.keys(validateDraft(emptyMasukanForm("2026-12-06")))).toEqual([]);
    const e = validateSave(emptyMasukanForm("2026-12-06"));
    expect(e).toEqual(expect.objectContaining({ nomorFaktur: expect.any(String), kodeTransaksi: expect.any(String), tin: expect.any(String), nama: expect.any(String), alamat: expect.any(String), items: expect.any(String) }));
    expect(validateSave(form({ nomorFaktur: "01.00.25" })).nomorFaktur).toMatch(/16 digit/);
    expect(Object.keys(validateSave(form()))).toEqual([]);
  });
});

describe("Service", () => {
  test("draft: bisa tanpa nomor, DRAFT & NOT_DECIDED, tak duplikat saat simpan ulang/klik ganda", async () => {
    const s = createMasukanService();
    const f = form({ nomorFaktur: "" });
    const [a, b] = await Promise.all([s.saveDraft(pay(f)), s.saveDraft(pay(f))]);
    expect(a.doc.id).toBe(b.doc.id);
    expect(await s.listDocuments()).toHaveLength(1);
    expect(a.doc).toMatchObject({ status: DOC_STATUS.DRAFT, statusKredit: KREDIT.NOT_DECIDED, nomorFaktur: "" });
    const again = await s.saveDraft({ ...pay(form({ nomorFaktur: "0100250000" })), id: a.doc.id });
    expect(again.doc.nomorFaktur).toBe("01.00.25.000-0");
    expect(await s.listDocuments()).toHaveLength(1);
  });
  test("nomor faktur unik (tanpa memedulikan format), boleh disimpan ulang pada faktur yang sama", async () => {
    const s = createMasukanService();
    const a = (await s.saveFaktur(pay(form()))).doc;
    await expect(s.saveFaktur(pay(form({ clientRequestId: "lain", nomorFaktur: NO1 })))).rejects.toMatchObject({ details: { nomorFaktur: expect.stringMatching(/sudah digunakan/) } });
    expect(await s.listDocuments()).toHaveLength(1);
    const same = await s.saveFaktur({ ...pay(form({ referensiTidakAda: 1 })), id: a.id });
    expect(same.doc.nomorFaktur).toBe("01.00.25.000-0000001");
    const b = (await s.saveFaktur(pay(form({ clientRequestId: "b", nomorFaktur: NO2 })))).doc;
    expect(b.nomorFaktur).toBe("01.00.25.000-0000002");
    await expect(s.saveFaktur({ ...pay(form({ nomorFaktur: NO1 })), id: b.id })).rejects.toBeTruthy();
  });
  test("simpan faktur: SAVED + NOT_DECIDED; data tersimpan = data ditampilkan kembali", async () => {
    const s = createMasukanService();
    const f = form({ items: [item({ dppManual: true, dpp: 100000, dppLainManual: true, dppLain: 10000, ppnbm: 500 })] });
    const { doc } = await s.saveFaktur(pay(f));
    expect(doc).toMatchObject({ status: DOC_STATUS.SAVED, statusKredit: KREDIT.NOT_DECIDED });
    expect(doc.totals).toMatchObject({ totalDpp: 100000, totalPpn: 1200, totalPpnbm: 500, totalKeseluruhan: 101700 });
    const back = docToForm(await s.getDocument(doc.id));
    expect(back.items[0]).toMatchObject({ dppManual: true, dpp: 100000, dppLainManual: true, dppLain: 10000, ppnbm: 500 });
    expect(back.nomorFaktur).toBe("01.00.25.000-0000001");
    await expect(s.saveFaktur(pay(emptyMasukanForm("2026-12-06")))).rejects.toMatchObject({ details: expect.any(Object) });
    await expect(s.saveDraft({ ...pay(f), id: doc.id })).rejects.toBeTruthy();
  });
  test("kredit: satu & banyak, hasil per faktur, draft ditolak, status dokumen tak tertukar", async () => {
    const s = createMasukanService();
    const a = (await s.saveFaktur(pay(form()))).doc;
    const b = (await s.saveFaktur(pay(form({ clientRequestId: "b", nomorFaktur: NO2 })))).doc;
    const d = (await s.saveDraft(pay(form({ clientRequestId: "d", nomorFaktur: NO3 })))).doc;
    const r = await s.setKredit([a.id, b.id, d.id, "tidak-ada"], KREDIT.CREDITED);
    expect(r.map((x) => x.ok)).toEqual([true, true, false, false]);
    expect(r[2].message).toMatch(/Draft/);
    expect(await s.getDocument(a.id)).toMatchObject({ status: DOC_STATUS.SAVED, statusKredit: KREDIT.CREDITED });
    const n = await s.setKredit([a.id, b.id], KREDIT.NOT_CREDITED);
    expect(n.every((x) => x.ok)).toBe(true);
    expect((await s.setKredit([a.id], KREDIT.NOT_CREDITED))[0].unchanged).toBe(true);
    await expect(s.setKredit([a.id], "LAINNYA")).rejects.toBeTruthy();
  });
  test("edit data material (termasuk nomor faktur & nominal) mereset kredit; alamat tidak", async () => {
    const s = createMasukanService();
    const a = (await s.saveFaktur(pay(form()))).doc;
    await s.setKredit([a.id], KREDIT.CREDITED);
    const nonMat = await s.saveFaktur({ ...pay(form({ penjual: { ...form().penjual, alamat: "Jl. B" } })), id: a.id });
    expect(nonMat.kreditReset).toBe(false); expect(nonMat.doc.statusKredit).toBe(KREDIT.CREDITED);
    const mat = await s.saveFaktur({ ...pay(form({ items: [item({ ppnbm: 5000 })] })), id: a.id });
    expect(mat).toMatchObject({ kreditReset: true, previousKredit: KREDIT.CREDITED });
    expect(mat.doc.statusKredit).toBe(KREDIT.NOT_DECIDED);
    await s.setKredit([a.id], KREDIT.NOT_CREDITED);
    const nm = await s.saveFaktur({ ...pay(form({ nomorFaktur: NO2, items: [item({ ppnbm: 5000 })] })), id: a.id });
    expect(nm.kreditReset).toBe(true);
    await s.setKredit([a.id], KREDIT.CREDITED);
    const dppChg = await s.saveFaktur({ ...pay(form({ nomorFaktur: NO2, items: [item({ ppnbm: 5000, dppLainManual: true, dppLain: 1 })] })), id: a.id });
    expect(dppChg.kreditReset).toBe(true);
  });
  test("hapus & ringkasan", async () => {
    const s = createMasukanService();
    const a = (await s.saveFaktur(pay(form()))).doc;
    const b = (await s.saveFaktur(pay(form({ clientRequestId: "b", nomorFaktur: NO2 })))).doc;
    await s.setKredit([a.id], KREDIT.CREDITED);
    const sum = summarizeMasukan(await s.listDocuments());
    expect(sum.values).toMatchObject({ ppn: 240000, ppnDikreditkan: 120000 });
    expect(await s.deleteDocuments([b.id, "x"])).toEqual({ deleted: [b.id], notFound: ["x"] });
  });
});
