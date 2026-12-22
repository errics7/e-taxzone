/**
 * Logika murni formulir MP (tanpa React/jaringan) — mudah diuji dan dipindahkan ke backend.
 * TIDAK memakai kalkulasi BPPU. Tarif/PPh datang dari mpCalculationService (placeholder sementara).
 * Format angka (Rupiah/persen) memakai fungsi bersama dari bpuFormLogic.
 */
import { calculateMp, CALC_SOURCE } from "./mpCalculationService";
import { getFacilityRule } from "./data/mpFacilityRules";
import { todayIso } from "../formatUtils";

export const emptyMpForm = () => ({
  masaPajak: null, // 1..12
  tahun: null, // dipilih bersama masaPajak (dropdown Bulan Tahun), disimpan terpisah
  status: "NORMAL", // NORMAL | PEMBETULAN
  pegawaiAsing: "", // YA | TIDAK
  nomorIdentitasWp: "",
  nama: "",
  alamat: "",
  nomorPaspor: "",
  negaraAsal: "",
  statusPtkp: "",
  jabatan: "",
  fasilitas: "",
  namaObjekPajakId: "",
  namaObjekPajak: "",
  jenisPajak: "",
  kodeObjekPajak: "",
  bruto: null,
  tarif: null,
  pph: null,
  kap: "",
  nitku: "", // diisi backend nanti
});

/** Field yang boleh diisi saat ini. Semua false sebelum fasilitas dipilih. */
export const getEditableFields = (form) => getFacilityRule(form.fasilitas).editable;

const withCalc = (form) => {
  const c = calculateMp({ facility: form.fasilitas, objectId: form.namaObjekPajakId, bruto: form.bruto, tarif: form.tarif, pph: form.pph, rule: getFacilityRule(form.fasilitas) });
  return { ...form, tarif: c.tarif, pph: c.pph };
};

export const clearObject = (form) => ({ ...form, namaObjekPajakId: "", namaObjekPajak: "", jenisPajak: "", kodeObjekPajak: "", kap: "" });

/** Ganti fasilitas: objek & turunannya direset, tarif/PPh kembali ke nilai awal fasilitas. Bruto (isian pengguna) tetap. */
export const applyFacility = (form, facility) => {
  const base = clearObject({ ...form, fasilitas: facility, tarif: null, pph: null });
  return withCalc(base);
};

/** Ganti Nama Objek Pajak: semua field turunan (jenis pajak, kode, KAP) ditimpa; tidak ada nilai lama tersisa. */
export const applyObject = (form, item) => {
  if (!item) return clearObject(form);
  return {
    ...form,
    namaObjekPajakId: item.id,
    namaObjekPajak: item.name,
    jenisPajak: item.jenisPajak ?? "",
    kodeObjekPajak: item.kodeObjekPajak ?? "",
    kap: item.kap ?? "",
  };
};

export const setBruto = (form, bruto) => (getEditableFields(form).bruto ? withCalc({ ...form, bruto }) : form);
export const setTarif = (form, tarif) => (getEditableFields(form).tarif ? withCalc({ ...form, tarif }) : form);
export const setPph = (form, pph) => (getEditableFields(form).pph ? withCalc({ ...form, pph }) : form);

/* ---------- validasi ---------- */
export const validateDraft = (form) => {
  const e = {};
  if (form.tarif !== null && form.tarif !== undefined && (form.tarif < 0 || form.tarif > 100)) e.tarif = "Tarif harus antara 0 dan 100.";
  return e;
};

/**
 * ctx.ptkpRequired: Status PTKP hanya wajib bila master-nya tersedia (data belum ada -> tidak boleh memblokir Submit).
 * Field turunan/backend (Jenis Pajak, Kode Objek Pajak, KAP, NITKU) tidak divalidasi di frontend.
 */
export const validateSubmit = (form, ctx = {}) => {
  const e = validateDraft(form);
  const blank = (v) => v === "" || v === null || v === undefined;
  if (blank(form.masaPajak) || blank(form.tahun)) e.masaPajak = "Masa Pajak wajib dipilih.";
  if (blank(form.status)) e.status = "Status wajib dipilih.";
  if (blank(form.pegawaiAsing)) e.pegawaiAsing = "Pegawai Asing wajib dipilih.";
  if (!String(form.nomorIdentitasWp).trim()) e.nomorIdentitasWp = "Nomor Identitas WP wajib diisi.";
  if (!String(form.nama).trim()) e.nama = "Nama wajib diisi.";
  if (!String(form.alamat).trim()) e.alamat = "Alamat Pegawai wajib diisi.";
  if (ctx.ptkpRequired && blank(form.statusPtkp)) e.statusPtkp = "Status PTKP wajib dipilih.";
  if (!String(form.jabatan).trim()) e.jabatan = "Jabatan wajib diisi.";
  if (blank(form.fasilitas)) e.fasilitas = "Fasilitas Pajak wajib dipilih.";
  if (blank(form.namaObjekPajakId)) e.namaObjekPajakId = "Nama Objek Pajak wajib dipilih.";
  if (blank(form.bruto)) e.bruto = "Penghasilan Bruto wajib diisi.";
  if (!e.tarif && blank(form.tarif)) e.tarif = "Tarif wajib diisi.";
  return e;
};

/* ---------- payload (usulan struktur; BUKAN kontrak backend yang sudah disepakati) ---------- */
export const toPayload = (form, targetStatus) => ({
  status: targetStatus,
  informasiUmum: {
    masaPajak: form.masaPajak,
    tahun: form.tahun,
    statusBupot: form.status,
    pegawaiAsing: form.pegawaiAsing || null,
    nomorIdentitasWp: form.nomorIdentitasWp.trim(),
    nama: form.nama.trim(),
    alamat: form.alamat.trim(),
    nomorPaspor: form.nomorPaspor.trim() || null,
    negaraAsal: form.negaraAsal.trim() || null,
    statusPtkp: form.statusPtkp || null,
    jabatan: form.jabatan.trim(),
  },
  fasilitasPerpajakan: {
    fasilitas: form.fasilitas || null,
    namaObjekPajakId: form.namaObjekPajakId || null,
    bruto: form.bruto, // angka bersih, mis. 5000000
    tarif: form.tarif, // persen
    pph: form.pph, // angka bersih
    nitku: form.nitku || null,
  },
  // Penanda: nilai tarif/PPh BUKAN hasil hitung resmi. Backend wajib menghitung ulang/menolak.
  calculation: { source: form.fasilitas === "OTHER" ? CALC_SOURCE.FORMULA : CALC_SOURCE.PLACEHOLDER, verified: false },
});

export { todayIso };
