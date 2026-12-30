import { configureTaxRules, getTaxRule, SCREENSHOT_DEFAULT_RULE } from "./keluaranTaxRules";
import { calcLine, calcTotals, grossOf } from "./keluaranCalculation";
import {
  emptyKeluaranForm, setUangMuka, setPelunasan, derivePeriod, changeKode, hasSpecialData, validateDraft, validateSubmit, validateItem, newItem, buildPayload, getCalc, docToForm,
} from "./keluaranFormLogic";
import { createKeluaranService } from "./keluaranService";
import { normalizeNomor, formatNomor, isNomorComplete, caretAfterDigits } from "./nomorFaktur";
import { STATUS } from "./keluaranConstants";

// ATURAN UJI (bukan aturan pajak): hanya untuk menguji mesin hitung.
const TEST_RULE = { kode: "01", berlakuMulai: "2026-01-01", verified: true, sumber: "TEST", tarifPpnPersen: 10, ppnbmBerlaku: true, pembulatan: "HALF_UP" };
const item = (o = {}) => ({ ...newItem(), nama: "X", hargaSatuan: 100000, kuantitas: 123, diskon: 100000, tarifPpnbm: 10, ...o });
const full = (o = {}) => f0(o);
let seqNo = 0;
const f0 = (o = {}) => ({ ...emptyKeluaranForm("2026-12-06"), nomorFaktur: String(10000000000000000 + (seqNo += 1)), kodeTransaksi: "04", pembeli: { tin: "1234567890123456", nama: "PT A", alamat: "Jl", kodePos: "", email: "" }, items: [item()], ...o });

afterEach(() => configureTaxRules([]));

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
test("aturan screenshot berlaku default untuk semua kode & tanggal: 12.200.000 -> PPN 1.464.000, PPnBM 1.220.000", () => {
  ["01", "04", "10", ""].forEach((k) => expect(getTaxRule(k, "2026-12-06")).toBe(SCREENSHOT_DEFAULT_RULE));
  const rule = getTaxRule("04", "2026-12-06");
  expect(calcLine(item(), rule)).toMatchObject({ totalHarga: 12200000, dpp: 12200000, tarifPpn: 12, dppNilaiLain: 11183333, ppn: 1342000, ppnbm: 1220000, available: true });
  expect(calcLine(item({ hargaSatuan: 1000000, kuantitas: 1, diskon: 0, tarifPpnbm: 0 }), rule).ppn).toBe(110000); // 1.000.000 x 11/12 = 916.667 x 12%
  const f = full();
  expect(getCalc(f).available).toBe(true);
  expect(validateSubmit(f).calc).toBeUndefined();
  expect(buildPayload(f).calculation.available).toBe(true);
});
test("aturan khusus (configureTaxRules) menimpa default hanya bila verified:true dan dalam masa berlaku", () => {
  configureTaxRules([{ ...TEST_RULE, verified: false }]);
  expect(getTaxRule("01", "2026-12-06")).toBe(SCREENSHOT_DEFAULT_RULE);
  configureTaxRules([{ ...TEST_RULE, berlakuSampai: "2026-06-30" }]);
  expect(getTaxRule("01", "2026-12-06")).toBe(SCREENSHOT_DEFAULT_RULE);
  expect(getTaxRule("01", "2026-03-01")).toMatchObject({ tarifPpnPersen: 10 });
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
const SIGNER = { provider: "Simulasi E-TaxZone", nama: "Penandatangan Uji" };
const fullOk = (o) => f0({ kodeTransaksi: "01", ...o });
test("service: simpan konsep tidak menduplikasi, nomor kosong saat draft, riwayat tercatat", async () => {
  const s = createKeluaranService();
  const a = await s.saveDraft(buildPayload(fullOk()));
  const b = await s.saveDraft({ ...buildPayload(fullOk()), id: a.id, referensi: "R1" });
  expect(b.id).toBe(a.id);
  expect(await s.listDocuments()).toHaveLength(1);
  expect(a.status).toBe(STATUS.DRAFT);
  
  const cur = await s.getDocument(a.id);
  expect(cur.riwayat.map((h) => h.aksi)).toEqual(["Draft dibuat", "Draft diperbarui"]);
});
test("service: submit -> DIPROSES -> APPROVED, nomor simulasi stabil, edit & hapus terkunci, riwayat lengkap", async () => {
  const s = createKeluaranService();
  const a = await s.saveDraft(buildPayload(fullOk()));
  const sub = await s.submitSimulation({ ...buildPayload(fullOk()), id: a.id }, SIGNER);
  expect(sub.status).toBe(STATUS.APPROVED);
  expect(sub.nomorFaktur).toBe("01002600000000001"); // dibuat sistem: kode(2)+00+tahun(2)+urutan(11)
  const nomorA = sub.nomorFaktur;
  expect(sub.riwayat.map((h) => h.ke)).toEqual([STATUS.DRAFT, STATUS.DRAFT, STATUS.DIPROSES, STATUS.APPROVED]);
  expect(sub.riwayat[sub.riwayat.length - 1]).toMatchObject({ keKode: "APPROVED", oleh: "Penandatangan Uji" });
  await expect(s.saveDraft({ ...buildPayload(fullOk()), id: a.id })).rejects.toMatchObject({ code: "CLIENT_VALIDATION" });
  const del = await s.deleteDocuments([a.id]);
  expect(del.blocked).toEqual([a.id]);
  // submit ulang tidak membuat nomor baru
  const again = await s.signAndApprove([a.id], SIGNER);
  expect(again[0].ok).toBe(false);
  expect((await s.getDocument(a.id)).nomorFaktur).toBe(nomorA);
  expect(await s.listDocuments({ masaPajak: 11 })).toHaveLength(0);
  expect(await s.listDocuments({ masaPajak: 12, tahun: 2026 })).toHaveLength(1);
});
test("service: banyak faktur memberi hasil per faktur; satu gagal tidak menggagalkan yang lain; invalid -> TIDAK_VALID + galat", async () => {
  const s = createKeluaranService();
  const ok1 = await s.saveDraft(buildPayload(fullOk()));
  const ok2 = await s.saveDraft(buildPayload(fullOk()));
  const bad = await s.saveDraft(buildPayload(fullOk({ pembeli: { tin: "", nama: "PT A", alamat: "Jl", kodePos: "", email: "" } })));
  const res = await s.signAndApprove([ok1.id, bad.id, ok2.id], SIGNER);
  expect(res.map((r) => r.ok)).toEqual([true, false, true]);
  expect(res[0].nomorFaktur).not.toBe(res[2].nomorFaktur);
  expect(res[1].errors.length).toBeGreaterThan(0);
  const badDoc = await s.getDocument(bad.id);
  expect(badDoc.status).toBe(STATUS.TIDAK_VALID);
  expect(badDoc.validationErrors.length).toBeGreaterThan(0);
  
  // Tidak Valid boleh diperbaiki lalu di-submit lagi
  const fixed = await s.submitSimulation({ ...buildPayload(fullOk()), id: bad.id }, SIGNER);
  expect(fixed.status).toBe(STATUS.APPROVED);
});
test("service: klik ganda tidak menghasilkan dua nomor; tanpa penandatangan ditolak", async () => {
  const s = createKeluaranService({ processDelayMs: 20 });
  const a = await s.saveDraft(buildPayload(fullOk()));
  const [r1, r2] = await Promise.all([s.signAndApprove([a.id], SIGNER), s.signAndApprove([a.id], SIGNER)]);
  expect([r1[0].ok, r2[0].ok].sort()).toEqual([false, true]);
  const d = await s.getDocument(a.id);
  expect(d.riwayat.filter((h) => h.ke === STATUS.APPROVED)).toHaveLength(1);
  await expect(s.signAndApprove([a.id], { provider: "", nama: "" })).rejects.toBeTruthy();
});
test("service: hapus = soft delete (hilang dari daftar), hanya status yang mengizinkan; transisi ilegal ditolak", async () => {
  const s = createKeluaranService();
  const a = await s.saveDraft(buildPayload(fullOk()));
  expect(await s.deleteDocuments([a.id])).toEqual({ deleted: [a.id], blocked: [] });
  expect(await s.listDocuments()).toHaveLength(0);
  expect(await s.getDocument(a.id)).toBeNull();
  const r = await s.signAndApprove([a.id], SIGNER);
  expect(r[0].ok).toBe(false);
});
test("service: submit ditolak bila data wajib kosong; dokumen tersimpan sebagai Tidak Valid dengan galat", async () => {
  const s = createKeluaranService();
  await expect(s.submitSimulation(buildPayload(emptyKeluaranForm("2026-12-06")), SIGNER)).rejects.toMatchObject({ docId: expect.any(String) });
  const [d] = await s.listDocuments();
  expect(d.status).toBe(STATUS.TIDAK_VALID);
  expect(d.validationErrors.length).toBeGreaterThan(0);
});

// ---- DPP Nilai Lain (checkbox manual): PPN dihitung dari DPP Lainnya, bukan DPP ----
test("DPP Lainnya otomatis = 11/12 x DPP (sesuai Coretax); PPN = DPP Lainnya x 12%", () => {
  const rule = getTaxRule("04", "2026-12-06");
  const l = calcLine(item({ diskon: 0, hargaSatuan: 1000000, kuantitas: 1, tarifPpnbm: 0 }), rule);
  expect(l).toMatchObject({ dpp: 1000000, dppNilaiLain: 916667, ppn: 110000, dppLainManual: false });
});
test("Contoh faktur Coretax: 1.410.000 -> DPP Lain 1.292.500 -> PPN 155.100; 9.459.460 - 3.925.676 -> 5.072.635 -> PPN 608.716", () => {
  const rule = getTaxRule("04", "2026-12-06");
  expect(calcLine(item({ diskon: 0, hargaSatuan: 235000, kuantitas: 6, tarifPpnbm: 0 }), rule)).toMatchObject({ bruto: 1410000, dpp: 1410000, dppNilaiLain: 1292500, ppn: 155100, ppnbm: 0 });
  expect(calcLine(item({ diskon: 3925676, hargaSatuan: 2364865, kuantitas: 4, tarifPpnbm: 0 }), rule)).toMatchObject({ bruto: 9459460, dpp: 5533784, dppNilaiLain: 5072635, ppn: 608716 });
});
test("DPP Lainnya manual: PPN memakai nilai manual, bukan DPP; PPnBM tetap dari DPP", () => {
  const rule = getTaxRule("04", "2026-12-06");
  const l = calcLine(item({ diskon: 0, hargaSatuan: 1000000, kuantitas: 1, tarifPpnbm: 10, dppLainManual: true, dppLain: 800000 }), rule);
  expect(l).toMatchObject({ dpp: 1000000, dppNilaiLain: 800000, ppn: 96000, ppnbm: 100000 });
  const off = calcLine(item({ diskon: 0, hargaSatuan: 1000000, kuantitas: 1, tarifPpnbm: 0, dppLainManual: false, dppLain: 800000 }), rule);
  expect(off.dppNilaiLain).toBe(916667); // nilai manual tersimpan tetapi tidak dipakai saat checkbox mati
  expect(off.ppn).toBe(110000);
});
test("DPP Lainnya manual wajib diisi dan tidak negatif; total mencakup DPP Nilai Lain", () => {
  expect(validateItem(item({ dppLainManual: true, dppLain: null })).dppLain).toBeTruthy();
  expect(validateItem(item({ dppLainManual: true, dppLain: 0 })).dppLain).toBeUndefined();
  expect(validateItem(item({ dppLainManual: false, dppLain: null })).dppLain).toBeUndefined();
  const f = full({ items: [item({ diskon: 0, hargaSatuan: 1000, kuantitas: 1, dppLainManual: true, dppLain: 500 })] });
  expect(getCalc(f)).toMatchObject({ totalDpp: 1000, totalDppNilaiLain: 500, totalPpn: 60 });
  expect(buildPayload(f).totals.totalDppNilaiLain).toBe(500);
});

// ---- Pajak Masukan = Pajak Keluaran dengan lawan transaksi Penjual ----
test("Masukan: payload memakai kunci penjual, label galat Penjual, alur sama, status Approved, terpisah dari Keluaran", async () => {
  const masuk = createKeluaranService({ kind: "masukan" });
  const keluar = createKeluaranService({ kind: "keluaran" });
  const p = buildPayload(full(), "masukan");
  expect(p.penjual).toMatchObject({ nama: "PT A" });
  expect(p.pembeli).toBeUndefined();
  const e = validateSubmit(full({ pembeli: { tin: "1234567890123456", nama: "", alamat: "", kodePos: "", email: "" } }), { partyLabel: "Penjual" });
  expect(e.nama).toBe("Nama Penjual wajib diisi.");
  expect(e.alamatPembeli).toBe("Alamat Penjual wajib diisi.");
  const d = await masuk.submitSimulation(p, SIGNER);
  expect(d.status).toBe(STATUS.APPROVED);
  expect(d.penjual.nama).toBe("PT A");
  expect(d.nomorFaktur).toMatch(/^\d{17}$/); // Masukan: nomor dari isian pengguna
  expect(await masuk.listDocuments()).toHaveLength(1);
  expect(await keluar.listDocuments()).toHaveLength(0);
});
test("Masukan: submit dengan data penjual kosong ditolak -> Tidak Valid", async () => {
  const masuk = createKeluaranService({ kind: "masukan" });
  await expect(masuk.submitSimulation(buildPayload(emptyKeluaranForm("2026-12-06"), "masukan"), SIGNER)).rejects.toMatchObject({ docId: expect.any(String) });
  const [d] = await masuk.listDocuments();
  expect(d.status).toBe(STATUS.TIDAK_VALID);
  expect(d.validationErrors.join(" ")).toMatch(/Penjual/);
});

// ---- Nomor Faktur: Keluaran dibuat sistem saat Submit; Masukan diisi pengguna (17 digit) ----
test("nomor: hanya angka, maks 17, format tampilan otomatis, paste dirapikan", () => {
  expect(formatNomor("04002600521777676")).toBe("04.00.26.005-21777676");
  expect(formatNomor("abc12-34 5")).toBe("12.34.5");
  expect(normalizeNomor("12.34.56.789-012345678999")).toBe("12345678901234567");
  expect(formatNomor("123456789")).toBe("12.34.56.789");
  expect(isNomorComplete("04.00.26.005-21777676")).toBe(true);
  expect(isNomorComplete("1234567890123456")).toBe(false);
  expect(caretAfterDigits("12.34.56", 3)).toBe(4);
});
test("nomor: draft boleh kosong/sebagian; submit Masukan wajib 17 digit, Keluaran tidak (dibuat sistem)", () => {
  const MS = { nomorRequired: true };
  expect(validateDraft(full({ nomorFaktur: "" })).nomorFaktur).toBeUndefined();
  expect(validateDraft(full({ nomorFaktur: "12345" })).nomorFaktur).toBeUndefined();
  expect(validateSubmit(full({ nomorFaktur: "12345" }), MS).nomorFaktur).toBeTruthy();
  expect(validateSubmit(full({ nomorFaktur: "1234567890123456" }), MS).nomorFaktur).toBeTruthy();
  expect(validateSubmit(full({ nomorFaktur: "" }), MS).nomorFaktur).toBeTruthy();
  expect(validateSubmit(full(), MS).nomorFaktur).toBeUndefined();
  expect(validateSubmit(full({ nomorFaktur: "" })).nomorFaktur).toBeUndefined();
  expect(buildPayload(full({ nomorFaktur: "04.00.26.005-21777676" })).nomorFaktur).toBe("04002600521777676");
});
test("Keluaran: nomor dibuat sistem saat Submit (unik, berurutan, tidak berubah); draft tanpa nomor", async () => {
  const s = createKeluaranService();
  const d = await s.saveDraft(buildPayload(full({ nomorFaktur: "" })));
  expect(d.nomorFaktur).toBe("");
  const [r1, r2] = await s.signAndApprove([d.id, (await s.saveDraft(buildPayload(full({ nomorFaktur: "" })))).id], SIGNER);
  expect(r1.nomorFaktur).toBe("04002600000000001");
  expect(r2.nomorFaktur).toBe("04002600000000002");
});
test("Masukan: nomor sama ditolak (draft maupun submit); dokumen dihapus tidak dihitung; terpisah dari Keluaran", async () => {
  const s = createKeluaranService(); const m = createKeluaranService({ kind: "masukan" });
  const a = await m.saveDraft(buildPayload(full({ nomorFaktur: "11111111111111111" }), "masukan"));
  await expect(m.saveDraft(buildPayload(full({ nomorFaktur: "11.11.11.111-11111111" }), "masukan"))).rejects.toMatchObject({ details: { nomorFaktur: expect.any(String) } });
  await expect(s.saveDraft(buildPayload(full({ nomorFaktur: "11111111111111111" })))).resolves.toBeTruthy();
  await m.deleteDocuments([a.id]);
  await expect(m.saveDraft(buildPayload(full({ nomorFaktur: "11111111111111111" }), "masukan"))).resolves.toBeTruthy();
  const x = await m.saveDraft(buildPayload(full({ nomorFaktur: "22222222222222222" }), "masukan"));
  expect(x.nomorFaktur).toBe("22222222222222222");
});

// ---- Pengkreditan Pajak Masukan (Credit / Uncredit), status faktur & status pengkreditan terpisah ----
const approvedMasukan = async (svc, nomor) => svc.submitSimulation(buildPayload(full({ nomorFaktur: nomor }), "masukan"));
test("Masukan: submit tanpa tanda tangan -> Approved + BELUM_DIPUTUSKAN; draft tidak punya status pengkreditan", async () => {
  const m = createKeluaranService({ kind: "masukan" });
  const draft = await m.saveDraft(buildPayload(full({ nomorFaktur: "" }), "masukan"));
  expect(draft.status).toBe(STATUS.DRAFT);
  expect(draft.kredit).toBeUndefined();
  const d = await approvedMasukan(m, "30000000000000010");
  expect(d).toMatchObject({ status: STATUS.APPROVED, kredit: "BELUM_DIPUTUSKAN" });
  const k = createKeluaranService({ kind: "keluaran" });
  expect((await k.submitSimulation(buildPayload(full({ nomorFaktur: "30000000000000020" })), SIGNER)).kredit).toBeUndefined();
});
test("Masukan: draft tidak dapat dikreditkan; atomik — satu tidak valid = tidak ada yang berubah", async () => {
  const m = createKeluaranService({ kind: "masukan" });
  const draft = await m.saveDraft(buildPayload(full({ nomorFaktur: "" }), "masukan"));
  const a = await approvedMasukan(m, "30000000000000030");
  const r = await m.decideKredit([a.id, draft.id], "DIKREDITKAN");
  expect(r).toMatchObject({ ok: false, applied: false });
  expect(r.results.find((x) => x.id === draft.id).ok).toBe(false);
  expect((await m.getDocument(a.id)).kredit).toBe("BELUM_DIPUTUSKAN");
});
test("Masukan: Kreditkan / Batal Kredit / Kembalikan ke Approved; status faktur tetap Approved; tidak bisa ke status yang sama", async () => {
  const m = createKeluaranService({ kind: "masukan" });
  const a = await approvedMasukan(m, "30000000000000040"); const b = await approvedMasukan(m, "30000000000000050"); const c = await approvedMasukan(m, "30000000000000060");
  expect((await m.decideKredit([a.id], "DIKREDITKAN")).ok).toBe(true);
  expect((await m.decideKredit([b.id, c.id], "DIKREDITKAN")).ok).toBe(true);
  for (const x of [a, b, c]) expect(await m.getDocument(x.id)).toMatchObject({ status: STATUS.APPROVED, kredit: "DIKREDITKAN" });
  const again = await m.decideKredit([a.id], "DIKREDITKAN");
  expect(again.ok).toBe(false);
  expect(again.results[0].message).toMatch(/sudah berstatus Dikreditkan/);
  expect((await m.decideKredit([a.id], "TIDAK_DIKREDITKAN")).ok).toBe(true); // Batal Kredit dari Dikreditkan
  expect((await m.getDocument(a.id)).kredit).toBe("TIDAK_DIKREDITKAN");
  expect((await m.decideKredit([a.id], "DIKREDITKAN")).ok).toBe(true); // Kreditkan lagi dari Tidak Dikreditkan
  expect((await m.decideKredit([a.id], "BELUM_DIPUTUSKAN")).ok).toBe(true); // Kembalikan ke Approved
  expect((await m.getDocument(a.id)).status).toBe("APPROVED");
  expect((await m.getDocument(a.id)).riwayat.filter((h) => /kredit|Approved/i.test(h.aksi)).length).toBeGreaterThanOrEqual(4);
});
test("Masukan: Uncredit -> TIDAK_DIKREDITKAN, status faktur tetap Approved, tanpa akses PDF", async () => {
  const m = createKeluaranService({ kind: "masukan" });
  const a = await approvedMasukan(m, "30000000000000070");
  expect((await m.decideKredit([a.id], "TIDAK_DIKREDITKAN")).ok).toBe(true);
  expect(await m.getDocument(a.id)).toMatchObject({ status: STATUS.APPROVED, kredit: "TIDAK_DIKREDITKAN" });
  await expect(m.getPdfSource(a.id)).rejects.toThrow(/sudah dikreditkan/);
});
test("Masukan: PDF hanya setelah dikreditkan, dari data tersimpan, dan unduh tidak mengubah apa pun", async () => {
  const m = createKeluaranService({ kind: "masukan" });
  const a = await approvedMasukan(m, "30000000000000080");
  await expect(m.getPdfSource(a.id)).rejects.toThrow();
  await m.decideKredit([a.id], "DIKREDITKAN");
  const before = JSON.stringify(await m.getDocument(a.id));
  const src = await m.getPdfSource(a.id);
  const { buildMasukanPdf, pdfFileName } = require("../pajak-masukan/masukanPdf");
  const pdf = buildMasukanPdf(src);
  expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(1);
  expect(pdfFileName(src)).toBe("Faktur-Pajak-Masukan_30000000000000080.pdf");
  expect(JSON.stringify(await m.getDocument(a.id))).toBe(before);
});
test("Masukan: edit faktur Approved (aturan Always) tidak mengubah nomor, status, maupun status pengkreditan", async () => {
  const m = createKeluaranService({ kind: "masukan" });
  const a = await approvedMasukan(m, "30000000000000090");
  await m.decideKredit([a.id], "DIKREDITKAN");
  const f = docToForm(await m.getDocument(a.id), "masukan");
  const edited = await m.saveDraft(buildPayload({ ...f, nomorFaktur: "99999999999999999", pembeli: { ...f.pembeli, nama: "PT Baru" } }, "masukan"));
  expect(edited).toMatchObject({ nomorFaktur: "30000000000000090", status: STATUS.APPROVED, kredit: "DIKREDITKAN" });
  expect(edited.penjual.nama).toBe("PT Baru");
  expect((await m.getPdfSource(a.id)).penjual.nama).toBe("PT Baru");
  await expect(m.saveDraft(buildPayload({ ...f, pembeli: { ...f.pembeli, nama: "" } }, "masukan"))).rejects.toMatchObject({ details: expect.any(Object) });
  expect(await m.listDocuments()).toHaveLength(1); // tidak menggandakan dokumen
});
test("Keluaran tidak mengenal pengkreditan", async () => {
  await expect(createKeluaranService().decideKredit(["x"], "DIKREDITKAN")).rejects.toThrow(/Masukan/);
});

// ---- Peran pihak pada PDF (mengikuti Coretax: PKP = penjual) ----
test("PDF: Keluaran PKP = Wajib Pajak aktif & Pembeli = isian; Masukan PKP = Penjual isian & Pembeli = Wajib Pajak aktif", async () => {
  const { resolveParties, fakturPdfName, money, tanggalPanjang } = require("../fakturPdf");
  const wp = { full_name: "Eva Monika", nik: "3500000000000001", addresses: [{ id: 7, address: "Jl. WP 1", city: "Malang" }] };
  const k = createKeluaranService(); const m = createKeluaranService({ kind: "masukan" });
  const dk = await k.saveDraft(buildPayload(full({ alamatId: "7" })));
  const dm = await m.saveDraft(buildPayload(full({ alamatId: "7", nomorFaktur: "12345678901234567" }), "masukan"));
  const pk = resolveParties(dk, "keluaran", wp); const pm = resolveParties(dm, "masukan", wp);
  expect(pk.pkp).toMatchObject({ nama: "Eva Monika", npwp: "3500000000000001" }); expect(pk.pembeli.nama).toBe("PT A");
  expect(pm.pkp.nama).toBe("PT A"); expect(pm.pembeli).toMatchObject({ nama: "Eva Monika", npwp: "3500000000000001" });
  expect(pk.pkp.alamat).toContain("Jl. WP 1");
  expect(fakturPdfName(dm, "masukan")).toBe("Faktur-Pajak-Masukan_12345678901234567.pdf");
  expect(money(1410000)).toBe("1.410.000,00"); expect(tanggalPanjang("2026-12-09")).toBe("09 Desember 2026");
});

describe("Amend Faktur Keluaran", () => {
  const approved = async (s) => { const d = await s.saveDraft(buildPayload(fullOk())); await s.signAndApprove([d.id], SIGNER); return s.getDocument(d.id); };
  test("Approved di-Amend: nomor/masa/identitas tetap, jenis jadi PENGGANTI, tetap Approved, boleh Amend lagi", async () => {
    const s = createKeluaranService();
    const a = await approved(s);
    const p = buildPayload({ ...docToForm(a), referensi: "REF-BARU", pembeli: { ...docToForm(a).pembeli, nama: "DIUBAH", tin: "0000000000000000" } });
    const r = await s.amendDocument(p, SIGNER);
    expect(r.status).toBe(STATUS.APPROVED); expect(r.tipeFaktur).toBe("PENGGANTI");
    expect(r.nomorFaktur).toBe(a.nomorFaktur); expect(r.referensi).toBe("REF-BARU");
    expect(r.pembeli.nama).toBe(a.pembeli.nama); expect(r.pembeli.tin).toBe(a.pembeli.tin);
    expect(r.amendCount).toBe(1);
    const r2 = await s.amendDocument(buildPayload({ ...docToForm(r), referensi: "REF-3" }), SIGNER);
    expect(r2.amendCount).toBe(2); expect(r2.amendSnapshot).toHaveLength(2);
  });
  test("Amend ditolak: status Draft, Masa Pajak berubah, penandatangan kosong, Masukan", async () => {
    const s = createKeluaranService();
    const d = await s.saveDraft(buildPayload(fullOk()));
    await expect(s.amendDocument(buildPayload({ ...docToForm(d) }), SIGNER)).rejects.toBeTruthy();
    const a = await approved(s);
    await expect(s.amendDocument(buildPayload({ ...docToForm(a), tanggalFaktur: "2020-01-15" }), SIGNER)).rejects.toMatchObject({ message: expect.stringMatching(/Masa Pajak/) });
    await expect(s.amendDocument(buildPayload(docToForm(a)), { provider: "", nama: "" })).rejects.toBeTruthy();
    await expect(createKeluaranService({ kind: "masukan" }).amendDocument({}, SIGNER)).rejects.toBeTruthy();
  });
});
