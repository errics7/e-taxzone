/**
 * Gaya bersama PDF simulasi (E-Bupot dan E-Faktur) agar mengikuti tampilan master template .docx:
 * logo + "e-TAXZONE POLINEMA", bar judul bagian biru tua, header tabel abu-abu, lencana kuning, watermark diagonal.
 * Warna diambil dari template (1E3A8A, D9D9D9, FFD500, 1D4ED8, E8A800).
 */
import { LOGO_PNG } from "./pdfLogo";

export const NAVY = [30, 58, 138];
export const GRAY = [217, 217, 217];
export const YELLOW = [255, 213, 0];
export const BLUE = [29, 78, 216];
export const GOLD = [232, 168, 0];
export const WATERMARK = "SIMULASI — BUKAN DOKUMEN PAJAK RESMI";

const font = (pdf, size, bold) => { pdf.setFont("helvetica", bold ? "bold" : "normal"); pdf.setFontSize(size); };

export const drawBrand = (pdf, x, y) => {
  try { pdf.addImage(LOGO_PNG, "PNG", x, y, 16, 16); } catch (e) { /* logo opsional */ }
  font(pdf, 12, true); pdf.setTextColor(...BLUE); pdf.text("e-TAXZONE", x + 19, y + 7);
  pdf.setTextColor(...GOLD); pdf.text("POLINEMA", x + 19, y + 13); pdf.setTextColor(0);
};

export const drawBadge = (pdf, x, y, w, h, text, sub) => {
  pdf.setFillColor(...YELLOW); pdf.setDrawColor(...YELLOW); pdf.roundedRect(x, y, w, h, 1.5, 1.5, "F");
  font(pdf, 13, true); pdf.setTextColor(0); pdf.text(text, x + w / 2, y + (sub ? h / 2 : h / 2 + 1.5), { align: "center" });
  if (sub) { font(pdf, 6.5, false); pdf.text(sub, x + w / 2, y + h / 2 + 4.5, { align: "center" }); }
  pdf.setDrawColor(0);
};

export const navyBar = (pdf, x, y, w, h, text) => {
  pdf.setFillColor(...NAVY); pdf.rect(x, y, w, h, "F");
  font(pdf, 8.5, true); pdf.setTextColor(255); pdf.text(text, x + 1.5, y + h - 1.8); pdf.setTextColor(0);
};

/** Watermark diagonal tipis di tengah halaman (semua halaman), seperti template. */
export const drawWatermark = (pdf, page) => {
  pdf.setPage(page);
  pdf.saveGraphicsState();
  pdf.setGState(new pdf.GState({ opacity: 0.09 }));
  font(pdf, 23, true); pdf.setTextColor(90); pdf.text(WATERMARK, 105, 165, { align: "center", angle: 40 });
  pdf.restoreGraphicsState(); pdf.setTextColor(0);
};
