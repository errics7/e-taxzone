/** Faktur Pajak Masukan memakai pembuat PDF bersama (fakturPdf.js). Hanya faktur yang sudah dikreditkan yang boleh diunduh (dijaga service). */
import { buildFakturPdf, downloadFakturPdf, fakturPdfName } from "../fakturPdf";
import { downloadFakturPdfDoc } from "../fakturDocx";

export const buildMasukanPdf = (doc, taxpayer) => buildFakturPdf(doc, { kind: "masukan", taxpayer });
export const downloadMasukanPdf = (doc, taxpayer) => downloadFakturPdf(doc, { kind: "masukan", taxpayer });
export const pdfFileName = (doc) => fakturPdfName(doc, "masukan");
export const downloadMasukanDoc = (doc, taxpayer) => downloadFakturPdfDoc(doc, { kind: "masukan", taxpayer });
