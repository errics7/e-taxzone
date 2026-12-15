/* global BigInt */
/**
 * Logika murni formulir BPPU (tanpa React, tanpa jaringan) — mudah diuji dan
 * dipindahkan ke backend. Tidak berisi data master (objek pajak, tarif, KAP).
 */
import { FACILITY } from "./bpuConstants";

/**
 * Aturan pembulatan Pajak Penghasilan.
 * KEPUTUSAN: manual Coretax yang diberikan tidak menyebut aturan pembulatan.
 * 'none' = tidak dibulatkan. Ganti ke 'round' | 'floor' | 'ceil' setelah dikonfirmasi.
 */
export const ROUNDING_RULE = "none";

export const MAX_DPP_DIGITS = 15;
export const MAX_TARIF_DECIMALS = 4; // KEPUTUSAN: manual tidak menyebut batas desimal tarif

export const emptyForm = () => ({
  masaPajak: null, // 1..12
  tahun: null,
  status: "NORMAL",
  nomorIdentitasWp: "",
  nama: "",
  nitkuPenerima: "", // diisi backend nanti
  fasilitas: "",
  namaObjekPajakId: "",
  namaObjekPajak: "",
  jenisPajak: "",
  kodeObjekPajak: "",
  sifatPajak: "",
  dpp: null, // number murni
  tarif: null, // number murni (persen)
  pph: null, // number murni
  kap: "",
  jenisDokumen: "",
  nomorDokumen: "",
  tanggalDokumen: "", // YYYY-MM-DD (tanggal lokal)
  nitkuDokumen: "", // diisi backend nanti
});

/* ---------- tanggal ---------- */
export const toIsoLocal = (d) => {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
export const todayIso = (now = new Date()) => toIsoLocal(now);
export const formatDateId = (iso) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || "")) return "";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
};

/* ---------- angka ---------- */
export const sanitizeDigits = (text) => String(text ?? "").replace(/\D/g, "").slice(0, MAX_DPP_DIGITS);
export const parseRupiah = (text) => {
  const digits = sanitizeDigits(text).replace(/^0+(?=\d)/, "");
  return digits === "" ? null : Number(digits);
};
export const formatRupiah = (n) => (n === null || n === undefined || Number.isNaN(n) ? "" : new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(n));

/** Teks tarif: angka dengan koma desimal (juga menerima titik). Hasil teks bersih. */
export const sanitizePercentText = (text) => {
  let t = String(text ?? "").replace(/\./g, ",").replace(/[^\d,]/g, "");
  const i = t.indexOf(",");
  if (i >= 0) t = t.slice(0, i + 1) + t.slice(i + 1).replace(/,/g, "").slice(0, MAX_TARIF_DECIMALS);
  return t.slice(0, 8);
};
export const parsePercent = (text) => {
  const t = sanitizePercentText(text);
  if (t === "" || t === ",") return null;
  const n = Number(t.replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
export const formatPercent = (n) => (n === null || n === undefined ? "" : String(n).replace(".", ","));

/* ---------- kalkulasi terpusat ---------- */
const applyRounding = (value, rule) => {
  if (rule === "round") return Math.round(value);
  if (rule === "floor") return Math.floor(value);
  if (rule === "ceil") return Math.ceil(value);
  return value;
};

/** PPh = DPP x Tarif / 100, dihitung dengan bilangan bulat (BigInt) agar bebas galat floating point. */
export const calculatePph = (dpp, tarif, rule = ROUNDING_RULE) => {
  if (dpp === null || dpp === undefined || tarif === null || tarif === undefined) return null;
  if (!Number.isFinite(dpp) || !Number.isFinite(tarif)) return null;
  const scale = 10 ** MAX_TARIF_DECIMALS;
  const scaled = BigInt(Math.round(tarif * scale));
  const exact = Number(BigInt(Math.round(dpp)) * scaled) / (100 * scale);
  // exact dihitung dari hasil kali bulat -> hanya satu pembagian floating point
  return applyRounding(Math.round(exact * 1e6) / 1e6, rule);
};

/* ---------- ketergantungan antarfield ---------- */
export const isTarifReadOnly = (form) => form.fasilitas === FACILITY.NONE;
export const recompute = (form) => ({ ...form, pph: calculatePph(form.dpp, form.tarif) });

export const clearObject = (form) => ({
  ...form, namaObjekPajakId: "", namaObjekPajak: "", jenisPajak: "", kodeObjekPajak: "", sifatPajak: "", kap: "", tarif: null, pph: null,
});

export const applyFacility = (form, facility) => recompute(clearObject({ ...form, fasilitas: facility }));

/** item: entri master dari backend {id,name,jenisPajak,kodeObjekPajak,sifatPajak,kap,tarif}. */
export const applyTaxObject = (form, item) => {
  if (!item) return recompute(clearObject(form));
  const next = {
    ...form,
    namaObjekPajakId: item.id,
    namaObjekPajak: item.name,
    jenisPajak: item.jenisPajak ?? "",
    kodeObjekPajak: item.kodeObjekPajak ?? "",
    sifatPajak: item.sifatPajak ?? "",
    kap: item.kap ?? "",
    // Tanpa Fasilitas: tarif ditentukan sistem. Fasilitas Lainnya: diisi pengguna.
    tarif: form.fasilitas === FACILITY.NONE ? (item.tarif ?? null) : null,
  };
  return recompute(next);
};

export const setDpp = (form, dpp) => recompute({ ...form, dpp });
export const setTarif = (form, tarif) => (isTarifReadOnly(form) ? form : recompute({ ...form, tarif }));

/* ---------- validasi ---------- */
export const validateDraft = (form, now = new Date()) => {
  const e = {};
  if (form.tanggalDokumen && form.tanggalDokumen > todayIso(now)) e.tanggalDokumen = "Tanggal dokumen tidak boleh melewati hari ini.";
  if (form.tarif !== null && (form.tarif < 0 || form.tarif > 100)) e.tarif = "Tarif harus antara 0 dan 100.";
  return e;
};

/**
 * Field yang tidak dapat diisi pengguna dan berasal dari backend (NITKU x2, KAP) tidak
 * divalidasi di frontend — KEPUTUSAN: backend yang memastikan kelengkapannya saat Submit.
 */
export const validateSubmit = (form, now = new Date()) => {
  const e = validateDraft(form, now);
  const req = (key, msg) => { if (!e[key] && (form[key] === "" || form[key] === null || form[key] === undefined)) e[key] = msg; };
  req("masaPajak", "Masa Pajak wajib dipilih.");
  req("tahun", "Tahun wajib dipilih.");
  if (!String(form.nomorIdentitasWp).trim()) e.nomorIdentitasWp = "Nomor Identitas WP wajib diisi.";
  if (!String(form.nama).trim()) e.nama = "Nama wajib diisi.";
  req("fasilitas", "Fasilitas Pajak wajib dipilih.");
  req("namaObjekPajakId", "Nama Objek Pajak wajib dipilih.");
  req("dpp", "Dasar Pengenaan Pajak wajib diisi.");
  if (form.tarif === null || form.tarif === undefined) e.tarif = isTarifReadOnly(form) ? "Tarif belum tersedia dari data master." : "Tarif wajib diisi.";
  req("jenisDokumen", "Jenis Dokumen wajib dipilih.");
  if (!String(form.nomorDokumen).trim()) e.nomorDokumen = "Nomor Dokumen wajib diisi.";
  req("tanggalDokumen", "Tanggal Dokumen wajib dipilih.");
  return e;
};

/* ---------- payload (usulan struktur; BUKAN kontrak backend yang sudah disepakati) ---------- */
export const toPayload = (form, targetStatus) => ({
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
    fasilitas: form.fasilitas || null,
    namaObjekPajakId: form.namaObjekPajakId || null,
    dpp: form.dpp, // angka bersih, mis. 2000000
    tarif: form.tarif, // persen, mis. 2.5
    pph: form.pph, // angka bersih
  },
  dokumenReferensi: {
    jenisDokumen: form.jenisDokumen || null,
    nomorDokumen: form.nomorDokumen.trim(),
    tanggalDokumen: form.tanggalDokumen || null, // YYYY-MM-DD
    nitku: form.nitkuDokumen || null,
  },
});
