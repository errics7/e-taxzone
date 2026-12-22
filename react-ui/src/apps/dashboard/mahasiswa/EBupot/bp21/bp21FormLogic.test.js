import { BP21_FACILITY_OPTIONS, BP21_MENU_TOOLTIP, BP21_MENU_LABEL, BP21_GROUP_LABEL } from "./bp21Constants";
import {
  emptyBp21Form, applyBp21Facility, applyBp21Object, setBp21Bruto, setBp21Dpp, setBp21Tarif, getBp21EditableFields, validateBp21Submit, validateBp21Draft, toBp21Payload,
} from "./bp21FormLogic";
import { configureBp21Calculation, calculateBp21 } from "./bp21CalculationService";
import { bp21Service, configureBp21Service, bp21DocumentToRow } from "./bp21Service";
import { bp21MasterProvider } from "./data/bp21MasterProvider";
import { createMemoryDocumentRepository, unavailableLifecycleGateway } from "../serviceAdapters";
import { STATUS } from "../bpuConstants";

const base = () => ({
  ...emptyBp21Form(), masaPajak: 12, tahun: 2026, nomorIdentitasWp: "123", nama: "Budi", statusPtkp: "TK/0",
  jenisDokumen: "Kontrak", nomorDokumen: "K1", tanggalDokumen: "2026-01-01",
});

describe("BP21 konstanta", () => {
  test("teks menu & tooltip persis", () => {
    expect(BP21_MENU_TOOLTIP).toBe("Gunakan menu ini untuk pemotongan PPh Pasal 21 Final dan Tidak Final untuk selain Pegawai Tetap");
    expect(BP21_MENU_LABEL).toBe("BP 21 - Bukti Pemotongan Selain Pegawai Tetap");
    expect(BP21_GROUP_LABEL).toBe("Pemotongan Secara Digunggung");
  });
  test("tiga fasilitas berurutan", () => {
    expect(BP21_FACILITY_OPTIONS.map((o) => o.label)).toEqual(["Fasilitas Lainnya", "PPh Ditanggung Pemerintah (DTP)", "Surat Keterangan Bebas (SKB) Pemotongan PPh Pasal 21"]);
  });
});

describe("BP21 aturan fasilitas", () => {
  test("sebelum fasilitas dipilih semua terkunci", () => {
    expect(getBp21EditableFields(emptyBp21Form())).toEqual({ objek: false, bruto: false, dpp: false, tarif: false, pph: false });
    const f = setBp21Bruto(emptyBp21Form(), 1000);
    expect(f.bruto).toBeNull();
  });
  test("Fasilitas Lainnya: bruto, DPP, tarif editable; PPh tidak", () => {
    const f = applyBp21Facility(emptyBp21Form(), "OTHER");
    const ed = getBp21EditableFields(f);
    expect([ed.bruto, ed.dpp, ed.tarif, ed.pph]).toEqual([true, true, true, false]);
    const g = setBp21Tarif(setBp21Dpp(setBp21Bruto(f, 1000000), 2), 3);
    expect([g.bruto, g.dpp, g.tarif]).toEqual([1000000, 2, 3]);
  });
  test("DTP dan SKB: hanya bruto editable; DPP/Tarif tidak bisa diisi", () => {
    ["DTP", "SKB"].forEach((k) => {
      const f = applyBp21Facility(emptyBp21Form(), k);
      expect(getBp21EditableFields(f)).toMatchObject({ bruto: true, dpp: false, tarif: false, pph: false });
      expect(setBp21Dpp(f, 5).dpp).toBeNull();
      expect(setBp21Tarif(f, 5).tarif).toBeNull();
    });
  });
  test("PPh otomatis = Bruto x DPP% x Tarif% (contoh client 1.000.000 x 2% x 3% = 600), read-only", () => {
    let f = setBp21Bruto(applyBp21Facility(emptyBp21Form(), "OTHER"), 1000000);
    expect(f.pph).toBe(0); // DPP/Tarif belum diisi
    f = setBp21Tarif(setBp21Dpp(f, 2), 3);
    expect(f.pph).toBe(600);
    expect(setBp21Bruto(f, 2000000).pph).toBe(1200);
    expect(setBp21Dpp(f, 50).pph).toBe(15000);
    expect(getBp21EditableFields(f).pph).toBe(false);
    expect(toBp21Payload({ ...base(), ...f }, STATUS.READY).calculation.verified).toBe(false);
  });
  test("status selalu NORMAL pada form dan payload BP21", () => {
    expect(emptyBp21Form().status).toBe("NORMAL");
    expect(toBp21Payload(emptyBp21Form(), STATUS.DRAFT).informasiUmum.statusBupot).toBe("NORMAL");
  });
  test("ganti fasilitas mereset objek, metadata, DPP, tarif, PPh; bruto tetap", () => {
    let f = setBp21Tarif(setBp21Dpp(setBp21Bruto(applyBp21Facility(emptyBp21Form(), "OTHER"), 500), 2), 3);
    f = applyBp21Object(f, { id: "x", name: "Obj", jenisPajak: "J", kodeObjekPajak: "K", sifatPajak: "S", kap: "KAP" });
    const g = applyBp21Facility(f, "DTP");
    expect(g).toMatchObject({ namaObjekPajakId: "", jenisPajak: "", kodeObjekPajak: "", sifatPajak: "", kap: "", dpp: null, tarif: null, bruto: 500 });
  });
  test("objek dari master mengisi turunan (DTP/SKB) tanpa nilai karangan", () => {
    const f = applyBp21Object(applyBp21Facility(emptyBp21Form(), "SKB"), { id: "o1", name: "O", jenisPajak: "PPh Pasal 21", kodeObjekPajak: "K", sifatPajak: "Final", kap: "A", dpp: 100, tarif: 5 });
    expect(f).toMatchObject({ namaObjekPajakId: "o1", jenisPajak: "PPh Pasal 21", dpp: 100, tarif: 5, kap: "A" });
    const g = applyBp21Object(applyBp21Facility(emptyBp21Form(), "SKB"), { id: "o2", name: "O2" });
    expect(g).toMatchObject({ jenisPajak: "", dpp: null, tarif: null, kap: "" });
  });
  test("kalkulasi dapat dipasang dari luar", () => {
    configureBp21Calculation(() => ({ pph: 42, verified: true, source: "BACKEND" }));
    expect(calculateBp21({ facility: "OTHER" }).pph).toBe(42);
    configureBp21Calculation(null);
    expect(calculateBp21({ facility: "OTHER", bruto: 1000000, dpp: 2, tarif: 3 }).pph).toBe(600);
  });
});

describe("BP21 validasi", () => {
  test("form kosong: field wajib bertanda; master kosong tidak diwajibkan", () => {
    const e = validateBp21Submit(emptyBp21Form(), { ptkpRequired: true });
    ["masaPajak", "nomorIdentitasWp", "nama", "statusPtkp", "fasilitas", "bruto", "jenisDokumen", "nomorDokumen", "tanggalDokumen"].forEach((k) => expect(e[k]).toBeTruthy());
    expect(e.namaObjekPajakId).toBeUndefined();
    expect(e.nitkuPenerima).toBeUndefined();
  });
  test("Lainnya mewajibkan DPP & tarif; DTP/SKB tidak; bruto 0 sah", () => {
    const o = { ...applyBp21Facility(base(), "OTHER"), bruto: 0 };
    const eo = validateBp21Submit(o, {});
    expect(eo.dpp).toBeTruthy(); expect(eo.tarif).toBeTruthy(); expect(eo.bruto).toBeUndefined();
    const d = { ...applyBp21Facility(base(), "DTP"), bruto: 10 };
    expect(validateBp21Submit(d, {})).toEqual({});
  });
  test("objek wajib hanya bila master tersedia; PTKP wajib; tanggal masa depan ditolak", () => {
    const f = { ...base(), fasilitas: "DTP", bruto: 1 };
    expect(validateBp21Submit(f, { objectRequired: true }).namaObjekPajakId).toBeTruthy();
    expect(validateBp21Submit({ ...f, statusPtkp: "" }, { ptkpRequired: true }).statusPtkp).toBeTruthy();
    expect(validateBp21Draft({ ...f, tanggalDokumen: "2999-01-01" }).tanggalDokumen).toBeTruthy();
  });
  test("masa pajak butuh bulan dan tahun", () => {
    expect(validateBp21Submit({ ...base(), tahun: null }, {}).masaPajak).toBeTruthy();
  });
});

describe("bp21Service", () => {
  const fresh = () => { const repo = createMemoryDocumentRepository(); configureBp21Service({ documentRepository: repo, lifecycleGateway: unavailableLifecycleGateway, masterProvider: bp21MasterProvider }); return repo; };
  const full = () => ({ ...applyBp21Facility(base(), "DTP"), bruto: 100 });

  test("master: PTKP 8 opsi, objek dan NITKU belum tersedia", async () => {
    fresh();
    expect((await bp21Service.getPtkpOptions()).items.map((o) => o.value)).toEqual(["TK/0", "TK/1", "TK/2", "TK/3", "K/0", "K/1", "K/2", "K/3"]);
    expect((await bp21Service.getTaxObjects("DTP")).available).toBe(false);
    expect((await bp21Service.getNitkuOptions()).available).toBe(false);
  });
  test("Draft & Submit tidak duplikat dan pindah ke Belum Terbit", async () => {
    fresh();
    const d = await bp21Service.saveDraft(base());
    const d2 = await bp21Service.saveDraft({ ...base(), nama: "B2" }, d.id);
    expect(d2.id).toBe(d.id);
    const s = await bp21Service.submit(full(), d.id);
    expect(s.status).toBe(STATUS.READY);
    expect(await bp21Service.listDocuments("belum-terbit")).toHaveLength(1);
    expect(await bp21Service.listDocuments("diterbitkan")).toHaveLength(0);
  });
  test("tanpa backend: issue/cancel/download gagal; tidak ada PDF palsu", async () => {
    const repo = fresh();
    const n = await repo.save({ status: STATUS.READY, form: full() });
    const sig = { providerId: "p", signerId: "s", signerPassword: "x" };
    await expect(bp21Service.issue([n.id], sig)).rejects.toBeTruthy();
    await expect(bp21Service.cancel([n.id], sig)).rejects.toBeTruthy();
    await expect(bp21Service.download(n.id)).rejects.toBeTruthy();
    expect((await repo.get(n.id)).status).toBe(STATUS.READY);
  });
  test("submitAmendment: dokumen sama kembali ke Belum Terbit, Informasi Umum dikunci, tanpa gateway", async () => {
    const repo = fresh();
    const n = await repo.save({ status: STATUS.NORMAL, nomorPemotongan: "B-1", form: full() });
    const r = await bp21Service.submitAmendment(n.id, { ...full(), nama: "UBAH", statusPtkp: "K/1", bruto: 999 });
    expect(r).toMatchObject({ id: n.id, status: STATUS.READY, nomorPemotongan: "B-1" });
    expect(r.form.nama).toBe("Budi");
    expect(r.form.statusPtkp).toBe("K/1");
    expect(r.form.bruto).toBe(999);
    expect(r.amendSnapshot.status).toBe(STATUS.NORMAL);
    expect(await repo.list()).toHaveLength(1);
    const p = await repo.save({ status: STATUS.REPLACEMENT, form: full() });
    await expect(bp21Service.submitAmendment(p.id, full())).rejects.toBeTruthy();
  });
  test("baris tabel", () => {
    expect(bp21DocumentToRow({ id: "1", status: "Normal", ttd: "x", form: { masaPajak: 12, tahun: 2026 } })).toMatchObject({ masaBulan: "Desember", masaTahun: 2026, nomor: "-", nitku: "-" });
  });
});
