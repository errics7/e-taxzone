import {
  emptyBpa1Form, periodComplete, getAkhirOptions, setBpa1Awal, setBpa1Akhir, applyBpa1Object, setBpa1GrossUp,
  getBpa1Calc, validateBpa1Submit, toBpa1Payload,
} from "./bpa1FormLogic";
import { BPA1_TAX_OBJECTS } from "./data/bpa1MasterProvider";
import { getMasaPajakOptions } from "../bpuConstants";
import { BPA1_JENIS_PEMOTONGAN_OPTIONS, BPA1_FACILITY_OPTIONS } from "./bpa1Constants";
import { bpa1Service, configureBpa1Service } from "./bpa1Service";
import { createMemoryDocumentRepository } from "../serviceAdapters";

const NOW = new Date(2026, 11, 14);
const opts = getMasaPajakOptions(NOW);
const pick = (b, t) => opts.find((o) => o.bulan === b && o.tahun === t);

const full = () => {
  let f = emptyBpa1Form();
  f = setBpa1Awal(f, pick(10, 2026));
  f = setBpa1Akhir(f, pick(12, 2026));
  f = applyBpa1Object(f, BPA1_TAX_OBJECTS[0]);
  return {
    ...f, bekerjaLebihSatu: "TIDAK", pegawaiAsing: "TIDAK", nomorIdentitasWp: "1234567890123456", nama: "Budi", alamat: "Jl. A", negara: "Indonesia",
    jenisKelamin: "LAKI_LAKI", statusPtkp: "K/1", jabatan: "Staf", jenisPemotongan: "SETAHUN_PENUH",
    gajiPensiun: 1000, tunjanganPph: 0, iuranPensiun: 0, zakat: 0, pphDipotongSebelumnya: 0, pphDitanggungPemerintah: 0,
  };
};
const CTX = { ptkpRequired: true, objectRequired: true, genderRequired: true, nitkuRequired: false };

describe("BPA1 Masa Pajak", () => {
  test("Akhir mengikuti Awal: Oktober 2026 -> Desember, November, Oktober", () => {
    const f = setBpa1Awal(emptyBpa1Form(), pick(10, 2026));
    expect(getAkhirOptions(opts, f).map((o) => o.label)).toEqual(["Desember 2026", "November 2026", "Oktober 2026"]);
  });
  test("Akhir kosong sebelum Awal dipilih", () => { expect(getAkhirOptions(opts, emptyBpa1Form())).toEqual([]); });
  test("Awal digeser melewati Akhir -> Akhir dikosongkan; masih valid -> dipertahankan", () => {
    const f = setBpa1Akhir(setBpa1Awal(emptyBpa1Form(), pick(10, 2026)), pick(11, 2026));
    expect(setBpa1Awal(f, pick(12, 2026)).masaPajakAkhir).toBeNull();
    expect(setBpa1Awal(f, pick(9, 2026)).masaPajakAkhir).toBe(11);
    expect(setBpa1Awal(f, pick(9, 2025)).masaPajakAkhir).toBeNull();
  });
  test("bulan dan tahun disimpan terpisah dan bagian bawah aktif hanya bila keduanya terisi", () => {
    let f = setBpa1Awal(emptyBpa1Form(), pick(10, 2026));
    expect(periodComplete(f)).toBe(false);
    f = setBpa1Akhir(f, pick(12, 2026));
    expect(periodComplete(f)).toBe(true);
    expect([f.masaPajakAwal, f.tahunAwal, f.masaPajakAkhir, f.tahunAkhir]).toEqual([10, 2026, 12, 2026]);
  });
});

describe("BPA1 Informasi Umum", () => {
  test("Status selalu NORMAL dan dikirim sebagai statusBupot", () => {
    expect(emptyBpa1Form().status).toBe("NORMAL");
    expect(toBpa1Payload(full(), "Draft").informasiUmum.statusBupot).toBe("NORMAL");
  });
  test("Nama Objek Pajak mengisi Jenis Pajak dan Kode sesuai pemetaan", () => {
    const codes = BPA1_TAX_OBJECTS.map((o) => applyBpa1Object(emptyBpa1Form(), o)).map((f) => [f.jenisPajak, f.kodeObjekPajak]);
    expect(codes).toEqual([["Pasal 21", "21-100-01"], ["Pasal 21", "21-100-02"], ["Pasal 21", "21-100-32"]]);
    expect(applyBpa1Object(applyBpa1Object(emptyBpa1Form(), BPA1_TAX_OBJECTS[1]), null).kodeObjekPajak).toBe("");
  });
  test("pilihan Jenis Pemotongan dan Fasilitas sesuai arahan", () => {
    expect(BPA1_JENIS_PEMOTONGAN_OPTIONS.map((o) => o.label)).toEqual(["Kurang dari Setahun", "Kurang dari setahun yang penghasilannya disetahunkan", "Setahun Penuh"]);
    expect(BPA1_FACILITY_OPTIONS.map((o) => o.label)).toEqual(["Fasilitas Lainnya", "PPh Pasal 21 Ditanggung Pemerintah (DTP)", "Tanpa Fasilitas"]);
  });
});

describe("BPA1 perhitungan (nilai dari form referensi client)", () => {
  const ref = (over = {}) => {
    let f = setBpa1Akhir(setBpa1Awal(emptyBpa1Form(), pick(1, 2026)), pick(12, 2026));
    f = applyBpa1Object(f, BPA1_TAX_OBJECTS[0]);
    return { ...f, statusPtkp: "TK/0", jenisPemotongan: "KURANG_SETAHUN", gajiPensiun: 1000000, tunjanganPph: 20000, tunjanganLain: 20000, honorarium: 300000,
      premiAsuransi: 4000, natura: 2000, tantiem: 30000, iuranPensiun: 200000, zakat: 30000, pphDipotongSebelumnya: 0, pphDitanggungPemerintah: 0, ...over };
  };
  test("screenshot 1: bruto 1.376.000, biaya jabatan 68.800, neto 1.077.200, PKP negatif, PPh 0", () => {
    const c = getBpa1Calc(ref());
    expect(c).toMatchObject({ jumlahBruto: 1376000, biayaJabatan: 68800, jumlahPengurang: 298800, jumlahNeto: 1077200, netoSetahun: 1077200,
      ptkp: 54000000, pkp: -52922800, pphAtasPkp: 0, pphTerutang: 0, pphTerutangIni: 0, pphKurangLebih: 0, kodePenghasilan: "411121-100" });
  });
  test("screenshot 2: objek 21-100-32 dan Setahun Penuh -> hasil sama", () => {
    const c = getBpa1Calc(applyBpa1Object(ref({ jenisPemotongan: "SETAHUN_PENUH" }), BPA1_TAX_OBJECTS[2]));
    expect(c).toMatchObject({ jumlahBruto: 1376000, biayaJabatan: 68800, jumlahNeto: 1077200, pkp: -52922800, pphAtasPkp: 0, kodePenghasilan: "411121-100" });
  });
  test("screenshot 3: pensiunan, disetahunkan 12 bulan, dipotong 200.000, ditanggung 15.000, fasilitas lainnya", () => {
    const c = getBpa1Calc(applyBpa1Object(ref({ jenisPemotongan: "DISETAHUNKAN", pphDipotongSebelumnya: 200000, pphDitanggungPemerintah: 15000, fasilitas: "OTHER" }), BPA1_TAX_OBJECTS[1]));
    expect(c).toMatchObject({ jumlahNeto: 1077200, netoSetahun: 1077200, pphTerutang: 0, pphTerutangIni: -200000, pphKurangLebih: -215000 });
  });
  test("PPh progresif + biaya jabatan dibatasi 500.000/bulan", () => {
    const c = getBpa1Calc(ref({ gajiPensiun: 200000000, tunjanganPph: 0, tunjanganLain: 0, honorarium: 0, premiAsuransi: 0, natura: 0, tantiem: 0, iuranPensiun: 0, zakat: 0 }));
    expect(c).toMatchObject({ biayaJabatan: 6000000, jumlahNeto: 194000000, pkp: 140000000, pphAtasPkp: 15000000, pphTerutang: 15000000 });
  });
  test("disetahunkan 6 bulan: neto x 12/6, terutang x 6/12", () => {
    let f = setBpa1Akhir(setBpa1Awal(ref(), pick(7, 2026)), pick(12, 2026));
    f = { ...f, jenisPemotongan: "DISETAHUNKAN", gajiPensiun: 100000000, tunjanganPph: 0, tunjanganLain: 0, honorarium: 0, premiAsuransi: 0, natura: 0, tantiem: 0, iuranPensiun: 0, zakat: 0 };
    expect(getBpa1Calc(f)).toMatchObject({ biayaJabatan: 3000000, jumlahNeto: 97000000, netoSetahun: 194000000, pkp: 140000000, pphAtasPkp: 15000000, pphTerutang: 7500000 });
  });
  test("pilihan Fasilitas tidak mengubah hitungan; Nama Objek hanya batas biaya & kode", () => {
    const base = getBpa1Calc(ref());
    ["OTHER", "DTP", "NONE"].forEach((x) => expect(getBpa1Calc(ref({ fasilitas: x }))).toEqual(base));
    expect(getBpa1Calc(applyBpa1Object(ref({ gajiPensiun: 60000000 }), BPA1_TAX_OBJECTS[1])).biayaJabatan).toBe(2400000);
  });
  test("belum lengkap -> hasil lanjutan null, bukan dikarang", () => {
    const c = getBpa1Calc(emptyBpa1Form());
    ["biayaJabatan", "netoSetahun", "ptkp", "pkp", "pphAtasPkp", "pphTerutang", "pphTerutangIni", "pphKurangLebih", "kodePenghasilan"].forEach((k) => expect(c[k]).toBeNull());
  });
  test("payload selalu menandai hasil belum terverifikasi", () => {
    expect(toBpa1Payload(ref(), "Siap Ditandatangani").calculation).toMatchObject({ verified: false });
  });
  test("Gross Up mengunci dan mengosongkan Tunjangan PPh; tidak diwajibkan; hasil ditandai parsial", () => {
    const f = setBpa1GrossUp({ ...full(), tunjanganPph: 99 }, true);
    expect(f.tunjanganPph).toBeNull();
    expect(validateBpa1Submit(f, CTX).tunjanganPph).toBeUndefined();
    expect(validateBpa1Submit({ ...f, grossUp: false }, CTX).tunjanganPph).toBeTruthy();
    expect(getBpa1Calc(f).partial).toBe(true);
  });
});

describe("BPA1 validasi", () => {
  test("lengkap -> tanpa error", () => { expect(validateBpa1Submit(full(), CTX)).toEqual({}); });
  test("form kosong -> semua wajib bertanda error", () => {
    const e = validateBpa1Submit(emptyBpa1Form(), CTX);
    ["bekerjaLebihSatu", "masaPajakAwal", "masaPajakAkhir", "pegawaiAsing", "nomorIdentitasWp", "nama", "alamat", "negara", "jenisKelamin", "statusPtkp", "jabatan", "namaObjekPajakId", "jenisPemotongan", "gajiPensiun", "tunjanganPph", "iuranPensiun", "zakat", "pphDipotongSebelumnya", "pphDitanggungPemerintah"].forEach((k) => expect(e[k]).toBeTruthy());
    expect(e.nomorPaspor).toBeUndefined();
    expect(e.fasilitas).toBeUndefined(); // default Tanpa Fasilitas
  });
  test("Akhir lebih awal dari Awal ditolak", () => {
    expect(validateBpa1Submit({ ...full(), masaPajakAkhir: 9 }, CTX).masaPajakAkhir).toMatch(/lebih awal/);
  });
  test("master tidak tersedia tidak diwajibkan (NITKU, PTKP)", () => {
    expect(validateBpa1Submit({ ...full(), statusPtkp: "" }, { ...CTX, ptkpRequired: false })).toEqual({});
    expect(validateBpa1Submit(full(), { ...CTX, nitkuRequired: false }).nitku).toBeUndefined();
  });
  test("nilai 0 diterima untuk field nominal wajib", () => { expect(validateBpa1Submit({ ...full(), iuranPensiun: 0 }, CTX).iuranPensiun).toBeUndefined(); });
});

describe("BPA1 service", () => {
  beforeEach(() => configureBpa1Service({ documentRepository: createMemoryDocumentRepository() }));
  test("Save Draft dua kali tidak menggandakan dokumen", async () => {
    const a = await bpa1Service.saveDraft(full());
    await bpa1Service.saveDraft(full(), a.id);
    expect((await bpa1Service.listDocuments("belum-terbit")).length).toBe(1);
  });
  test("Submit -> Siap Ditandatangani, tetap di Belum Terbit", async () => {
    const d = await bpa1Service.submit(full());
    expect(d.status).toBe("Siap Ditandatangani");
    expect((await bpa1Service.listDocuments("diterbitkan")).length).toBe(0);
  });
  test("Terbitkan gagal (backend belum terhubung): status tidak berubah", async () => {
    const d = await bpa1Service.submit(full());
    await expect(bpa1Service.issue([d.id], { providerId: "p", signerId: "s", signerPassword: "x" })).rejects.toMatchObject({ code: "BACKEND_NOT_CONFIGURED" });
    expect((await bpa1Service.getDocument(d.id)).status).toBe("Siap Ditandatangani");
  });
  test("Get Data dan Download gagal terkontrol, tanpa data/PDF palsu", async () => {
    await expect(bpa1Service.getPreviousSlip("BPA1-1")).rejects.toMatchObject({ code: "BACKEND_NOT_CONFIGURED" });
    await expect(bpa1Service.download("x")).rejects.toMatchObject({ code: "BACKEND_NOT_CONFIGURED" });
  });
  test("Master NITKU tidak tersedia; objek/PTKP tersedia", async () => {
    expect((await bpa1Service.getNitkuOptions()).available).toBe(false);
    expect((await bpa1Service.getTaxObjects()).items).toHaveLength(3);
    expect((await bpa1Service.getPtkpOptions()).items).toHaveLength(8);
  });
});
