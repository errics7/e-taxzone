/** Logika form & ringkasan Faktur Pajak Masukan (murni, tanpa React). Perhitungan memakai mesin yang sama dengan Pajak Keluaran. */
import { MASUKAN_FIXED, DOC_STATUS, KREDIT } from "./masukanConstants";
import { KODE_CONFIG } from "../pajak-keluaran/keluaranConstants";
import { derivePeriod, allowedTipe, isValidTin, isValidEmail } from "../pajak-keluaran/keluaranFormLogic";
import { calcTotals, grossOf } from "./masukanCalculation";
import { normalizeNomor, formatNomor, isNomorComplete } from "./nomorFaktur";

export { derivePeriod, allowedTipe, KODE_CONFIG };
export const getCalc = (f) => calcTotals(f.items);

const newId = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `r-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`);

export const emptyMasukanForm = (todayIso = "") => ({
  id: null, clientRequestId: newId(), status: DOC_STATUS.DRAFT, statusKredit: KREDIT.NOT_DECIDED, nomorFaktur: "",
  kodeTransaksi: "", tanggalFaktur: todayIso,
  penjual: { tin: "", nama: "", alamat: "", kodePos: "", email: "" },
  items: [], createdAt: null, updatedAt: null,
});

const newId2 = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `i-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`);
export const newItem = () => ({ id: newId2(), tipe: "BARANG", nama: "", kodeItem: "", satuan: "", hargaSatuan: null, kuantitas: 1, diskon: null, dppManual: false, dpp: null, dppLainManual: false, dppLain: null, ppnbm: null });

export const validateItem = (it, ctx = {}) => {
  const e = {};
  if (!String(it.nama || "").trim()) e.nama = "Nama wajib diisi.";
  if (it.hargaSatuan === null || it.hargaSatuan === undefined || it.hargaSatuan === "") e.hargaSatuan = "Harga Satuan wajib diisi.";
  if (!(Number(it.kuantitas) > 0)) e.kuantitas = "Kuantitas harus lebih besar dari nol.";
  if ((Number(it.diskon) || 0) > grossOf(it)) e.diskon = "Diskon tidak boleh melebihi nilai transaksi sebelum diskon.";
  if (it.dppManual && (it.dpp === null || it.dpp === undefined || it.dpp === "")) e.dpp = "DPP wajib diisi (atau kembalikan ke otomatis).";
  if (it.dppLainManual && (it.dppLain === null || it.dppLain === undefined || it.dppLain === "")) e.dppLain = "DPP Lainnya wajib diisi bila diisi manual.";
  if (Number(it.dpp) < 0 || Number(it.dppLain) < 0 || Number(it.ppnbm) < 0) e.ppnbm = "Nominal tidak boleh negatif.";
  if (ctx.only && it.tipe !== ctx.only) e.tipe = "Kode transaksi ini hanya mengizinkan Barang.";
  return e;
};

export const validateDraft = (f) => {
  const e = {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.tanggalFaktur || "")) e.tanggalFaktur = "Tanggal Faktur wajib diisi (menentukan Masa & Tahun Pajak).";
  if (f.nomorFaktur && normalizeNomor(f.nomorFaktur).length > 0 && normalizeNomor(f.nomorFaktur).length > 16) e.nomorFaktur = "Nomor Faktur maksimal 16 digit.";
  if (f.penjual.tin && !isValidTin(f.penjual.tin)) e.tin = "Format NPWP/NIK tidak valid (15–16 digit angka).";
  if (f.penjual.email && !isValidEmail(f.penjual.email)) e.email = "Format email tidak valid.";
  return e;
};

/** Simpan Faktur: seluruh field wajib + minimal satu item. Kode pos: aturan validasi belum terkonfirmasi -> tidak diwajibkan. */
export const validateSave = (f) => {
  const e = validateDraft(f);
  if (!isNomorComplete(f.nomorFaktur)) e.nomorFaktur = normalizeNomor(f.nomorFaktur) ? `Nomor Faktur harus 16 digit angka (baru ${normalizeNomor(f.nomorFaktur).length} digit).` : "Nomor Faktur wajib diisi (16 digit angka).";
  if (!f.kodeTransaksi) e.kodeTransaksi = "Kode Transaksi wajib dipilih.";
  if (!f.penjual.tin) e.tin = "NPWP/NIK wajib diisi.";
  if (!String(f.penjual.nama).trim()) e.nama = "Nama Penjual wajib diisi.";
  if (!String(f.penjual.alamat).trim()) e.alamat = "Alamat Penjual wajib diisi.";
  if (f.items.length === 0) e.items = "Tambahkan minimal satu barang/jasa.";
  const bad = f.items.findIndex((it) => Object.keys(validateItem(it, { only: allowedTipe(f.kodeTransaksi) })).length);
  if (bad >= 0) e.items = `Item ke-${bad + 1} belum valid. Periksa kembali melalui Edit.`;
  return e;
};

export const buildPayload = (f) => {
  const p = derivePeriod(f.tanggalFaktur);
  const c = getCalc(f);
  return {
    id: f.id || undefined, clientRequestId: f.clientRequestId,
    nomorFaktur: formatNomor(f.nomorFaktur), kodeTransaksi: f.kodeTransaksi, tanggalFaktur: f.tanggalFaktur,
    tipeFaktur: MASUKAN_FIXED.tipeFaktur, masaPajak: p.masaPajak, tahunPajak: p.tahunPajak,
    penjual: { ...f.penjual, jenisIdentitas: MASUKAN_FIXED.jenisIdentitas, negara: MASUKAN_FIXED.negara },
    items: f.items.map((i) => ({ ...i })),
    totals: { totalHarga: c.totalHarga, totalDiskon: c.totalDiskon, totalDpp: c.totalDpp, totalDppLain: c.totalDppLain, totalPpn: c.totalPpn, totalPpnbm: c.totalPpnbm, totalKeseluruhan: c.totalKeseluruhan },
    simulasi: true,
  };
};

export const docToForm = (d) => ({
  ...emptyMasukanForm(""), id: d.id, clientRequestId: d.clientRequestId || newId(), status: d.status, statusKredit: d.statusKredit, nomorFaktur: formatNomor(d.nomorFaktur || ""),
  kodeTransaksi: d.kodeTransaksi || "", tanggalFaktur: d.tanggalFaktur || "",
  penjual: { tin: "", nama: "", alamat: "", kodePos: "", email: "", ...(d.penjual || {}) },
  items: (d.items || []).map((i) => ({ ...i })), createdAt: d.createdAt || null, updatedAt: d.updatedAt || null,
});

/** Data yang memengaruhi nilai pajak atau identitas transaksi. Perubahannya mereset status pengkreditan. */
export const materialOf = (d) => JSON.stringify({
  nf: normalizeNomor(d.nomorFaktur), k: d.kodeTransaksi, t: d.tanggalFaktur, tin: d.penjual && d.penjual.tin, n: d.penjual && String(d.penjual.nama || "").trim(),
  items: (d.items || []).map((i) => [i.tipe, String(i.nama || "").trim(), i.kodeItem, i.satuan, Number(i.hargaSatuan) || 0, Number(i.kuantitas) || 0, Number(i.diskon) || 0, !!i.dppManual, Number(i.dpp) || 0, !!i.dppLainManual, Number(i.dppLain) || 0, Number(i.ppnbm) || 0]),
  tot: d.totals && [d.totals.totalDpp, d.totals.totalPpn, d.totals.totalPpnbm],
});

/** Ringkasan dashboard (dokumen draft tidak ikut dihitung nilainya bila perhitungan belum tersedia). */
export const summarizeMasukan = (docs) => {
  const kredit = Object.keys(KREDIT).map((k) => ({ key: k, count: docs.filter((d) => d.statusKredit === k).length }));
  const withTax = docs.filter((d) => d.totals && d.totals.totalPpn !== null && d.totals.totalPpn !== undefined);
  const sum = (arr, k) => arr.reduce((a, d) => a + (d.totals[k] || 0), 0);
  const credited = withTax.filter((d) => d.statusKredit === KREDIT.CREDITED);
  return {
    total: docs.length, draft: docs.filter((d) => d.status === DOC_STATUS.DRAFT).length, kredit,
    values: withTax.length ? { dpp: sum(withTax, "totalDpp"), ppn: sum(withTax, "totalPpn"), ppnbm: sum(withTax, "totalPpnbm"), ppnDikreditkan: sum(credited, "totalPpn") } : null,
    excluded: docs.length - withTax.length,
  };
};
