/**
 * Dokumen Bukti Potong (.docx) BPPU/BP21/BPA1: isi template resmi "*-Master-Template-E-TaxZone-Polinema.docx"
 * (hanya mengganti {{placeholder}} dengan data dokumen tersimpan). Data yang belum tersedia dicetak "-"; QR code dikosongkan.
 * ctx = { pemotong: { npwp, nama, nitku } } dari profil Wajib Pajak aktif.
 */
import { FACILITY_OPTIONS } from "./bpuConstants";
import { calculateBpa1 } from "./bpa1/bpa1CalculationService";
import { BPA1_FACILITY_OPTIONS, BPA1_JENIS_PEMOTONGAN_OPTIONS } from "./bpa1/bpa1Constants";
import { dash, rp, pct, tgl, masa, label } from "./buktiPotongPdf";
import { buildPdfBlob } from "../docxTemplate";

const BULAN_LONG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const tglAtauAsli = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || "") ? tgl(v) : dash(v));
const num = (v) => (v === null || v === undefined || Number.isNaN(v) ? "-" : rp(v));
const common = (d, ctx) => {
  const p = (ctx && ctx.pemotong) || {};
  return {
    nomor_bukti_potong: dash(d.nomorPemotongan), status_bukti_potong: dash(d.status), tanggal_penerbitan: tglAtauAsli(d.tanggalPenerbitan),
    nama_penandatangan: dash(d.namaPenandatangan), npwp_pemotong: dash(p.npwp), nama_pemotong: dash(p.nama), nitku_pemotong: dash(p.nitku), qr_code: "",
  };
};
const yt = (v) => (v === "YA" ? "Ya" : v === "TIDAK" ? "Tidak" : dash(v));

export const bppuDocxData = (d, ctx) => {
  const f = d.form || {};
  return {
    ...common(d, ctx), masa_pajak: masa(f.masaPajak, f.tahun), sifat_pajak: dash(f.sifatPajak),
    npwp_penerima: dash(f.nomorIdentitasWp), nama_penerima: dash(f.nama), nitku_penerima: dash(f.nitkuPenerima),
    jenis_fasilitas: label(FACILITY_OPTIONS, f.fasilitas), jenis_pph: dash(f.jenisPajak), kode_objek_pajak: dash(f.kodeObjekPajak), nama_objek_pajak: dash(f.namaObjekPajak),
    dpp: num(f.dpp), tarif: pct(f.tarif), nilai_pph: num(f.pph), jenis_dokumen: dash(f.jenisDokumen), tanggal_dokumen: tgl(f.tanggalDokumen), nomor_dokumen: dash(f.nomorDokumen),
    pembayaran_pph_instansi: dash(f.pembayaranPphInstansi), nomor_sp2d: dash(f.nomorSp2d),
  };
};

export const bp21DocxData = (d, ctx) => {
  const f = d.form || {};
  const dppRp = f.bruto != null && f.dpp != null ? (f.bruto * f.dpp) / 100 : null;
  const fas = f.fasilitas === "OTHER" ? "Fasilitas Lainnya" : f.fasilitas === "DTP" ? "PPh Ditanggung Pemerintah (DTP)" : f.fasilitas === "SKB" ? "SKB" : f.fasilitas === "NONE" ? "Tanpa Fasilitas" : f.fasilitas;
  return {
    ...common(d, ctx), masa_pajak: masa(f.masaPajak, f.tahun), sifat_pemotongan: dash(f.sifatPajak),
    npwp_penerima: dash(f.nomorIdentitasWp), nama_penerima: dash(f.nama), nitku_penerima: dash(f.nitkuPenerima),
    jenis_fasilitas: dash(fas), kode_objek_pajak: dash(f.kodeObjekPajak), nama_objek_pajak: dash(f.namaObjekPajak),
    penghasilan_bruto: num(f.bruto), dpp: num(dppRp), tarif: pct(f.tarif), nilai_pph_dipotong: num(f.pph),
    jenis_dokumen: dash(f.jenisDokumen), tanggal_dokumen: tgl(f.tanggalDokumen), nomor_dokumen: dash(f.nomorDokumen),
    pembayaran_sebelumnya: false, // aturan blok belum dikonfirmasi & datanya belum tersedia -> blok tidak dicetak
  };
};

export const bpa1DocxData = (d, ctx) => {
  const f = d.form || {}; const k = calculateBpa1(f);
  const periode = f.masaPajakAwal ? `${BULAN_LONG[f.masaPajakAwal - 1]} ${f.tahunAwal || ""} s.d. ${masa(f.masaPajakAkhir, f.tahunAkhir)}` : "-";
  return {
    ...common(d, ctx), periode_penghasilan: periode, sifat_pemotongan: "-",
    npwp_penerima: dash(f.nomorIdentitasWp), nama_penerima: dash(f.nama), alamat_penerima: dash(f.alamat), jenis_kelamin: dash(f.jenisKelamin), status_ptkp: dash(f.statusPtkp),
    posisi: dash(f.jabatan), pegawai_asing: yt(f.pegawaiAsing), nomor_paspor: dash(f.nomorPaspor), kode_negara: dash(f.negara), multi_pemberi_kerja: yt(f.bekerjaLebihSatu),
    kode_objek_pajak: dash(f.kodeObjekPajak), objek_pajak: dash(f.namaObjekPajak), jenis_pemotongan: label(BPA1_JENIS_PEMOTONGAN_OPTIONS, f.jenisPemotongan),
    fasilitas_masa_terakhir: label(BPA1_FACILITY_OPTIONS, f.fasilitas),
    u01_gaji_pensiun: num(f.gajiPensiun), u02_tunjangan_pph: num(f.tunjanganPph), u03_tunjangan_lainnya: num(f.tunjanganLain), u04_honorarium: num(f.honorarium),
    u05_premi_asuransi: num(f.premiAsuransi), u06_natura: num(f.natura), u07_tantiem_bonus: num(f.tantiem), u08_jumlah_bruto: num(k.jumlahBruto),
    u09_biaya_jabatan: num(k.biayaJabatan), u10_iuran_pensiun: num(f.iuranPensiun), u11_zakat: num(f.zakat), u12_jumlah_pengurang: num(k.jumlahPengurang),
    u13_neto: num(k.jumlahNeto), u14_neto_sebelumnya: "-", u15_neto_setahun: num(k.netoSetahun), u16_ptkp: num(k.ptkp), u17_pkp: num(k.pkp),
    u18_pph_atas_pkp: num(k.pphAtasPkp), u19_pph_terutang: num(k.pphTerutang), u20_pph_sebelumnya: num(f.pphDipotongSebelumnya), u21_pph_bukti_ini: num(k.pphTerutangIni),
    u22_pph_dipotong: num(f.pphDitanggungPemerintah), u23_pph_kurang_lebih: num(k.pphKurangLebih),
  };
};

export const DOCX_DATA = { bppu: bppuDocxData, bp21: bp21DocxData, bpa1: bpa1DocxData };
export const bupotDocxName = (kind, d) => `Bukti-Potong-${kind.toUpperCase()}_${String(d.nomorPemotongan || d.id).replace(/[^A-Za-z0-9._-]/g, "")}.pdf`;
export const buildBupotDocFile = async (kind, d, ctx) => ({ blob: await buildPdfBlob(kind, DOCX_DATA[kind](d, ctx)), filename: bupotDocxName(kind, d) });
