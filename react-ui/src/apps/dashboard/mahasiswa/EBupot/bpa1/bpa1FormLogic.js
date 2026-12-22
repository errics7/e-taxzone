/**
 * Logika murni form BPA1 (tanpa React). Tidak ada tarif/rumus/master pajak di sini.
 * Masa Pajak Awal dan Akhir disimpan sebagai empat nilai terpisah (bulan + tahun masing-masing).
 */
import { calculateBpa1, BPA1_CALC_SOURCE, BPA1_PENDING_RULES, BPA1_UNVERIFIED_RULES } from "./bpa1CalculationService";
import { BPA1_TAX_OBJECTS } from "./data/bpa1MasterProvider";
import { FACILITY } from "../bpuConstants";

export const emptyBpa1Form = () => ({
  bekerjaLebihSatu: "",
  masaPajakAwal: null, tahunAwal: null,
  masaPajakAkhir: null, tahunAkhir: null,
  status: "NORMAL",
  pegawaiAsing: "",
  nomorIdentitasWp: "", nama: "", alamat: "", nomorPaspor: "", negara: "", jenisKelamin: "",
  statusPtkp: "", jabatan: "",
  namaObjekPajakId: "", namaObjekPajak: "", jenisPajak: "", kodeObjekPajak: "",
  jenisPemotongan: "",
  gajiPensiun: null, grossUp: false, tunjanganPph: null, tunjanganLain: null, honorarium: null,
  premiAsuransi: null, natura: null, tantiem: null,
  iuranPensiun: null, zakat: null,
  nomorBuktiSebelumnya: "",
  pphDipotongSebelumnya: null,
  pphDitanggungPemerintah: null,
  fasilitas: FACILITY.NONE,
  nitku: "",
});

const blank = (v) => v === "" || v === null || v === undefined;

/** Bagian 2-4 baru aktif setelah Masa Pajak Awal dan Akhir terisi. */
export const periodComplete = (f) => !blank(f.masaPajakAwal) && !blank(f.tahunAwal) && !blank(f.masaPajakAkhir) && !blank(f.tahunAkhir);

/** Pilihan Masa Pajak Akhir: tahun yang sama dengan Awal, bulan >= bulan Awal, urut menurun (Desember di atas). */
export const getAkhirOptions = (awalOptions, form) => {
  if (blank(form.masaPajakAwal) || blank(form.tahunAwal)) return [];
  return awalOptions.filter((o) => o.tahun === form.tahunAwal && o.bulan >= form.masaPajakAwal);
};

const akhirValid = (f) => !blank(f.masaPajakAkhir) && !blank(f.tahunAwal) && f.tahunAkhir === f.tahunAwal && f.masaPajakAkhir >= f.masaPajakAwal;

/** Ganti Masa Pajak Awal. Akhir hanya dikosongkan bila tidak lagi valid terhadap Awal yang baru. */
export const setBpa1Awal = (form, opt) => {
  const next = { ...form, masaPajakAwal: opt ? opt.bulan : null, tahunAwal: opt ? opt.tahun : null };
  if (!opt || !akhirValid(next)) { next.masaPajakAkhir = null; next.tahunAkhir = null; }
  return next;
};
export const setBpa1Akhir = (form, opt) => ({ ...form, masaPajakAkhir: opt ? opt.bulan : null, tahunAkhir: opt ? opt.tahun : null });

/** Nama Objek Pajak -> Jenis Pajak & Kode Objek Pajak otomatis; tanpa pilihan -> kosong. */
export const applyBpa1Object = (form, item) => ({
  ...form,
  namaObjekPajakId: item ? item.id : "",
  namaObjekPajak: item ? item.name : "",
  jenisPajak: item ? item.jenisPajak : "",
  kodeObjekPajak: item ? item.kodeObjekPajak : "",
});
export const findBpa1Object = (id, items = BPA1_TAX_OBJECTS) => items.find((i) => i.id === id) || null;

/** Gross Up dicentang: Tunjangan PPh dikunci (rumus Gross Up belum tersedia) dan dikosongkan agar tidak basi. */
export const setBpa1GrossUp = (form, on) => ({ ...form, grossUp: !!on, tunjanganPph: on ? null : form.tunjanganPph });

export const getBpa1Calc = (form) => calculateBpa1(form);

export const validateBpa1Draft = () => ({});

/**
 * ctx.ptkpRequired / nitkuRequired / objectRequired / genderRequired: master yang tidak tersedia TIDAK diwajibkan.
 * Field hasil otomatis tidak divalidasi (tidak dapat diisi pengguna).
 */
export const validateBpa1Submit = (form, ctx = {}) => {
  const e = {};
  const need = (k, msg) => { if (blank(form[k]) || (typeof form[k] === "string" && !form[k].trim())) e[k] = msg; };
  need("bekerjaLebihSatu", "Pilihan wajib dipilih.");
  if (blank(form.masaPajakAwal) || blank(form.tahunAwal)) e.masaPajakAwal = "Masa Pajak Awal wajib dipilih.";
  if (blank(form.masaPajakAkhir) || blank(form.tahunAkhir)) e.masaPajakAkhir = "Masa Pajak Akhir wajib dipilih.";
  else if (!blank(form.masaPajakAwal) && !akhirValid(form)) e.masaPajakAkhir = "Masa Pajak Akhir tidak boleh lebih awal dari Masa Pajak Awal.";
  need("pegawaiAsing", "Pegawai Asing wajib dipilih.");
  need("nomorIdentitasWp", "Nomor Identitas WP wajib diisi.");
  need("nama", "Nama wajib diisi.");
  need("alamat", "Alamat wajib diisi.");
  need("negara", "Negara wajib diisi.");
  if (ctx.genderRequired !== false) need("jenisKelamin", "Jenis Kelamin wajib dipilih.");
  if (ctx.ptkpRequired !== false) need("statusPtkp", "Status PTKP wajib dipilih.");
  need("jabatan", "Jabatan wajib diisi.");
  if (ctx.objectRequired !== false) need("namaObjekPajakId", "Nama Objek Pajak wajib dipilih.");
  need("jenisPemotongan", "Jenis Pemotongan wajib dipilih.");
  need("gajiPensiun", "Gaji/Pensiun atau THT/JHT wajib diisi.");
  if (!form.grossUp) need("tunjanganPph", "Tunjangan PPh wajib diisi.");
  need("iuranPensiun", "Iuran Pensiun atau Iuran THT/JHT wajib diisi.");
  need("zakat", "Zakat atau Sumbangan Keagamaan yang Bersifat Wajib wajib diisi.");
  need("pphDipotongSebelumnya", "PPh Pasal 21 Dipotong dari Bukti Pemotongan Sebelumnya wajib diisi (isi 0 bila tidak ada).");
  need("pphDitanggungPemerintah", "PPh Pasal 21 yang Telah Dipotong/Ditanggung Pemerintah wajib diisi (isi 0 bila tidak ada).");
  need("fasilitas", "Jenis Fasilitas wajib dipilih.");
  if (ctx.nitkuRequired) need("nitku", "NITKU wajib dipilih.");
  return e;
};

/* payload: USULAN struktur, BUKAN kontrak backend yang disepakati */
export const toBpa1Payload = (form, targetStatus) => {
  const c = calculateBpa1(form);
  return {
    status: targetStatus,
    informasiUmum: {
      bekerjaLebihSatuPemberiKerja: form.bekerjaLebihSatu || null,
      masaPajakAwal: form.masaPajakAwal, tahunAwal: form.tahunAwal,
      masaPajakAkhir: form.masaPajakAkhir, tahunAkhir: form.tahunAkhir,
      statusBupot: form.status,
      pegawaiAsing: form.pegawaiAsing || null,
      nomorIdentitasWp: form.nomorIdentitasWp.trim(),
      nama: form.nama.trim(),
      alamat: form.alamat.trim(),
      nomorPaspor: form.nomorPaspor.trim() || null,
      negara: form.negara.trim(),
      jenisKelamin: form.jenisKelamin || null,
      statusPtkp: form.statusPtkp || null,
      jabatan: form.jabatan.trim(),
      namaObjekPajakId: form.namaObjekPajakId || null,
      jenisPajak: form.jenisPajak || null,
      kodeObjekPajak: form.kodeObjekPajak || null,
      jenisPemotongan: form.jenisPemotongan || null,
    },
    penghasilanBruto: {
      gajiPensiun: form.gajiPensiun, grossUp: !!form.grossUp, tunjanganPph: form.tunjanganPph,
      tunjanganLain: form.tunjanganLain, honorarium: form.honorarium, premiAsuransi: form.premiAsuransi,
      natura: form.natura, tantiem: form.tantiem, jumlahBruto: c.jumlahBruto,
    },
    pengurang: { biayaJabatan: c.biayaJabatan, iuranPensiun: form.iuranPensiun, zakat: form.zakat, jumlahPengurang: c.jumlahPengurang },
    penghitunganPph21: {
      jumlahNeto: c.jumlahNeto,
      nomorBuktiSebelumnya: form.nomorBuktiSebelumnya.trim() || null,
      pphDipotongSebelumnya: form.pphDipotongSebelumnya,
      pphDitanggungPemerintah: form.pphDitanggungPemerintah,
      fasilitas: form.fasilitas || null,
      nitku: form.nitku || null,
      // null = belum dapat dihitung (masukan belum lengkap).
      netoSebelumnya: c.netoSebelumnya, netoSetahun: c.netoSetahun, ptkp: c.ptkp, pkp: c.pkp,
      pphAtasPkp: c.pphAtasPkp, pphTerutang: c.pphTerutang, pphTerutangIni: c.pphTerutangIni,
      pphKurangLebih: c.pphKurangLebih, kodePenghasilan: c.kodePenghasilan,
    },
    // Hasil BUKAN resmi (aturan belum diverifikasi). Backend wajib menghitung ulang.
    calculation: { source: BPA1_CALC_SOURCE.FORMULA, verified: false, partial: c.partial, pendingRules: BPA1_PENDING_RULES, unverifiedRules: BPA1_UNVERIFIED_RULES },
  };
};
