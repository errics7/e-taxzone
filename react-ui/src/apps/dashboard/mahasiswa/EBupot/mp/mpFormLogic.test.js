import { FACILITY } from "../bpuConstants";
import {
  emptyMpForm, applyFacility, applyObject, setBruto, setTarif, setPph, getEditableFields, validateDraft, validateSubmit, toPayload,
} from "./mpFormLogic";
import { MP_TAX_OBJECT_MASTER } from "./data/mpTaxObjectMaster";
import { getMpTaxObjectsByFacility, getMpTaxObjectById, getMpTaxObjectByCode, mpMasterProvider } from "./data/mpTaxObjectRepository";
import { configureMpCalculation, calculateMp } from "./mpCalculationService";
import { createMemoryDocumentRepository, unavailableLifecycleGateway } from "../serviceAdapters";
import { configureMpService, mpService } from "./mpService";
import { STATUS } from "../bpuConstants";
import { ERROR_CODES } from "../ebupotErrors";

const full = (over = {}) => ({
  ...emptyMpForm(), masaPajak: 5, pegawaiAsing: "TIDAK", nomorIdentitasWp: "1234", nama: "Budi", alamat: "Jl. A", jabatan: "Staf", ...over,
});
const withObj = (f, id = "mp-pegawai-tetap") => applyObject(f, getMpTaxObjectById(id));

describe("master 3 objek pajak MP", () => {
  test("tepat 3 objek, tanpa duplikat, nilai sesuai tabel referensi", () => {
    expect(MP_TAX_OBJECT_MASTER).toHaveLength(3);
    expect(new Set(MP_TAX_OBJECT_MASTER.map((o) => o.name)).size).toBe(3);
    expect(MP_TAX_OBJECT_MASTER.map((o) => o.kodeObjekPajak)).toEqual(["21-100-01", "21-100-02", "21-100-32"]);
    MP_TAX_OBJECT_MASTER.forEach((o) => { expect(o.jenisPajak).toBe("Pasal 21"); expect(o.kap).toBe("411121-100"); expect(o).not.toHaveProperty("tarif"); });
  });
  test("tersedia untuk ketiga fasilitas, kosong tanpa fasilitas, hasil berupa salinan", () => {
    [FACILITY.OTHER, FACILITY.DTP, FACILITY.NONE].forEach((f) => expect(getMpTaxObjectsByFacility(f)).toHaveLength(3));
    expect(getMpTaxObjectsByFacility("")).toEqual([]);
    getMpTaxObjectById("mp-pensiunan").name = "X";
    expect(getMpTaxObjectById("mp-pensiunan").name).not.toBe("X");
    expect(getMpTaxObjectByCode("21-100-32").id).toBe("mp-daerah-tertentu");
    expect(getMpTaxObjectById("tidak-ada")).toBeNull();
  });
  test("PTKP & NITKU default tidak tersedia (tidak diinvensi)", async () => {
    expect((await mpMasterProvider.getPtkpOptions()).available).toBe(false);
    expect((await mpMasterProvider.getNitkuOptions()).available).toBe(false);
  });
});

describe("aturan isian per fasilitas", () => {
  test("sebelum fasilitas dipilih semua terkunci", () => {
    expect(getEditableFields(emptyMpForm())).toEqual({ objek: false, bruto: false, tarif: false, pph: false });
    expect(setBruto(emptyMpForm(), 5000).bruto).toBeNull();
  });
  test("Fasilitas Lainnya: bruto, tarif, PPh manual", () => {
    let f = applyFacility(emptyMpForm(), FACILITY.OTHER);
    expect(getEditableFields(f)).toEqual({ objek: true, bruto: true, tarif: true, pph: true });
    expect(f.tarif).toBeNull(); expect(f.pph).toBeNull();
    f = setPph(setTarif(setBruto(f, 5000000), 2.5), 125000);
    expect([f.bruto, f.tarif, f.pph]).toEqual([5000000, 2.5, 125000]);
  });
  test.each([FACILITY.DTP, FACILITY.NONE])("%s: hanya bruto; tarif & PPh read-only placeholder 0", (fac) => {
    let f = applyFacility(emptyMpForm(), fac);
    expect(getEditableFields(f)).toEqual({ objek: true, bruto: true, tarif: false, pph: false });
    expect([f.tarif, f.pph]).toEqual([0, 0]);
    f = setBruto(f, 9000000);
    expect(f.bruto).toBe(9000000);
    expect(setTarif(f, 5).tarif).toBe(0);
    expect(setPph(f, 99).pph).toBe(0);
    expect(f.pph).toBe(0); // tidak ada rumus: bruto tidak mengubah PPh
  });
});

describe("ketergantungan & tanpa nilai basi", () => {
  test("pilih objek mengisi jenis pajak, kode, KAP", () => {
    const f = withObj(applyFacility(emptyMpForm(), FACILITY.NONE));
    expect([f.jenisPajak, f.kodeObjekPajak, f.kap]).toEqual(["Pasal 21", "21-100-01", "411121-100"]);
  });
  test("ganti objek menimpa semua turunan", () => {
    let f = withObj(applyFacility(emptyMpForm(), FACILITY.NONE));
    f = withObj(f, "mp-daerah-tertentu");
    expect(f.kodeObjekPajak).toBe("21-100-32");
    expect(f.namaObjekPajak).toMatch(/Daerah Tertentu/);
  });
  test("ganti fasilitas mereset objek & turunan, tarif/PPh kembali awal; bruto tetap", () => {
    let f = setBruto(withObj(applyFacility(emptyMpForm(), FACILITY.OTHER)), 1000);
    f = setPph(setTarif(f, 3), 30);
    const g = applyFacility(f, FACILITY.DTP);
    expect([g.namaObjekPajakId, g.namaObjekPajak, g.jenisPajak, g.kodeObjekPajak, g.kap]).toEqual(["", "", "", "", ""]);
    expect([g.tarif, g.pph, g.bruto]).toEqual([0, 0, 1000]);
    const h = applyFacility(g, FACILITY.OTHER);
    expect([h.tarif, h.pph]).toEqual([null, null]);
  });
  test("objek tidak dikenal mengosongkan turunan", () => {
    const f = applyObject(withObj(applyFacility(emptyMpForm(), FACILITY.NONE)), null);
    expect(f.kap).toBe(""); expect(f.namaObjekPajakId).toBe("");
  });
});

describe("validasi", () => {
  const ok = () => setBruto(withObj(applyFacility(full(), FACILITY.NONE)), 5000000);
  test("Draft boleh kosong; tarif di luar 0..100 ditolak", () => {
    expect(validateDraft(emptyMpForm())).toEqual({});
    expect(validateDraft({ ...emptyMpForm(), tarif: 101 }).tarif).toBeTruthy();
  });
  test("Submit kosong menandai semua field wajib dengan pesan", () => {
    const e = validateSubmit(emptyMpForm());
    ["masaPajak", "pegawaiAsing", "nomorIdentitasWp", "nama", "alamat", "jabatan", "fasilitas", "namaObjekPajakId", "bruto", "tarif", "pph"].forEach((k) => expect(e[k]).toBeTruthy());
    expect(e.statusPtkp).toBeUndefined();
  });
  test("Submit lengkap (DTP/Tanpa Fasilitas) lolos tanpa PTKP bila master tidak tersedia", () => {
    expect(validateSubmit(ok())).toEqual({});
  });
  test("bruto wajib; bruto 0 sah", () => {
    expect(validateSubmit(setBruto(ok(), null)).bruto).toMatch(/Penghasilan Bruto/);
    expect(validateSubmit(setBruto(ok(), 0))).toEqual({});
  });
  test("PTKP wajib hanya bila master tersedia", () => {
    expect(validateSubmit(ok(), { ptkpRequired: true }).statusPtkp).toBeTruthy();
    expect(validateSubmit({ ...ok(), statusPtkp: "X" }, { ptkpRequired: true })).toEqual({});
  });
  test("Fasilitas Lainnya: tarif & PPh wajib manual", () => {
    const f = setBruto(withObj(applyFacility(full(), FACILITY.OTHER)), 1000);
    const e = validateSubmit(f);
    expect(e.tarif).toBeTruthy(); expect(e.pph).toBeTruthy();
    expect(validateSubmit(setPph(setTarif(f, 1), 10))).toEqual({});
  });
});

describe("kalkulasi & payload", () => {
  test("payload menandai kalkulasi belum terverifikasi, angka bersih", () => {
    const f = setBruto(withObj(applyFacility(full(), FACILITY.DTP)), 5000000);
    const p = toPayload(f, STATUS.READY);
    expect(p.fasilitasPerpajakan.bruto).toBe(5000000);
    expect(p.calculation).toEqual({ source: "FRONTEND_PLACEHOLDER", verified: false });
    expect(toPayload(setBruto(withObj(applyFacility(full(), FACILITY.OTHER)), 1), STATUS.DRAFT).calculation.source).toBe("MANUAL_INPUT");
  });
  test("kalkulasi dapat diganti tanpa mengubah komponen", () => {
    configureMpCalculation(() => ({ tarif: 1, pph: 2, verified: true, source: "BACKEND" }));
    expect(calculateMp({}).pph).toBe(2);
    configureMpCalculation(null);
    expect(calculateMp({ facility: FACILITY.NONE }).pph).toBe(0);
  });
});

describe("mpService", () => {
  const sig = { providerId: "x", signerId: "u", signerPassword: "p" };
  beforeEach(() => configureMpService({ documentRepository: createMemoryDocumentRepository(), lifecycleGateway: unavailableLifecycleGateway }));
  const filled = () => setBruto(withObj(applyFacility(full(), FACILITY.NONE)), 1000);
  test("draft & submit masuk Belum Terbit", async () => {
    const d = await mpService.saveDraft(emptyMpForm());
    const s = await mpService.submit(filled());
    const list = await mpService.listDocuments("belum-terbit");
    expect(list.map((x) => x.status).sort()).toEqual([STATUS.DRAFT, STATUS.READY]);
    expect(d.id).not.toBe(s.id);
    expect(await mpService.listDocuments("diterbitkan")).toEqual([]);
  });
  test("issue/cancel/download gagal bila gateway belum terhubung; status tidak berubah", async () => {
    const s = await mpService.submit(filled());
    await expect(mpService.issue([s.id], sig)).rejects.toMatchObject({ code: "BACKEND_NOT_CONFIGURED" });
    await expect(mpService.cancel([s.id], sig)).rejects.toBeTruthy();
    expect((await mpService.getDocument(s.id)).status).toBe(STATUS.READY);
  });
  test("amend: tolak bila form belum lengkap / dokumen bukan Normal / tanpa tanda tangan", async () => {
    const s = await mpService.submit(filled());
    await expect(mpService.amend(s.id, emptyMpForm(), sig)).rejects.toMatchObject({ code: ERROR_CODES.VALIDATION });
    await expect(mpService.amend(s.id, filled(), sig)).rejects.toMatchObject({ message: expect.stringMatching(/Normal/) });
    await expect(mpService.amend(s.id, filled(), null)).rejects.toMatchObject({ code: ERROR_CODES.VALIDATION });
  });
  test("amend 1x: dokumen yang sudah diganti ditolak; sukses memanggil gateway", async () => {
    const repo = createMemoryDocumentRepository();
    const calls = [];
    configureMpService({ documentRepository: repo, lifecycleGateway: { ...unavailableLifecycleGateway, amend: async (a) => { calls.push(a); } } });
    const n = await repo.save({ status: STATUS.NORMAL, form: filled() });
    await expect(mpService.amend(n.id, filled(), sig)).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(1);
    const r = await repo.save({ status: STATUS.NORMAL, replacedById: "z", form: filled() });
    await expect(mpService.amend(r.id, filled(), sig)).rejects.toMatchObject({ message: expect.stringMatching(/1 kali/) });
  });
});
