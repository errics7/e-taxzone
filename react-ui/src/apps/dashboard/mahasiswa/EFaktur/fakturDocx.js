/**
 * Faktur Pajak (PDF) Keluaran & Masukan: mengisi template resmi "FakturKeluaran/FakturMasukan-Master-Template-E-TaxZone-Polinema.docx".
 * Hanya {{placeholder}} yang diganti; tata letak/teks template tidak diubah. Data yang belum tersedia dicetak "-";
 * QR code & QR tanda tangan dikosongkan (tidak ada QR/TTE palsu). Peran pihak mengikuti Coretax (lihat fakturPdf.resolveParties).
 */
import { docToForm, getCalc } from "./pajak-keluaran/keluaranFormLogic";
import { normalizeNomor } from "./pajak-keluaran/nomorFaktur";
import { FIXED } from "./pajak-keluaran/keluaranConstants";
import { resolveParties, money, tanggalPanjang } from "./fakturPdf";
import { buildPdfBlob } from "../docxTemplate";
import { saveBlob } from "../EBupot/exportUtils";

const qty = (v) => Number(v || 0).toLocaleString("id-ID", { maximumFractionDigits: 2 });

export const fakturDocxData = (doc, { kind = "keluaran", taxpayer = null } = {}) => {
  const f = docToForm(doc, kind);
  const calc = getCalc(f);
  const { pkp, pembeli } = resolveParties(doc, kind, taxpayer);
  const signer = kind === "keluaran" ? (doc.riwayat || []).filter((h) => h.ke === "APPROVED").map((h) => h.oleh).pop() : "";
  const sumBruto = calc.lines.reduce((a, l) => a + (l.bruto || 0), 0);
  return {
    nomor_faktur: normalizeNomor(doc.nomorFaktur) || "-",
    ada_referensi: Boolean(doc.referensi), tipe_faktur: FIXED.tipeFaktur, referensi_faktur: doc.referensi || "", referensi_internal: doc.referensi || "",
    pkp_nama: pkp.nama, pkp_npwp: pkp.npwp, pkp_alamat: pkp.alamat, pkp_alamat_singkat: pkp.alamat, pkp_nitku: "",
    pembeli_nama: pembeli.nama, pembeli_npwp: pembeli.npwp, pembeli_alamat: pembeli.alamat, pembeli_email: pembeli.email,
    pembeli_nik: "", pembeli_paspor: "", pembeli_identitas_lain: "", pembeli_nitku: "",
    kota_faktur: "", tanggal_faktur: tanggalPanjang(doc.tanggalFaktur), penandatangan_nama: signer || "",
    items: f.items.map((it, i) => {
      const l = calc.lines[i];
      return {
        item_nomor: String(i + 1), item_kode: it.kodeItem || "", item_nama: it.nama, item_harga_satuan: money(it.hargaSatuan), item_kuantitas: qty(it.kuantitas), item_satuan: it.satuan || "",
        item_diskon: money(l.diskon), item_tarif_ppnbm: `${money(it.tarifPpnbm || 0)}%`, item_ppnbm: money(l.ppnbm), item_total_harga: money(l.bruto),
      };
    }),
    total_harga: money(sumBruto), total_diskon: money(calc.totalDiskon), total_uang_muka: money(0), total_dpp: money(calc.totalDppNilaiLain ?? calc.totalDpp),
    total_ppn: money(calc.totalPpn), total_ppnbm: money(calc.totalPpnbm), qr_code: "", qr_ttd: "",
  };
};

export const fakturDocName = (doc, kind) => `Faktur-Pajak-${kind === "masukan" ? "Masukan" : "Keluaran"}_${normalizeNomor(doc.nomorFaktur) || doc.id}.pdf`;

export const buildFakturPdfDoc = (doc, opts = {}) => buildPdfBlob(opts.kind || "keluaran", fakturDocxData(doc, opts));
export const downloadFakturPdfDoc = async (doc, opts = {}) => { saveBlob(await buildFakturPdfDoc(doc, opts), fakturDocName(doc, opts.kind)); };
