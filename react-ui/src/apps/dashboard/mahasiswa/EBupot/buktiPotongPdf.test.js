import { buildBupotFile, downloadWithFallback } from "./buktiPotongPdf";
import { emptyForm } from "./bppu/bpuFormLogic";
import { emptyBp21Form } from "./bp21/bp21FormLogic";
import { emptyBpa1Form } from "./bpa1/bpa1FormLogic";
import { unavailableLifecycleGateway } from "./serviceAdapters";
import { STATUS } from "./bpuConstants";

const base = { id: "x1", status: STATUS.NORMAL, nomorPemotongan: "SIM-0001" };
const ctx = { pemotong: { npwp: "123", nama: "Pemotong" } };
const form = { bppu: { ...emptyForm(), masaPajak: 3, tahun: 2026, nama: "A", nomorIdentitasWp: "1", dpp: 1000, tarif: 2, pph: 20 }, bp21: { ...emptyBp21Form(), masaPajak: 3, tahun: 2026, bruto: 1000, dpp: 50, tarif: 2, pph: 10 }, bpa1: { ...emptyBpa1Form(), masaPajakAwal: 1, tahunAwal: 2026, masaPajakAkhir: 12, tahunAkhir: 2026, gajiPensiun: 1000 } };

describe("PDF bukti potong (simulasi)", () => {
  ["bppu", "bp21", "bpa1"].forEach((k) => {
    it(`${k}: menghasilkan blob PDF dan nama berkas dari nomor`, () => {
      const out = buildBupotFile(k, { ...base, form: form[k] }, ctx);
      expect(out.blob.size).toBeGreaterThan(1000);
      expect(out.filename).toBe(`Bukti-Potong-${k.toUpperCase()}_SIM-0001.pdf`);
    });
  });
  it("fallback frontend hanya untuk dokumen terbit; gateway backend tetap diutamakan", async () => {
    const draft = { ...base, status: STATUS.DRAFT, form: form.bppu };
    await expect(downloadWithFallback("bppu", "x1", unavailableLifecycleGateway, async () => draft, ctx)).rejects.toThrow(/sudah diterbitkan/);
    const ok = await downloadWithFallback("bppu", "x1", unavailableLifecycleGateway, async () => ({ ...base, form: form.bppu }), ctx);
    expect(ok.blob).toBeTruthy();
    const gw = { download: async () => ({ blob: "B", filename: "f.pdf" }) };
    expect((await downloadWithFallback("bppu", "x1", gw, async () => null, ctx)).blob).toBe("B");
  });
});
