/**
 * Logika murni form BP21 (tanpa React). Tidak ada tarif/rumus/master pajak di sini.
 */
import { calculateBp21, BP21_CALC_SOURCE } from "./bp21CalculationService";
import { getBp21FacilityRule } from "./data/bp21FacilityRules";
import { todayIso } from "../formatUtils";

export const emptyBp21Form = () => ({
  masaPajak: null, // 1..12 (disimpan terpisah dari tahun)
  tahun: null,
  status: "NORMAL",
  nomorIdentitasWp: "",
  nama: "",
  nitkuPenerima: "",
  statusPtkp: "",
  fasilitas: "",
  namaObjekPajakId: "",
  namaObjekPajak: "",
  jenisPajak: "",
  kodeObjekPajak: "",
  sifatPajak: "",
  bruto: null, // angka murni
  dpp: null, // persen
  tarif: null, // persen
  pph: null, // angka murni, dihitung sistem
  kap: "",
  jenisDokumen: "",
  nomorDokumen: "",
  tanggalDokumen: "",
  nitkuDokumen: "", // diisi backend nanti
});

export const getBp21EditableFields = (form) => getBp21FacilityRule(form.fasilitas).editable;

const withCalc = (form) => {
  const c = calculateBp21({ facility: form.fasilitas, objectId: form.namaObjekPajakId, bruto: form.bruto, dpp: form.dpp, tarif: form.tarif });
  return { ...form, pph: c.pph };
};

export const clearBp21Object = (form) => ({
  ...form, namaObjekPajakId: "", namaObjekPajak: "", jenisPajak: "", kodeObjekPajak: "", sifatPajak: "", kap: "",
});

/** Ganti fasilitas: objek, metadata turunan, DPP, Tarif, dan hasil hitung direset; Bruto (isian pengguna) tetap. */
export const applyBp21Facility = (form, facility) =>
  withCalc({ ...clearBp21Object({ ...form, fasilitas: facility }), dpp: null, tarif: null, pph: null });

/** Pilih Nama Objek Pajak: turunan ditimpa dari master (nilai yang tidak ada di master menjadi kosong, tidak dikarang). */
export const applyBp21Object = (form, item) => {
  if (!item) return withCalc({ ...clearBp21Object(form), dpp: null, tarif: null });
  return withCalc({
    ...form,
    namaObjekPajakId: item.id,
    namaObjekPajak: item.name,
    jenisPajak: item.jenisPajak ?? "",
    kodeObjekPajak: item.kodeObjekPajak ?? "",
    sifatPajak: item.sifatPajak ?? "",
    kap: item.kap ?? "",
    dpp: getBp21EditableFields(form).dpp ? form.dpp : (item.dpp ?? null),
    tarif: getBp21EditableFields(form).tarif ? form.tarif : (item.tarif ?? null),
  });
};

export const setBp21Bruto = (form, bruto) => (getBp21EditableFields(form).bruto ? withCalc({ ...form, bruto }) : form);
export const setBp21Dpp = (form, dpp) => (getBp21EditableFields(form).dpp ? withCalc({ ...form, dpp }) : form);
export const setBp21Tarif = (form, tarif) => (getBp21EditableFields(form).tarif ? withCalc({ ...form, tarif }) : form);

const blank = (v) => v === "" || v === null || v === undefined;
const pctBad = (v) => v !== null && v !== undefined && (v < 0 || v > 100);

export const validateBp21Draft = (form, now = new Date()) => {
  const e = {};
  if (form.tanggalDokumen && form.tanggalDokumen > todayIso(now)) e.tanggalDokumen = "Tanggal dokumen tidak boleh melewati hari ini.";
  if (pctBad(form.dpp)) e.dpp = "DPP harus antara 0 dan 100.";
  if (pctBad(form.tarif)) e.tarif = "Tarif harus antara 0 dan 100.";
  return e;
};

/**
 * ctx.ptkpRequired / objectRequired / nitkuRequired: field yang datanya belum tersedia (master kosong)
 * TIDAK diwajibkan agar Submit tidak terblokir. DPP dan Tarif hanya wajib bila dapat diisi pengguna
 * (Fasilitas Lainnya). Pajak Penghasilan dihitung sistem sehingga tidak divalidasi.
 */
export const validateBp21Submit = (form, ctx = {}, now = new Date()) => {
  const e = validateBp21Draft(form, now);
  if (blank(form.masaPajak) || blank(form.tahun)) e.masaPajak = "Masa Pajak wajib dipilih.";
  if (!String(form.nomorIdentitasWp).trim()) e.nomorIdentitasWp = "Nomor Identitas WP wajib diisi.";
  if (!String(form.nama).trim()) e.nama = "Nama wajib diisi.";
  if (ctx.nitkuRequired && blank(form.nitkuPenerima)) e.nitkuPenerima = "NITKU wajib dipilih.";
  if (ctx.ptkpRequired && blank(form.statusPtkp)) e.statusPtkp = "Status PTKP wajib dipilih.";
  if (blank(form.fasilitas)) e.fasilitas = "Fasilitas Pajak wajib dipilih.";
  if (ctx.objectRequired && blank(form.namaObjekPajakId)) e.namaObjekPajakId = "Nama Objek Pajak wajib dipilih.";
  if (blank(form.bruto)) e.bruto = "Penghasilan Bruto wajib diisi.";
  const ed = getBp21EditableFields(form);
  if (ed.dpp && !e.dpp && blank(form.dpp)) e.dpp = "DPP wajib diisi.";
  if (ed.tarif && !e.tarif && blank(form.tarif)) e.tarif = "Tarif wajib diisi.";
  if (blank(form.jenisDokumen)) e.jenisDokumen = "Jenis Dokumen wajib dipilih.";
  if (!String(form.nomorDokumen).trim()) e.nomorDokumen = "Nomor Dokumen wajib diisi.";
  if (blank(form.tanggalDokumen)) e.tanggalDokumen = "Tanggal Dokumen wajib dipilih.";
  return e;
};

/* payload: USULAN struktur, BUKAN kontrak backend yang disepakati */
export const toBp21Payload = (form, targetStatus) => ({
  status: targetStatus,
  informasiUmum: {
    masaPajak: form.masaPajak,
    tahun: form.tahun,
    statusBupot: form.status,
    nomorIdentitasWp: form.nomorIdentitasWp.trim(),
    nama: form.nama.trim(),
    nitkuPenerima: form.nitkuPenerima || null,
  },
  pajakPenghasilan: {
    statusPtkp: form.statusPtkp || null,
    fasilitas: form.fasilitas || null,
    namaObjekPajakId: form.namaObjekPajakId || null,
    bruto: form.bruto,
    dpp: form.dpp,
    tarif: form.tarif,
    pph: form.pph,
  },
  dokumenReferensi: {
    jenisDokumen: form.jenisDokumen || null,
    nomorDokumen: form.nomorDokumen.trim(),
    tanggalDokumen: form.tanggalDokumen || null,
    nitku: form.nitkuDokumen || null,
  },
  // Nilai PPh BUKAN hasil hitung resmi. Backend wajib menghitung ulang/menolak.
  calculation: { source: BP21_CALC_SOURCE.FORMULA, verified: false },
});
