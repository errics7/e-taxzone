import {
  emptyForm, parseRupiah, formatRupiah, sanitizePercentText, parsePercent, calculatePph, applyFacility,
  applyTaxObject, setDpp, setTarif, isTarifReadOnly, validateDraft, validateSubmit, toPayload, todayIso, formatDateId,
} from "./bpuFormLogic";
import { getTaxYearOptions, FACILITY, FACILITY_OPTIONS } from "../bpuConstants";
import { createMemoryDocumentRepository, configureEbupotService, ebupotService, documentToRow, unavailableMasterProvider } from "./bppuService";
import { taxObjectMasterProvider } from "./data/taxObjectRepository";

// Fixture KHUSUS PENGUJIAN (bukan data master perpajakan sungguhan).
const FIXTURE_OBJ = { id: "fx-1", name: "Objek Uji", jenisPajak: "JP-UJI", kodeObjekPajak: "KD-UJI", sifatPajak: "SP-UJI", kap: "KAP-UJI", tarif: 3 };

describe("angka", () => {
  test("parse/format Rupiah", () => {
    expect(parseRupiah("2.000.000")).toBe(2000000);
    expect(parseRupiah("Rp 2000000")).toBe(2000000);
    expect(parseRupiah("")).toBeNull();
    expect(parseRupiah("0012")).toBe(12);
    expect(formatRupiah(2000000)).toBe("2.000.000");
  });
  test("persen", () => {
    expect(sanitizePercentText("2.5")).toBe("2,5");
    expect(sanitizePercentText("2,,5abc")).toBe("2,5");
    expect(parsePercent("2,5")).toBe(2.5);
    expect(parsePercent(",")).toBeNull();
  });
  test("kalkulasi tanpa galat floating point", () => {
    expect(calculatePph(2000000, 2.5)).toBe(50000);
    expect(calculatePph(1000000, 0.1)).toBe(1000);
    expect(calculatePph(333, 0.3)).toBeCloseTo(0.999, 6);
    expect(calculatePph(null, 2)).toBeNull();
    expect(calculatePph(100, 2, "round")).toBe(2);
    expect(calculatePph(1234, 1, "floor")).toBe(12);
  });
});

describe("ketergantungan field", () => {
  test("Fasilitas Lainnya: tarif diisi pengguna, PPh terhitung", () => {
    let f = applyFacility(emptyForm(), FACILITY.OTHER);
    f = applyTaxObject(f, FIXTURE_OBJ);
    expect(f.jenisPajak).toBe("JP-UJI"); expect(f.tarif).toBeNull(); expect(isTarifReadOnly(f)).toBe(false);
    f = setDpp(f, 2000000); f = setTarif(f, 2.5);
    expect(f.pph).toBe(50000);
    f = setDpp(f, 4000000); expect(f.pph).toBe(100000);
  });
  test("Tanpa Fasilitas: tarif dari master & read-only", () => {
    let f = applyTaxObject(applyFacility(emptyForm(), FACILITY.NONE), FIXTURE_OBJ);
    expect(f.tarif).toBe(3); expect(isTarifReadOnly(f)).toBe(true);
    expect(setTarif(f, 9).tarif).toBe(3);
    expect(setDpp(f, 1000000).pph).toBe(30000);
  });
  test("ganti fasilitas mereset objek pajak dan turunannya", () => {
    let f = setDpp(applyTaxObject(applyFacility(emptyForm(), FACILITY.NONE), FIXTURE_OBJ), 1000);
    f = applyFacility(f, FACILITY.OTHER);
    expect(f.namaObjekPajakId).toBe(""); expect(f.kodeObjekPajak).toBe(""); expect(f.tarif).toBeNull(); expect(f.pph).toBeNull(); expect(f.dpp).toBe(1000);
  });
  test("DTP tetap ada di dropdown tetapi disabled", () => {
    const dtp = FACILITY_OPTIONS.find((o) => o.value === FACILITY.DTP);
    expect(dtp.disabled).toBe(true); expect(dtp.tooltip).toBe("Pilihan ini belum tersedia.");
  });
});

describe("tanggal & tahun", () => {
  test("tahun dinamis", () => { expect(getTaxYearOptions(new Date(2030, 0, 5))).toEqual([2030, 2029, 2028]); });
  test("tanggal lokal (bukan UTC)", () => { expect(todayIso(new Date(2026, 11, 15, 0, 30))).toBe("2026-12-15"); expect(formatDateId("2026-12-05")).toBe("05/12/2026"); });
  test("tanggal masa depan ditolak, hari ini boleh", () => {
    const now = new Date(2026, 11, 15);
    expect(validateDraft({ ...emptyForm(), tanggalDokumen: "2026-12-16" }, now).tanggalDokumen).toBeTruthy();
    expect(validateDraft({ ...emptyForm(), tanggalDokumen: "2026-12-15" }, now).tanggalDokumen).toBeUndefined();
    expect(validateDraft({ ...emptyForm(), tanggalDokumen: "2026-01-01" }, now)).toEqual({});
  });
});

describe("validasi", () => {
  test("Simpan Konsep: form kosong lolos", () => { expect(validateDraft(emptyForm())).toEqual({}); });
  test("Submit: form kosong menghasilkan error semua field wajib input", () => {
    const e = validateSubmit(emptyForm());
    ["masaPajak","nomorIdentitasWp","nama","fasilitas","namaObjekPajakId","dpp","tarif","jenisDokumen","nomorDokumen","tanggalDokumen"].forEach((k) => expect(e[k]).toBeTruthy());
    expect(e.nitkuPenerima).toBeUndefined();
  });
  test("Submit: form lengkap lolos dan payload bersih", () => {
    let f = setTarif(setDpp(applyTaxObject(applyFacility(emptyForm(), FACILITY.OTHER), FIXTURE_OBJ), 2000000), 2.5);
    f = { ...f, masaPajak: 5, tahun: 2026, nomorIdentitasWp: " 123 ", nama: "Uji", jenisDokumen: "Kontrak", nomorDokumen: "K-1", tanggalDokumen: "2026-05-01" };
    expect(validateSubmit(f, new Date(2026, 11, 15))).toEqual({});
    const p = toPayload(f, "Siap Ditandatangani");
    expect(p.pajakPenghasilan.dpp).toBe(2000000); expect(typeof p.pajakPenghasilan.dpp).toBe("number");
    expect(p.pajakPenghasilan.pph).toBe(50000); expect(p.informasiUmum.nomorIdentitasWp).toBe("123");
  });
  test("Tanpa Fasilitas + tarif master belum ada: tarif TIDAK diwajibkan, bukan 0%, PPh kosong", () => {
    let f = applyTaxObject(applyFacility(emptyForm(), FACILITY.NONE), { ...FIXTURE_OBJ, tarif: null });
    f = setDpp(f, 1000000);
    expect(f.tarif).toBeNull(); expect(f.tarifUnavailable).toBe(true); expect(f.pph).toBeNull();
    expect(validateSubmit(f).tarif).toBeUndefined();
    expect(toPayload(f, "Siap Ditandatangani").pajakPenghasilan.tarif).toBeNull();
  });
  test("Fasilitas Lainnya: tarif tetap wajib walau master tidak punya tarif", () => {
    const f = applyTaxObject(applyFacility(emptyForm(), FACILITY.OTHER), { ...FIXTURE_OBJ, tarif: null });
    expect(f.tarifUnavailable).toBe(false); expect(validateSubmit(f).tarif).toMatch(/wajib/);
  });
  test("ganti objek/fasilitas mereset penanda tarif belum tersedia", () => {
    let f = applyTaxObject(applyFacility(emptyForm(), FACILITY.NONE), { ...FIXTURE_OBJ, tarif: null });
    expect(f.tarifUnavailable).toBe(true);
    expect(applyTaxObject(f, FIXTURE_OBJ).tarifUnavailable).toBe(false);
    expect(applyFacility(f, FACILITY.OTHER).tarifUnavailable).toBe(false);
  });
});

describe("service", () => {
  test("master default = mock simulasi (ditandai simulation), bukan master resmi", async () => {
    const r = await ebupotService.getTaxObjects("NONE");
    expect(r.available).toBe(true); expect(r.simulation).toBe(true); expect(r.items.length).toBeGreaterThan(0);
  });
  test("provider tidak tersedia tetap dapat disuntikkan (simulasi backend mati)", async () => {
    configureEbupotService({ masterProvider: unavailableMasterProvider });
    expect(await ebupotService.getTaxObjects("NONE")).toEqual({ available: false, items: [] });
    configureEbupotService({ masterProvider: taxObjectMasterProvider });
  });
  test("Save Draft & Submit masuk Belum Terbit dengan status benar; edit memperbarui dokumen yang sama", async () => {
    configureEbupotService({ documentRepository: createMemoryDocumentRepository() });
    const a = await ebupotService.saveDraft({ ...emptyForm(), nama: "A" });
    const b = await ebupotService.submit({ ...emptyForm(), nama: "B" });
    let list = await ebupotService.listDocuments("belum-terbit");
    expect(list.map((d) => d.status).sort()).toEqual(["Draft", "Siap Ditandatangani"]);
    expect(await ebupotService.listDocuments("diterbitkan")).toEqual([]);
    await ebupotService.submit({ ...emptyForm(), nama: "A2" }, a.id);
    list = await ebupotService.listDocuments("belum-terbit");
    expect(list).toHaveLength(2); expect((await ebupotService.getDocument(a.id)).status).toBe("Siap Ditandatangani");
    expect(documentToRow(b).nomor).toBe("-");
    await ebupotService.removeDocuments([a.id]);
    expect(await ebupotService.listDocuments("belum-terbit")).toHaveLength(1);
  });
});

describe("Masa Pajak gabungan Bulan+Tahun", () => {
  const { getMasaPajakOptions } = require("../bpuConstants");
  test("dua tahun, terbaru di atas, mengikuti tahun berjalan", () => {
    const o = getMasaPajakOptions(new Date("2026-12-21"));
    expect(o).toHaveLength(24);
    expect(o[0].label).toBe("Desember 2026");
    expect(o[1].label).toBe("November 2026");
    expect(o[23].label).toBe("Januari 2025");
    const n = getMasaPajakOptions(new Date("2027-03-01"));
    expect(n[0].label).toBe("Desember 2027");
    expect(n[23].label).toBe("Januari 2026");
    expect(o[0]).toMatchObject({ bulan: 12, tahun: 2026 });
  });
});

test("status BPPU selalu NORMAL pada form dan payload; PPh otomatis DPP x tarif", () => {
  const { emptyForm, toPayload, calculatePph } = require("./bpuFormLogic");
  expect(emptyForm().status).toBe("NORMAL");
  expect(toPayload(emptyForm(), "Draft").informasiUmum.statusBupot).toBe("NORMAL");
  expect(calculatePph(10000000, 2)).toBe(200000);
});
