import {
  KO_DJP, SIGNING_TYPE, emptySignature, credentialHints, validateSignature, toSignaturePayload,
} from "../bpuSignLogic";
import { ServiceError, ERROR_CODES, normalizeError, buildErrorReport } from "../ebupotErrors";
import { canIssue, canAmend, getAmendBlock, canCancel, canDownload, canEdit, STATUS, ROUTES } from "../bpuConstants";
import { emptyForm } from "./bpuFormLogic";
import {
  ebupotService, configureEbupotService, createMemoryDocumentRepository, unavailableLifecycleGateway,
} from "./bppuService";

const SIG = { providerId: KO_DJP.value, signerId: " 12345 ", signerPassword: "rahasia-uji" };

describe("validasi tanda tangan", () => {
  test("semua kosong -> tiga error", () => {
    expect(Object.keys(validateSignature(emptySignature())).sort()).toEqual(["providerId", "signerId", "signerPassword"]);
  });
  test("lengkap -> tanpa error", () => expect(validateSignature(SIG)).toEqual({}));
  test("pesan password mengikuti penyedia (KO DJP = Passphrase)", () => {
    expect(validateSignature({ ...emptySignature(), providerId: KO_DJP.value }).signerPassword).toMatch(/Passphrase/);
    expect(validateSignature({ ...emptySignature(), providerId: "x" }).signerPassword).toMatch(/Signer Password/);
  });
  test("petunjuk: KO DJP = NIK + Passphrase; penyedia lain = identitas + password sertifikat", () => {
    expect(credentialHints(KO_DJP.value)).toEqual({ id: "Isi dengan NIK.", password: "Isi dengan Passphrase." });
    expect(credentialHints("prov").password).toMatch(/sertifikat elektronik/);
    expect(credentialHints("")).toEqual({ id: undefined, password: undefined });
  });
  test("payload: ID di-trim, password tidak diubah, tipe tetap Tax Payer Signature", () => {
    const p = toSignaturePayload({ ...SIG, signerPassword: " sandi " });
    expect(p).toEqual({ signingType: SIGNING_TYPE.value, providerId: KO_DJP.value, signerId: "12345", signerPassword: " sandi " });
  });
});

describe("aturan aksi per status", () => {
  test("terbitkan hanya Siap Ditandatangani; amend/cancel/download hanya yang diterbitkan", () => {
    expect(canIssue(STATUS.READY)).toBe(true); expect(canIssue(STATUS.DRAFT)).toBe(false);
    for (const f of [canCancel, canDownload]) {
      expect(f(STATUS.NORMAL)).toBe(true); expect(f(STATUS.CANCELLED)).toBe(false); expect(f(STATUS.DRAFT)).toBe(false);
    }
  });
  test("Amend hanya 1x: Normal yang belum diganti saja", () => {
    expect(canAmend({ status: STATUS.NORMAL })).toBe(true);
    expect(canAmend({ status: STATUS.NORMAL, replacedById: "d2" })).toBe(false);
    expect(getAmendBlock({ status: STATUS.NORMAL, replacedById: "d2" })).toMatch(/1 kali/);
    expect(canAmend({ status: STATUS.REPLACEMENT })).toBe(false);
    expect(getAmendBlock({ status: STATUS.REPLACEMENT })).toMatch(/pengganti/);
    expect(canAmend({ status: STATUS.CANCELLED })).toBe(false); expect(canAmend({ status: STATUS.DRAFT })).toBe(false);
    expect(canAmend(null)).toBe(false);
  });
  test("Tidak Valid tidak bisa diubah, di-amend, atau dibatalkan lagi", () => {
    expect(canEdit(STATUS.CANCELLED) || canAmend(STATUS.CANCELLED) || canCancel(STATUS.CANCELLED)).toBe(false);
  });
  test("route amend", () => expect(ROUTES.amend("a1")).toBe("/home/ebupot/bppu/formulir/a1/ganti"));
});

describe("error terstruktur", () => {
  const axiosLike = {
    message: "Request failed", response: { status: 422, data: { message: "DPP tidak valid" }, headers: { "x-request-id": "req-1" } },
    config: { method: "post", url: "/ebupot/issue", data: '{"signerPassword":"rahasia-uji"}', headers: { Authorization: "Bearer TOKEN-RAHASIA" } },
  };
  test("axios HTTP -> kode, status, pesan backend, endpoint, request id", () => {
    const e = normalizeError(axiosLike, "issue");
    expect(e).toMatchObject({ code: ERROR_CODES.HTTP, status: 422, backendMessage: "DPP tidak valid", method: "POST", url: "/ebupot/issue", requestId: "req-1", operation: "issue" });
  });
  test("laporan tidak pernah memuat body/header/kredensial", () => {
    const text = buildErrorReport(normalizeError(axiosLike, "issue")).text;
    expect(text).not.toMatch(/rahasia-uji|TOKEN-RAHASIA|Authorization/);
    expect(text).toMatch(/Operasi: issue/); expect(text).toMatch(/Status HTTP: 422/); expect(text).toMatch(/POST \/ebupot\/issue/);
  });
  test("tanpa respons -> NETWORK_ERROR; error biasa -> UNEXPECTED_ERROR", () => {
    expect(normalizeError({ request: {}, config: { method: "get", url: "/x" } }, "op").code).toBe(ERROR_CODES.NETWORK);
    expect(normalizeError(new Error("boom"), "op")).toMatchObject({ code: ERROR_CODES.UNEXPECTED, message: "boom", operation: "op" });
  });
  test("pesan panjang dipotong", () => {
    const e = normalizeError({ response: { status: 500, data: "x".repeat(2000), headers: {} }, config: {} }, "op");
    expect(e.backendMessage.length).toBeLessThan(600);
  });
  test("saran untuk NOT_CONFIGURED menyebut configureEbupotService", () => {
    const r = buildErrorReport(new ServiceError("x", { code: ERROR_CODES.NOT_CONFIGURED, operation: "issue" }));
    expect(r.hint).toMatch(/configureEbupotService/);
  });
});

describe("service siklus dokumen", () => {
  const validForm = () => ({
    ...emptyForm(), masaPajak: 3, tahun: new Date().getFullYear(), nomorIdentitasWp: "1", nama: "N", fasilitas: "NONE",
    namaObjekPajakId: "o", dpp: 1000, tarif: 2, pph: 20, jenisDokumen: "Kontrak", nomorDokumen: "K1", tanggalDokumen: "2020-01-01",
  });
  beforeEach(() => configureEbupotService({ documentRepository: createMemoryDocumentRepository(), lifecycleGateway: unavailableLifecycleGateway }));

  test("submitAmendment: dokumen sama kembali ke Belum Terbit tanpa gateway, nomor tetap, tanpa duplikat", async () => {
    const repo = createMemoryDocumentRepository(); const issue = jest.fn();
    configureEbupotService({ documentRepository: repo, lifecycleGateway: { ...unavailableLifecycleGateway, issue } });
    const n = await repo.save({ status: STATUS.NORMAL, nomorPemotongan: "X-1", ttd: "Sudah Ditandatangani", form: validForm() });
    const r = await ebupotService.submitAmendment(n.id, validForm());
    expect(r.id).toBe(n.id);
    expect(r.status).toBe(STATUS.READY);
    expect(r.nomorPemotongan).toBe("X-1");
    expect(r.amendSnapshot.status).toBe(STATUS.NORMAL);
    expect(issue).not.toHaveBeenCalled();
    expect((await repo.list()).filter((d) => d.id === n.id)).toHaveLength(1);
    const p = await repo.save({ status: STATUS.REPLACEMENT, form: validForm() });
    await expect(ebupotService.submitAmendment(p.id, validForm())).rejects.toBeTruthy();
  });

  test("submitAmendment BPPU: Informasi Umum dikunci dari dokumen asli", async () => {
    const repo = createMemoryDocumentRepository();
    configureEbupotService({ documentRepository: repo, lifecycleGateway: unavailableLifecycleGateway });
    const n = await repo.save({ status: STATUS.NORMAL, nomorPemotongan: "X-2", form: validForm() });
    const r = await ebupotService.submitAmendment(n.id, { ...validForm(), nama: "DIUBAH", masaPajak: "12" });
    expect(r.form.nama).toBe(validForm().nama);
    expect(r.form.masaPajak).toBe(validForm().masaPajak);
  });

  test("tanpa backend: issue/amend/cancel/download GAGAL dengan BACKEND_NOT_CONFIGURED, tidak pernah sukses palsu", async () => {
    await expect(ebupotService.issue(["a"], SIG)).rejects.toMatchObject({ code: ERROR_CODES.NOT_CONFIGURED, operation: "issue" });
    const repo = createMemoryDocumentRepository(); configureEbupotService({ documentRepository: repo });
    const issued = await repo.save({ status: STATUS.NORMAL, form: validForm() });
    await expect(ebupotService.amend(issued.id, validForm(), SIG)).rejects.toMatchObject({ code: ERROR_CODES.NOT_CONFIGURED, operation: "amend" });
    await expect(ebupotService.cancel(["a"], SIG)).rejects.toMatchObject({ code: ERROR_CODES.NOT_CONFIGURED, operation: "cancel" });
    await expect(ebupotService.download("a")).rejects.toMatchObject({ code: ERROR_CODES.NOT_CONFIGURED, operation: "download" });
  });
  test("penyedia tanda tangan default: tidak tersedia", async () => {
    expect(await ebupotService.getSignerProviders()).toEqual({ available: false, items: [] });
  });
  test("kegagalan terbitkan TIDAK mengubah dokumen", async () => {
    const d = await ebupotService.submit(validForm());
    await expect(ebupotService.issue([d.id], SIG)).rejects.toBeInstanceOf(ServiceError);
    expect((await ebupotService.getDocument(d.id)).status).toBe(STATUS.READY);
    expect(await ebupotService.listDocuments("diterbitkan")).toEqual([]);
  });
  test("validasi klien: tanpa id / tanpa kredensial tidak memanggil gateway", async () => {
    const issue = jest.fn().mockResolvedValue({});
    configureEbupotService({ lifecycleGateway: { ...unavailableLifecycleGateway, issue } });
    await expect(ebupotService.issue([], SIG)).rejects.toMatchObject({ code: ERROR_CODES.VALIDATION });
    await expect(ebupotService.issue(["a"], { ...SIG, signerPassword: "" })).rejects.toMatchObject({ code: ERROR_CODES.VALIDATION });
    expect(issue).not.toHaveBeenCalled();
  });
  test("gateway sukses: meneruskan ids + signature; payload amend berisi angka bersih", async () => {
    const issue = jest.fn().mockResolvedValue({}); const amend = jest.fn().mockResolvedValue({}); const cancel = jest.fn().mockResolvedValue({});
    configureEbupotService({ lifecycleGateway: { ...unavailableLifecycleGateway, issue, amend, cancel } });
    await expect(ebupotService.issue(["a", "b"], SIG)).resolves.toEqual({ ok: true });
    expect(issue).toHaveBeenCalledWith({ ids: ["a", "b"], signature: SIG });
    await ebupotService.cancel(["a"], SIG); expect(cancel).toHaveBeenCalledWith({ ids: ["a"], signature: SIG });
    const orig = await ebupotService.getDocument("orig") || await (async () => { const r = createMemoryDocumentRepository(); configureEbupotService({ documentRepository: r }); return r.save({ status: STATUS.NORMAL, form: validForm() }); })();
    await ebupotService.amend(orig.id, validForm(), SIG);
    const arg = amend.mock.calls[0][0];
    expect(arg.originalId).toBe(orig.id);
    expect(arg.payload.pajakPenghasilan).toMatchObject({ dpp: 1000, tarif: 2, pph: 20 });
    expect(typeof arg.payload.pajakPenghasilan.dpp).toBe("number");
  });
  test("amend ditolak sebelum gateway bila dokumen sudah diganti / dokumen pengganti", async () => {
    const amend = jest.fn().mockResolvedValue({});
    const repo = createMemoryDocumentRepository();
    configureEbupotService({ documentRepository: repo, lifecycleGateway: { ...unavailableLifecycleGateway, amend } });
    const done = await repo.save({ status: STATUS.NORMAL, replacedById: "x", form: validForm() });
    const repl = await repo.save({ status: STATUS.REPLACEMENT, form: validForm() });
    const fresh = await repo.save({ status: STATUS.NORMAL, form: validForm() });
    await expect(ebupotService.amend(done.id, validForm(), SIG)).rejects.toMatchObject({ code: ERROR_CODES.VALIDATION, message: expect.stringMatching(/1 kali/) });
    await expect(ebupotService.amend(repl.id, validForm(), SIG)).rejects.toMatchObject({ code: ERROR_CODES.VALIDATION });
    expect(amend).not.toHaveBeenCalled();
    await expect(ebupotService.amend(fresh.id, validForm(), SIG)).resolves.toEqual({ ok: true });
    expect(amend).toHaveBeenCalledTimes(1);
  });
  test("amend dengan isian tidak lengkap ditolak sebelum gateway", async () => {
    const amend = jest.fn();
    configureEbupotService({ lifecycleGateway: { ...unavailableLifecycleGateway, amend } });
    await expect(ebupotService.amend("orig", emptyForm(), SIG)).rejects.toMatchObject({ code: ERROR_CODES.VALIDATION });
    expect(amend).not.toHaveBeenCalled();
  });
  test("download: wajib mengembalikan blob", async () => {
    configureEbupotService({ lifecycleGateway: { ...unavailableLifecycleGateway, download: async () => ({}) } });
    await expect(ebupotService.download("a")).rejects.toMatchObject({ code: ERROR_CODES.UNEXPECTED });
    const blob = new Blob(["x"]);
    configureEbupotService({ lifecycleGateway: { ...unavailableLifecycleGateway, download: async () => ({ blob, filename: "f.pdf" }) } });
    await expect(ebupotService.download("a")).resolves.toEqual({ blob, filename: "f.pdf" });
  });
  test("kredensial tidak ditulis ke storage browser", async () => {
    const spy = jest.spyOn(Storage.prototype, "setItem");
    await ebupotService.issue(["a"], SIG).catch(() => {});
    expect(spy).not.toHaveBeenCalled(); spy.mockRestore();
  });
});
