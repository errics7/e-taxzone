/**
 * PDF Bukti Potong (SIMULASI) BPPU, BP21, BPA1 — mengikuti "*-Master-Template-E-TaxZone-Polinema.docx".
 * Unduhan resmi aplikasi = isi template .docx lalu dirender ke PDF (buktiPotongDocx.js + docxToPdf.js); builder jsPDF di berkas ini
 * hanya cadangan/uji. Saat backend tersedia, sumber PDF cukup diganti (isi template .docx lalu konversi di server).
 *
 * Kolom yang datanya belum tersedia dicetak "-" (tidak dikarang): sifat pemotongan BP21/BPA1, penghasilan neto
 * sebelumnya BPA1 (menunggu Get Data), tanggal penerbitan, penandatangan, NITKU pemotong, blok "pembayaran sebelumnya" BP21
 * (aturan belum dikonfirmasi -> blok tidak dicetak). Tidak ada QR code / tanda tangan elektronik palsu.
 * ctx = { pemotong: { npwp, nama, nitku } } (opsional; dari profil Wajib Pajak aktif).
 */
import jsPDF from "jspdf";
import { BULAN, FACILITY_OPTIONS, canDownload } from "./bpuConstants";
import { drawBrand, drawBadge, navyBar, drawWatermark, GRAY } from "../pdfTheme";
import { ServiceError, ERROR_CODES } from "./ebupotErrors";
import { calculateBpa1 } from "./bpa1/bpa1CalculationService";
import { BPA1_FACILITY_OPTIONS, BPA1_JENIS_PEMOTONGAN_OPTIONS } from "./bpa1/bpa1Constants";

export const dash = (v) => (v === null || v === undefined || String(v).trim() === "" ? "-" : String(v));
export const rp = (v) => (v === null || v === undefined || Number.isNaN(v) ? "-" : Number(v).toLocaleString("id-ID", { maximumFractionDigits: 2 }));
export const pct = (v) => (v === null || v === undefined ? "-" : `${String(v).replace(".", ",")}`);
const BULAN_LONG = BULAN;
export const tgl = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); return m ? `${m[3]} ${BULAN_LONG[Number(m[2]) - 1]} ${m[1]}` : "-"; };
export const masa = (m, y) => (m ? `${BULAN_LONG[m - 1]} ${y || ""}`.trim() : "-");
export const label = (opts, v) => { const o = opts.find((x) => x.value === v); return o ? o.label : dash(v); };
const SIM_PERNYATAAN = "Dokumen ini adalah bukti pemotongan SIMULASI E-TaxZone Polinema untuk pembelajaran. Tidak ditandatangani secara elektronik dan bukan dokumen pajak resmi.";

/** Kanvas sederhana bergaya template: kotak, baris label : nilai, tabel. */
const makeCanvas = ({ nomor, kode, judul }) => {
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const L = 12; const R = 198; const W = R - L; let y = 0;
  const font = (size, bold) => { pdf.setFont("helvetica", bold ? "bold" : "normal"); pdf.setFontSize(size); };
  const lines = (s, w, size, bold) => { font(size, bold); return pdf.splitTextToSize(String(s ?? "-"), w); };
  const ensure = (h) => { if (y + h > 280) { pdf.addPage(); y = 14; } };
  const c = {
    pdf,
    header() {
      y = 12; drawBrand(pdf, L, y);
      const t = lines(judul, 108, 9.5, true); font(9.5, true);
      t.forEach((ln, i) => pdf.text(ln, 104, y + 6 + i * 4.6 - (t.length - 1) * 2.3, { align: "center" }));
      drawBadge(pdf, R - 32, y, 32, 16, kode);
      y += 22;
    },
    infoRow(cells) { // [{h, v}]
      const w = W / cells.length; const hgt = 16; ensure(hgt);
      cells.forEach((cell, i) => {
        const x = L + i * w; pdf.setFillColor(...GRAY); pdf.rect(x, y, w, 7, "FD"); pdf.rect(x, y + 7, w, hgt - 7); font(6.5, true); pdf.text(lines(cell.h, w - 3, 6.5, true), x + w / 2, y + 3, { align: "center" });
        font(8.5, false); pdf.text(lines(cell.v, w - 3, 8.5, false).slice(0, 2), x + w / 2, y + 12, { align: "center" });
      });
      y += hgt + 3;
    },
    section(title) { ensure(14); navyBar(pdf, L, y, W, 6, title); y += 8; },
    row(code, lab, val, labW = 78) {
      const vl = lines(val, W - labW - 16, 8.5, false); const ll = lines(lab, labW, 8.5, false); const n = Math.max(vl.length, ll.length); ensure(n * 4.2 + 1);
      font(8.5, false); pdf.text(code || "", L + 1, y + 3); pdf.text(ll, L + 12, y + 3); pdf.text(":", L + 12 + labW + 1, y + 3); pdf.text(vl, L + 12 + labW + 5, y + 3);
      y += n * 4.2 + 1;
    },
    table(heads, widths, rows, aligns = []) { // widths dalam mm
      const total = widths.reduce((a, b) => a + b, 0); const k = W / total; const ws = widths.map((w) => w * k);
      const draw = (cells, bold, fill) => {
        const ls = cells.map((cell, i) => lines(cell, ws[i] - 3, 7.5, bold)); const hgt = Math.max(...ls.map((l) => l.length)) * 3.6 + 2.4; ensure(hgt);
        let x = L; cells.forEach((_, i) => {
          if (fill) { pdf.setFillColor(...GRAY); pdf.rect(x, y, ws[i], hgt, "FD"); } else pdf.rect(x, y, ws[i], hgt);
          font(7.5, bold); const right = aligns[i] === "r";
          ls[i].forEach((ln, j) => pdf.text(ln, right ? x + ws[i] - 1.5 : x + 1.5, y + 3.6 + j * 3.6, right ? { align: "right" } : undefined));
          x += ws[i];
        }); y += hgt;
      };
      draw(heads, true, true); rows.forEach((r) => draw(r, r.__bold || false, false)); y += 3;
    },
    note(text) { const ls = lines(text, W, 8, false); ensure(ls.length * 4 + 2); font(8, false); pdf.text(ls, L, y + 3); y += ls.length * 4 + 3; },
    qrBox() { ensure(34); pdf.setLineDashPattern([1.5, 1.5], 0); pdf.rect(L, y, 28, 28); pdf.setLineDashPattern([], 0); font(6.5); pdf.setTextColor(110); pdf.text(lines("(area QR Code — tidak tersedia pada simulasi)", 24, 6.5, false), L + 2, y + 12); pdf.setTextColor(0); y += 32; },
    footer() {
      const n = pdf.getNumberOfPages();
      for (let i = 1; i <= n; i += 1) { drawWatermark(pdf, i); pdf.setPage(i); pdf.setTextColor(120); font(7); pdf.text("SIMULASI — dokumen contoh E-TaxZone Polinema, bukan dokumen pajak resmi", L, 291); pdf.text(`Halaman ${i} dari ${n}`, R, 291, { align: "right" }); }
    },
  };
  return c;
};

const pemotongBlock = (c, d, ctx) => {
  const p = (ctx && ctx.pemotong) || {};
  c.section("C. IDENTITAS PEMOTONG PPh");
  c.row("C.1", "NPWP / NIK", dash(p.npwp));
  c.row("C.2", "NITKU atau Nomor Identitas Subunit Organisasi", dash(p.nitku));
  c.row("C.3", "Nama Pemotong", dash(p.nama));
  c.row("C.4", "Tanggal", dash(d.tanggalPenerbitan));
  c.row("C.5", "Nama Penandatangan", dash(d.namaPenandatangan));
  c.row("C.6", "Pernyataan", SIM_PERNYATAAN);
  c.qrBox();
};

const head = (c, d, extra) => { c.header(); c.infoRow(extra); };
const nomorOf = (d) => d.nomorPemotongan || "-";

export const buildBppuPdf = (d, ctx) => {
  const f = d.form || {};
  const c = makeCanvas({ nomor: nomorOf(d), kode: "BPPU", judul: "BUKTI PEMOTONGAN DAN/ATAU PEMUNGUTAN UNIFIKASI BERFORMAT STANDAR" });
  head(c, d, [{ h: "NOMOR", v: nomorOf(d) }, { h: "MASA PAJAK", v: masa(f.masaPajak, f.tahun) }, { h: "SIFAT PEMOTONGAN DAN/ATAU PEMUNGUTAN PPH", v: dash(f.sifatPajak) }, { h: "STATUS BUKTI PEMOTONGAN / PEMUNGUTAN", v: dash(d.status) }]);
  c.section("A. IDENTITAS WAJIB PAJAK YANG DIPOTONG DAN/ATAU DIPUNGUT PPH ATAU PENERIMA PENGHASILAN");
  c.row("A.1", "NPWP / NIK", dash(f.nomorIdentitasWp)); c.row("A.2", "NAMA", dash(f.nama)); c.row("A.3", "NOMOR IDENTITAS TEMPAT KEGIATAN USAHA (NITKU)", dash(f.nitkuPenerima));
  c.section("B. PEMOTONGAN DAN/ATAU PEMUNGUTAN PPH");
  c.row("B.1", "Jenis Fasilitas", label(FACILITY_OPTIONS, f.fasilitas)); c.row("B.2", "Jenis PPh", dash(f.jenisPajak));
  c.table(["Kode Objek Pajak (B.3)", "Objek Pajak (B.4)", "DPP (Rp) (B.5)", "Tarif (%) (B.6)", "Pajak Penghasilan (Rp) (B.7)"], [28, 60, 32, 20, 40],
    [[dash(f.kodeObjekPajak), dash(f.namaObjekPajak), rp(f.dpp), pct(f.tarif), rp(f.pph)]], ["l", "l", "r", "r", "r"]);
  c.row("B.8", "Dokumen Dasar — Jenis Dokumen", dash(f.jenisDokumen)); c.row("", "Tanggal", tgl(f.tanggalDokumen)); c.row("B.9", "Nomor Dokumen", dash(f.nomorDokumen));
  c.row("B.10", "Untuk Instansi Pemerintah, Pembayaran PPh Menggunakan", dash(f.pembayaranPphInstansi)); c.row("B.11", "Nomor SP2D", dash(f.nomorSp2d));
  pemotongBlock(c, d, ctx); c.footer(); return c.pdf;
};

export const buildBp21Pdf = (d, ctx) => {
  const f = d.form || {};
  const c = makeCanvas({ nomor: nomorOf(d), kode: "BP21", judul: "BUKTI PEMOTONGAN PAJAK PENGHASILAN PASAL 21 YANG TIDAK BERSIFAT FINAL DAN PAJAK PENGHASILAN PASAL 21 YANG BERSIFAT FINAL" });
  head(c, d, [{ h: "NOMOR", v: nomorOf(d) }, { h: "MASA PAJAK", v: masa(f.masaPajak, f.tahun) }, { h: "SIFAT PEMOTONGAN", v: dash(f.sifatPajak) }, { h: "STATUS BUKTI PEMOTONGAN", v: dash(d.status) }]);
  c.section("A. IDENTITAS PENERIMA PENGHASILAN");
  c.row("A.1", "NPWP / NIK", dash(f.nomorIdentitasWp)); c.row("A.2", "NAMA", dash(f.nama)); c.row("A.3", "NITKU", dash(f.nitkuPenerima));
  c.section("B. PENGHASILAN YANG DIPOTONG");
  c.row("B.1", "Jenis Fasilitas", dash(f.fasilitas === "OTHER" ? "Fasilitas Lainnya" : f.fasilitas === "DTP" ? "PPh Ditanggung Pemerintah (DTP)" : f.fasilitas === "SKB" ? "SKB" : f.fasilitas === "NONE" ? "Tanpa Fasilitas" : f.fasilitas));
  const dppRp = f.bruto != null && f.dpp != null ? (f.bruto * f.dpp) / 100 : null;
  c.table(["Kode Objek Pajak (B.2)", "Objek Pajak (B.3)", "Penghasilan Bruto (Rp) (B.4)", "DPP (Rp) (B.5)", "Tarif (%) (B.6)", "PPh Dipotong (Rp) (B.7)"], [24, 48, 30, 28, 16, 30],
    [[dash(f.kodeObjekPajak), dash(f.namaObjekPajak), rp(f.bruto), rp(dppRp), pct(f.tarif), rp(f.pph)]], ["l", "l", "r", "r", "r", "r"]);
  c.row("B.8", "Dokumen Referensi — Jenis Dokumen", dash(f.jenisDokumen)); c.row("", "Tanggal", tgl(f.tanggalDokumen)); c.row("B.9", "Nomor Dokumen", dash(f.nomorDokumen));
  pemotongBlock(c, d, ctx); c.footer(); return c.pdf;
};

export const buildBpa1Pdf = (d, ctx) => {
  const f = d.form || {}; const k = calculateBpa1(f);
  const c = makeCanvas({ nomor: nomorOf(d), kode: "BPA1", judul: "BUKTI PEMOTONGAN PAJAK PENGHASILAN PASAL 21 BAGI PEGAWAI TETAP ATAU PENSIUNAN YANG MENERIMA UANG TERKAIT PENSIUN SECARA BERKALA" });
  const periode = f.masaPajakAwal ? `${BULAN_LONG[f.masaPajakAwal - 1]} ${f.tahunAwal || ""} s.d. ${masa(f.masaPajakAkhir, f.tahunAkhir)}` : "-";
  head(c, d, [{ h: "NOMOR BUKTI PEMOTONGAN", v: nomorOf(d) }, { h: "PERIODE PENGHASILAN", v: periode }, { h: "SIFAT PEMOTONGAN", v: "-" }, { h: "STATUS BUKTI PEMOTONGAN", v: dash(d.status) }]);
  const yt = (v) => (v === "YA" ? "Ya" : v === "TIDAK" ? "Tidak" : dash(v));
  c.section("A. IDENTITAS PENERIMA PENGHASILAN");
  c.row("A.1", "NIK/NPWP", dash(f.nomorIdentitasWp)); c.row("A.2", "Nama", dash(f.nama)); c.row("A.3", "Alamat", dash(f.alamat));
  c.row("A.4", "Jenis Kelamin", dash(f.jenisKelamin)); c.row("A.5", "Status PTKP", dash(f.statusPtkp)); c.row("A.6", "Posisi", dash(f.jabatan));
  c.row("A.7", "Pegawai Asing", yt(f.pegawaiAsing)); c.row("A.8", "Nomor Paspor", dash(f.nomorPaspor)); c.row("A.9", "Kode Negara", dash(f.negara));
  c.row("A.10", "Bekerja di Lebih dari Satu Pemberi Kerja", yt(f.bekerjaLebihSatu));
  c.section("B. RINCIAN PENGHASILAN DAN PENGHITUNGAN PPh PASAL 21");
  c.row("B.1.1", "Kode Objek Pajak", dash(f.kodeObjekPajak)); c.row("B.1.2", "Objek Pajak", dash(f.namaObjekPajak)); c.row("B.2", "Jenis Pemotongan", label(BPA1_JENIS_PEMOTONGAN_OPTIONS, f.jenisPemotongan));
  const n = (v) => rp(v === null || v === undefined ? null : v);
  const R = (no, u, v, bold) => { const r = [no, u, n(v)]; r.__bold = !!bold; return r; };
  const rows = [
    ["I", "PENGHASILAN BRUTO", ""], R(1, "Gaji/Pensiun atau THT/JHT", f.gajiPensiun), R(2, "Tunjangan PPh", f.tunjanganPph), R(3, "Tunjangan Lainnya, Uang Lembur dan Sebagainya", f.tunjanganLain),
    R(4, "Honorarium dan Imbalan Lain Sejenisnya", f.honorarium), R(5, "Premi Asuransi yang Dibayar Pemberi Kerja", f.premiAsuransi),
    R(6, "Penerimaan Dalam bentuk Natura dan Kenikmatan Lainnya yang Dikenakan Pemotongan PPh Pasal 21", f.natura), R(7, "Tantiem, Bonus, Gratifikasi, Jasa Produksi dan THR", f.tantiem),
    R(8, "Jumlah Penghasilan Bruto (1 s.d 7)", k.jumlahBruto, true),
    ["II", "PENGURANGAN PENGHASILAN BRUTO", ""], R(9, "Biaya Jabatan / Biaya Pensiun", k.biayaJabatan), R(10, "Iuran terkait Pensiun atau Hari Tua", f.iuranPensiun),
    R(11, "Zakat atau Sumbangan Keagamaan yang Bersifat Wajib yang Dibayarkan melalui Pemberi Kerja", f.zakat), R(12, "Jumlah Pengurangan (9 s.d 11)", k.jumlahPengurang, true),
    ["III", "PENGHITUNGAN PPh PASAL 21", ""], R(13, "Jumlah Penghasilan Neto (8 - 12)", k.jumlahNeto, true), R(14, "Penghasilan Neto dari Pemotongan Sebelumnya", null),
    R(15, "Jumlah Penghasilan Neto untuk Perhitungan PPh Pasal 21 (Setahun/Disetahunkan)", k.netoSetahun), R(16, "Penghasilan Tidak Kena Pajak", k.ptkp),
    R(17, "Penghasilan Kena Pajak Setahun / Disetahunkan (15 - 16)", k.pkp), R(18, "PPh Pasal 21 atas Penghasilan Kena Pajak Setahun/Disetahunkan", k.pphAtasPkp),
    R(19, "PPh Pasal 21 Terutang", k.pphTerutang), R(20, "PPh Pasal 21 Dipotong dari Bukti Pemotongan Sebelumnya", f.pphDipotongSebelumnya),
    R(21, "PPh Pasal 21 Terutang pada Bukti Pemotongan Ini (Dapat Dikreditkan Pada SPT Tahunan)", k.pphTerutangIni), R(22, "PPh Pasal 21 yang Telah Dipotong / Ditanggung Pemerintah", f.pphDitanggungPemerintah),
    R(23, "PPh Pasal 21 Kurang (Lebih) Dipotong pada Masa Pajak Desember / Masa Pajak Terakhir (21 - 22)", k.pphKurangLebih, true),
  ];
  c.table(["No", "Uraian", "Jumlah (Rp)"], [12, 128, 46], rows, ["l", "l", "r"]);
  c.row("B.6", "Jenis Fasilitas pada Masa Pajak Desember/Masa Pajak Terakhir", label(BPA1_FACILITY_OPTIONS, f.fasilitas), 90);
  if (k.partial) c.note("Catatan simulasi: perhitungan Gross Up belum tersedia, sehingga sebagian angka belum lengkap.");
  pemotongBlock(c, d, ctx); c.footer(); return c.pdf;
};

export const PDF_BUILDERS = { bppu: buildBppuPdf, bp21: buildBp21Pdf, bpa1: buildBpa1Pdf };
export const bupotPdfName = (kind, d) => `Bukti-Potong-${kind.toUpperCase()}_${String(d.nomorPemotongan || d.id).replace(/[^A-Za-z0-9._-]/g, "")}.pdf`;
/** Blob PDF untuk service.download (fallback frontend bila gateway backend belum tersedia). */
export const buildBupotFile = (kind, d, ctx) => ({ blob: PDF_BUILDERS[kind](d, ctx).output("blob"), filename: bupotPdfName(kind, d) });

/** Download: pakai gateway backend bila terhubung; bila BELUM terhubung, PDF dirender di frontend dari data dokumen tersimpan (simulasi). */
export const downloadWithFallback = async (kind, id, gateway, getDoc, ctx) => {
  try {
    if (!gateway || typeof gateway.download !== "function") throw new ServiceError("Endpoint \"download\" belum terhubung ke backend.", { code: ERROR_CODES.NOT_CONFIGURED, operation: "download" });
    return await gateway.download({ id });
  } catch (e) {
    if (!e || e.code !== ERROR_CODES.NOT_CONFIGURED) throw e;
    const d = await getDoc(id);
    if (!d) throw e; // dokumen tidak ada: laporkan kegagalan backend apa adanya
    if (!canDownload(d.status)) throw new ServiceError("Hanya dokumen yang sudah diterbitkan yang dapat diunduh.", { code: ERROR_CODES.VALIDATION, operation: "download" });
    const { buildBupotDocFile } = await import("./buktiPotongDocx"); // PDF dari template .docx
    return buildBupotDocFile(kind, d, ctx);
  }
};
