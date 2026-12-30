import { fillDocx, b64ToBytes } from "./docxTemplate";
import { renderDocxToPdf } from "./docxToPdf";
import { unzipSync, strFromU8 } from "fflate";
import { fakturDocxData } from "./EFaktur/fakturDocx";
import { bppuDocxData, bp21DocxData, bpa1DocxData } from "./EBupot/buktiPotongDocx";

const tpl = (n) => b64ToBytes(require(`./docxTemplates/${n}`).default);
const xml = (bytes) => strFromU8(unzipSync(bytes)["word/document.xml"]);
const text = (x) => x.replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");
const doc = { id: "x", nomorFaktur: "01000026000000001", tanggalFaktur: "2026-12-06", referensi: "REF-1", kodeTransaksi: "01", alamatId: "a1",
  pembeli: { tin: "1234567890123456", nama: "PT Pembeli & Co", alamat: "Jl. <Uji> 1", email: "" }, riwayat: [{ ke: "APPROVED", oleh: "Pengguna" }],
  items: [{ id: "i1", tipe: "JASA", nama: "Jasa A", kodeItem: "", satuan: "", hargaSatuan: 100000, kuantitas: 2, diskon: 0, tarifPpnbm: 0 }, { id: "i2", tipe: "JASA", nama: "Jasa B", hargaSatuan: 50000, kuantitas: 1, diskon: 0, tarifPpnbm: 0 }] };

test("faktur keluaran: semua placeholder terisi, baris item berulang, penanda hilang", () => {
  const out = fillDocx(tpl("fakturKeluaran"), fakturDocxData(doc, { kind: "keluaran", taxpayer: { full_name: "WP Aktif", nik: "9999999999999999" } }));
  const x = xml(out);
  expect(x).not.toMatch(/\{\{/);
  const t = text(x);
  expect(t).toContain("PT Pembeli &amp; Co"); expect(t).toContain("Jasa A"); expect(t).toContain("Jasa B");
  expect(t).toContain("Referensi Faktur"); expect(t).toContain("REF-1"); expect(t).toContain("01000026000000001");
  expect(t).not.toMatch(/^\|?, /m); expect(t).toContain("06 Desember 2026");
  expect((x.match(/Jasa A/g) || []).length).toBe(1);
  expect(t).toContain("WP Aktif"); expect(t).toContain("9999999999999999");
  expect(unzipSync(out)["word/header1.xml"]).toBeTruthy();
});
test("faktur: tanpa referensi -> baris Tipe/Referensi dihapus", () => {
  const x = xml(fillDocx(tpl("fakturMasukan"), fakturDocxData({ ...doc, referensi: "" }, { kind: "masukan", taxpayer: { full_name: "WP", nik: "1" } })));
  expect(x).not.toMatch(/\{\{/); expect(text(x)).not.toContain("Referensi Faktur");
});
test("bppu/bp21/bpa1: tak ada placeholder tersisa; blok pembayaran sebelumnya & catatan template hilang", () => {
  const d = { id: "1", status: "ISSUED", nomorPemotongan: "A-1", form: { nama: "Budi", masaPajak: 3, tahun: 2026, kodeObjekPajak: "21-100-01", bruto: 1000, dpp: 100, tarif: 5, pph: 50 } };
  const ctx = { pemotong: { npwp: "1", nama: "WP" } };
  [["bppu", bppuDocxData], ["bp21", bp21DocxData], ["bpa1", bpa1DocxData]].forEach(([k, fn]) => {
    const x = xml(fillDocx(tpl(k), fn(d, ctx)));
    expect(x).not.toMatch(/\{\{/); expect(text(x)).not.toContain("BLOK KONDISIONAL"); expect(text(x)).not.toContain("Pendapatan Bruto yang Telah Dibayar");
    expect(text(x)).toContain("Budi");
  });
});

test("render PDF dari template terisi: 1 halaman, ada teks data", () => {
  const view = renderDocxToPdf(fillDocx(tpl("fakturKeluaran"), fakturDocxData(doc, { kind: "keluaran", taxpayer: { full_name: "WP Aktif", nik: "9999999999999999" } })));
  expect(view.getNumberOfPages()).toBe(1);
  const buf = Buffer.from(view.output("arraybuffer"));
  expect(buf.slice(0, 4).toString()).toBe("%PDF");
});
