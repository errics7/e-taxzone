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
  ...emptyMpForm(), masaPajak: 5, tahun: 2026, pegawaiAsing: "TIDAK", nomorIdentitasWp: "1234", nama: "Budi", alamat: "Jl. A", jabatan: "Staf", ...over,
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
  test("Status PTKP: tepat 8 pilihan, urutan dari client, tanpa tambahan; NITKU belum tersedia", async () => {
    const r = await mpMasterProvider.getPtkpOptions();
    expect(r.available).toBe(true);
    expect(r.items.map((o) => o.value)).toEqual(["TK/0", "TK/1", "TK/2", "TK/3", "K/0", "K/1", "K/2", "K/3"]);
    expect(r.items.every((o) => o.value === o.label)).toBe(true);
    r.items[0].label = "X"; // salinan: master tidak termutasi
    expect((await mpMasterProvider.getPtkpOptions()).items[0].label).toBe("TK/0");
    expect((await mpMasterProvider.getNitkuOptions()).available).toBe(false);
  });
});

describe("aturan isian per fasilitas", () => {
  test("sebelum fasilitas dipilih semua terkunci", () => {
    expect(getEditableFields(emptyMpForm())).toEqual({ objek: false, bruto: false, tarif: false, pph: false });
    expect(setBruto(emptyMpForm(), 5000).bruto).toBeNull();
  });
  test("Fasilitas Lainnya: bruto & tarif diisi, PPh otomatis (bruto x tarif) dan read-only", () => {
    let f = applyFacility(emptyMpForm(), FACILITY.OTHER);
    expect(getEditableFields(f)).toEqual({ objek: true, bruto: true, tarif: true, pph: false });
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
    expect(f.pph).toBe(0); // tarif placeholder 0 -> PPh 0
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
    f = setTarif(f, 3);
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
    ["masaPajak", "pegawaiAsing", "nomorIdentitasWp", "nama", "alamat", "jabatan", "fasilitas", "namaObjekPajakId", "bruto", "tarif"].forEach((k) => expect(e[k]).toBeTruthy());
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
  test("Fasilitas Lainnya: tarif wajib; PPh otomatis tidak divalidasi manual", () => {
    const f = setBruto(withObj(applyFacility(full(), FACILITY.OTHER)), 1000);
    const e = validateSubmit(f);
    expect(e.tarif).toBeTruthy(); expect(e.pph).toBeUndefined();
    expect(validateSubmit(setTarif(f, 1))).toEqual({});
  });
});

describe("kalkulasi & payload", () => {
  test("payload menandai kalkulasi belum terverifikasi, angka bersih", () => {
    const f = setBruto(withObj(applyFacility(full(), FACILITY.DTP)), 5000000);
    const p = toPayload(f, STATUS.READY);
    expect(p.fasilitasPerpajakan.bruto).toBe(5000000);
    expect(p.calculation).toEqual({ source: "FRONTEND_PLACEHOLDER", verified: false });
    expect(toPayload(setBruto(withObj(applyFacility(full(), FACILITY.OTHER)), 1), STATUS.DRAFT).calculation.source).toBe("FRONTEND_FORMULA");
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
  const filled = () => setBruto(withObj(applyFacility(full({ statusPtkp: "TK/0" }), FACILITY.NONE)), 1000);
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
  test("validasi Submit menandai Status PTKP kosong bila master tersedia", () => {
    expect(validateSubmit({ ...filled(), statusPtkp: "" }, { ptkpRequired: true }).statusPtkp).toMatch(/PTKP/);
    expect(validateSubmit(filled(), { ptkpRequired: true })).toEqual({});
  });
  test("submitAmendment: dokumen yang sama kembali ke Siap Ditandatangani, data tersimpan, tanpa gateway dan tanpa duplikat", async () => {
    const repo = createMemoryDocumentRepository();
    const calls = [];
    configureMpService({ documentRepository: repo, lifecycleGateway: { ...unavailableLifecycleGateway, amend: async () => calls.push("amend"), issue: async () => calls.push("issue") } });
    const n = await repo.save({ status: STATUS.NORMAL, ttd: "Sudah Ditandatangani", nomorPemotongan: "N-1", form: filled() });
    const edited = setBruto(filled(), 7777);
    const r = await mpService.submitAmendment(n.id, edited);
    expect(r.id).toBe(n.id);
    expect(r.status).toBe(STATUS.READY);
    expect(r.ttd).toBe("Belum Ditandatangani");
    expect(r.nomorPemotongan).toBe("N-1");
    expect(r.form.bruto).toBe(7777);
    expect(r.amendSnapshot).toEqual({ status: STATUS.NORMAL, ttd: "Sudah Ditandatangani", nomorPemotongan: "N-1" });
    expect(calls).toEqual([]);
    expect(await repo.list()).toHaveLength(1);
    expect((await mpService.listDocuments("belum-terbit")).map((d) => d.id)).toEqual([n.id]);
    expect(await mpService.listDocuments("diterbitkan")).toEqual([]);
    expect((await mpService.getDocument(n.id)).form.bruto).toBe(7777); // tidak hilang
  });
  test("submitAmendment ditolak: form tidak lengkap, bukan Normal, tanpa id", async () => {
    const repo = createMemoryDocumentRepository();
    configureMpService({ documentRepository: repo });
    const n = await repo.save({ status: STATUS.NORMAL, form: filled() });
    const s = await repo.save({ status: STATUS.READY, form: filled() });
    await expect(mpService.submitAmendment(n.id, emptyMpForm())).rejects.toMatchObject({ code: ERROR_CODES.VALIDATION });
    await expect(mpService.submitAmendment(s.id, filled())).rejects.toMatchObject({ message: expect.stringMatching(/Normal/) });
    await expect(mpService.submitAmendment(null, filled())).rejects.toMatchObject({ code: ERROR_CODES.VALIDATION });
    expect((await repo.get(n.id)).status).toBe(STATUS.NORMAL); // tidak berubah
  });
  test("edit ulang (saveDraft/submit dengan id) mempertahankan nomor dan snapshot Amend", async () => {
    const repo = createMemoryDocumentRepository();
    configureMpService({ documentRepository: repo });
    const n = await repo.save({ status: STATUS.NORMAL, ttd: "Sudah Ditandatangani", nomorPemotongan: "N-9", form: filled() });
    await mpService.submitAmendment(n.id, filled());
    const again = await mpService.submit(setBruto(filled(), 5), n.id);
    expect(again.nomorPemotongan).toBe("N-9");
    expect(again.amendSnapshot.nomorPemotongan).toBe("N-9");
    expect((await mpService.saveDraft(filled(), n.id)).nomorPemotongan).toBe("N-9");
    const fresh = await mpService.saveDraft(filled());
    expect(fresh.nomorPemotongan).toBeNull();
  });
  test("submitAmendment: Informasi Umum diambil dari dokumen asli (tidak bisa diubah), Fasilitas bisa", async () => {
    const repo = createMemoryDocumentRepository();
    configureMpService({ documentRepository: repo, lifecycleGateway: unavailableLifecycleGateway });
    const n = await repo.save({ status: STATUS.NORMAL, nomorPemotongan: "M-1", form: filled() });
    const r = await mpService.submitAmendment(n.id, { ...filled(), nama: "DIUBAH", statusPtkp: "K/3", jabatan: "X", bruto: 777000 });
    expect(r.form.nama).toBe(filled().nama);
    expect(r.form.statusPtkp).toBe("TK/0");
    expect(r.form.jabatan).toBe(filled().jabatan);
    expect(r.form.bruto).toBe(777000);
  });

  test("amend lama (gateway) tetap ada dan dilindungi aturan: dokumen Pengganti ditolak", async () => {
    const repo = createMemoryDocumentRepository();
    const calls = [];
    configureMpService({ documentRepository: repo, lifecycleGateway: { ...unavailableLifecycleGateway, amend: async (a) => { calls.push(a); } } });
    const n = await repo.save({ status: STATUS.NORMAL, form: filled() });
    await expect(mpService.amend(n.id, filled(), sig)).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(1);
    const r = await repo.save({ status: STATUS.REPLACEMENT, replacedById: "z", form: filled() });
    await expect(mpService.amend(r.id, filled(), sig)).resolves.toEqual({ ok: true });
    const c = await repo.save({ status: STATUS.CANCELLED, form: filled() });
    await expect(mpService.amend(c.id, filled(), sig)).rejects.toMatchObject({ message: expect.stringMatching(/Normal atau Pengganti/) });
  });
});

test("status selalu NORMAL pada form dan payload MP", () => {
  expect(emptyMpForm().status).toBe("NORMAL");
  expect(toPayload(emptyMpForm(), STATUS.DRAFT).informasiUmum.statusBupot).toBe("NORMAL");
});
