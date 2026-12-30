/**
 * PDF Faktur Pajak (SIMULASI) untuk Keluaran & Masukan, mengikuti "FakturKeluaran/FakturMasukan-Master-Template-E-TaxZone-Polinema.docx"
 * dan contoh faktur Coretax. Dibuat dari data faktur tersimpan (tanpa data dummy). Tata letak digambar ulang dengan jsPDF karena
 * .docx tidak dapat diubah ke PDF di browser; saat backend tersedia, sumber PDF cukup diganti (isi template .docx lalu konversi).
 *
 * Peran pihak (mengikuti Coretax): blok "Pengusaha Kena Pajak" = PENJUAL, blok "Pembeli" = PEMBELI.
 *  - Keluaran: PKP = Wajib Pajak aktif (profil), Pembeli = isian form.
 *  - Masukan : PKP = Penjual (isian form), Pembeli = Wajib Pajak aktif (profil).
 * Tidak ada QR code, tanda tangan elektronik, atau pernyataan "telah dilaporkan ke DJP" yang dipalsukan.
 */
import jsPDF from "jspdf";
import { docToForm, getCalc } from "./pajak-keluaran/keluaranFormLogic";
import { keluaranMaster } from "./pajak-keluaran/keluaranMaster";
import { normalizeNomor } from "./pajak-keluaran/nomorFaktur";
import { drawBrand, drawBadge, navyBar, drawWatermark, GRAY } from "../pdfTheme";

const BULAN_LONG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export const money = (v) => Number(v || 0).toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const qty = (v) => Number(v || 0).toLocaleString("id-ID", { maximumFractionDigits: 2 });
export const tanggalPanjang = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); return m ? `${m[3]} ${BULAN_LONG[Number(m[2]) - 1]} ${m[1]}` : "-"; };
export const fakturPdfName = (doc, kind) => `Faktur-Pajak-${kind === "masukan" ? "Masukan" : "Keluaran"}_${normalizeNomor(doc.nomorFaktur) || doc.id}.pdf`;

/** Pihak dari data faktur + profil Wajib Pajak aktif. Field yang tidak tersedia dibiarkan kosong (ditulis "-"). */
export const resolveParties = (doc, kind, taxpayer) => {
  const f = docToForm(doc, kind);
  const alamat = keluaranMaster.getAddresses(taxpayer).items.find((a) => a.value === doc.alamatId);
  const wp = { nama: (taxpayer && taxpayer.full_name) || "", npwp: (taxpayer && taxpayer.nik) || "", alamat: (alamat && alamat.label) || "" };
  const lawan = { nama: f.pembeli.nama, npwp: f.pembeli.tin, alamat: f.pembeli.alamat, email: f.pembeli.email };
  return kind === "masukan" ? { pkp: lawan, pembeli: { ...wp, email: "" } } : { pkp: wp, pembeli: lawan };
};

export const buildFakturPdf = (doc, { kind = "keluaran", taxpayer = null } = {}) => {
  const f = docToForm(doc, kind);
  const calc = getCalc(f);
  const { pkp, pembeli } = resolveParties(doc, kind, taxpayer);
  const nomor = normalizeNomor(doc.nomorFaktur) || "-";
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const W = 210; const L = 14; const R = 196; let y = 0;
  const t = (s, x, size = 9, bold = false, opt) => { pdf.setFont("helvetica", bold ? "bold" : "normal"); pdf.setFontSize(size); pdf.text(String(s), x, y, opt); };
  const wrap = (s, w, size = 9, bold = false) => { pdf.setFont("helvetica", bold ? "bold" : "normal"); pdf.setFontSize(size); return pdf.splitTextToSize(String(s || "-"), w); };
  const header = () => { pdf.setTextColor(120); y = 8; t(`e-TAXZONE POLINEMA  |  FAKTUR PAJAK  |  ${nomor}`, L, 7); pdf.setTextColor(0); y = 16; };
  header();

  drawBrand(pdf, L, 10); y = 16; t("FAKTUR PAJAK", 100, 15, true, { align: "center" });
  drawBadge(pdf, R - 38, 9, 38, 16, "SIMULASI", "bukan dokumen pajak resmi");
  y = 30;
  const top = wrap(`Nama: ${pkp.nama || "-"}\nAlamat: ${pkp.alamat || "-"}`, 84, 8); const yTop = y;
  top.forEach((ln, i) => { y = yTop + i * 3.6; t(ln, 112, 8); }); y = yTop + top.length * 3.6 + 3;

  // Kotak isi
  const boxTop = y; pdf.setDrawColor(60); pdf.setLineWidth(0.3);
  const rule = () => { pdf.line(L, y, R, y); };
  const section = (title, rows) => {
    rule(); navyBar(pdf, L, y, R - L, 6, title); pdf.setTextColor(0); y += 6;
    y += 1;
    rows.forEach(([k, v]) => { const ls = wrap(`${k} : ${v || "-"}`, R - L - 6, 9); ls.forEach((ln) => { y += 4.4; t(ln, L + 2, 9); }); });
    y += 4;
  };
  y += 5; t(`Kode dan Nomor Seri Faktur Pajak: ${nomor}`, L + 2, 9); y += 3;
  if (doc.referensi) { y += 4.4; t(`Referensi Faktur : ${doc.referensi}`, L + 2, 9); y += 1; }
  section("Pengusaha Kena Pajak:", [["Nama", pkp.nama], ["Alamat", pkp.alamat], ["NPWP", pkp.npwp]]);
  section("Pembeli Barang Kena Pajak/Penerima Jasa Kena Pajak:", [["Nama", pembeli.nama], ["Alamat", pembeli.alamat], ["NPWP", pembeli.npwp], ["NIK", "-"], ["Nomor Paspor", "-"], ["Identitas Lain", "-"], ["Email", pembeli.email]]);

  // Tabel barang/jasa
  const cNo = L; const cKode = L + 12; const cNama = L + 36; const cHarga = R - 2;
  rule(); pdf.setFillColor(...GRAY); pdf.rect(L, y, R - L, 13, "F"); pdf.setDrawColor(60); y += 5; t("No", cNo + 2, 8, true); t("Kode Barang/ Jasa", cKode + 1, 8, true); t("Nama Barang Kena Pajak / Jasa Kena Pajak", cNama + 16, 8, true);
  t("Harga Jual / Penggantian /", cHarga, 8, true, { align: "right" }); y += 3.6; t("Uang Muka / Termin (Rp)", cHarga, 8, true, { align: "right" }); y += 2.5; rule();
  f.items.forEach((it, i) => {
    const l = calc.lines[i];
    const lines = [it.nama, `Rp ${money(it.hargaSatuan)} x ${qty(it.kuantitas)} ${it.satuan || ""}`.trim(), `Potongan Harga = Rp ${money(l.diskon)}`, `PPnBM (${money(it.tarifPpnbm || 0)}%) = Rp ${money(l.ppnbm)}`]
      .flatMap((s) => wrap(s, cHarga - cNama - 34, 8.5));
    if (y + lines.length * 3.8 + 8 > 255) { pdf.addPage(); header(); }
    y += 5; t(String(i + 1), cNo + 4, 8.5, false, { align: "center" }); t(it.kodeItem || "-", cKode + 2, 8.5);
    lines.forEach((ln, k) => { if (k) y += 3.8; t(ln, cNama + 16, 8.5); });
    t(money(l.bruto), cHarga, 8.5, false, { align: "right" }); y += 3; rule();
  });
  // Ringkasan nilai (angka dari data tersimpan). "Dasar Pengenaan Pajak" = DPP Nilai Lain, mengikuti contoh Coretax.
  const sumBruto = calc.lines.reduce((a, l) => a + (l.bruto || 0), 0);
  [["Harga Jual / Penggantian / Uang Muka / Termin", sumBruto], ["Dikurangi Potongan Harga", calc.totalDiskon], ["Dikurangi Uang Muka yang telah diterima", 0],
    ["Dasar Pengenaan Pajak", calc.totalDppNilaiLain ?? calc.totalDpp], ["Jumlah PPN (Pajak Pertambahan Nilai)", calc.totalPpn], ["Jumlah PPnBM (Pajak Penjualan atas Barang Mewah)", calc.totalPpnbm]].forEach(([k, v]) => {
    if (y + 12 > 255) { pdf.addPage(); header(); }
    y += 5.5; t(k, L + 2, 9); t(money(v), cHarga, 9, false, { align: "right" }); y += 2; rule();
  });
  pdf.line(L, boxTop, L, y); pdf.line(R, boxTop, R, y); pdf.line(L, boxTop, R, boxTop);

  // Penutup (tanpa QR / TTD palsu)
  y += 5; wrap("Dokumen ini adalah faktur pajak SIMULASI E-TaxZone Polinema untuk pembelajaran. Dokumen ini tidak ditandatangani secara elektronik dan tidak dilaporkan ke Direktorat Jenderal Pajak.", R - L, 7.5).forEach((ln) => { t(ln, L, 7.5); y += 3.2; });
  y += 4; pdf.setDrawColor(150); pdf.setLineDashPattern([1.2, 1.2], 0);
  pdf.rect(L, y, 28, 28); pdf.setLineDashPattern([], 0); pdf.setTextColor(120);
  wrap("(area QR Code — tidak tersedia pada simulasi)", 24, 6.5).forEach((ln, i) => { const yy = y + 12 + i * 2.8; pdf.setFont("helvetica", "normal"); pdf.setFontSize(6.5); pdf.text(ln, L + 2, yy); });
  pdf.setTextColor(0);
  const signer = (doc.riwayat || []).filter((h) => h.ke === "APPROVED").map((h) => h.oleh).pop();
  const yb = y; y = yb + 4; t(tanggalPanjang(doc.tanggalFaktur), R, 9, false, { align: "right" });
  y = yb + 16; t(kind === "keluaran" ? "Disetujui pada simulasi E-TaxZone" : "Faktur masukan simulasi (tidak ditandatangani)", R, 8, false, { align: "right" });
  if (kind === "keluaran" && signer) { y += 5; t(signer, R, 9, true, { align: "right" }); }
  y = yb + 32; t(`(Referensi: ${doc.referensi || "-"})`, L, 7.5);

  const pages = pdf.getNumberOfPages();
  for (let p = 1; p <= pages; p += 1) { drawWatermark(pdf, p); pdf.setPage(p); pdf.setTextColor(120); pdf.setFont("helvetica", "normal"); pdf.setFontSize(7); pdf.text("SIMULASI — dokumen contoh E-TaxZone Polinema, bukan dokumen pajak resmi", L, 290); pdf.text(`Halaman ${p} dari ${pages}`, R, 290, { align: "right" }); }
  return pdf;
};

export const downloadFakturPdf = (doc, opts) => buildFakturPdf(doc, opts).save(fakturPdfName(doc, opts && opts.kind));
