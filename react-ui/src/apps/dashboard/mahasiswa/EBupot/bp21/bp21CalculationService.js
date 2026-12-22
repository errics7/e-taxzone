/* global BigInt */
/**
 * Kalkulasi Pajak Penghasilan BP21: PPh = Penghasilan Bruto x DPP(%) x Tarif(%), otomatis dan read-only.
 * Rumus berasal dari contoh client (1.000.000 x 2% x 3% = 600). Pembulatan belum dikonfirmasi
 * (lihat ROUNDING_RULE di bppu/bpuFormLogic; 'none' = tanpa pembulatan). Backend wajib menghitung ulang.
 * Dapat diganti lewat configureBp21Calculation(fn):
 *   fn({ facility, objectId, bruto, dpp, tarif }) -> { pph, verified, source, note }
 */
import { ROUNDING_RULE } from "../bppu/bpuFormLogic";
import { MAX_TARIF_DECIMALS } from "../formatUtils";

export const BP21_CALC_SOURCE = { FORMULA: "FRONTEND_FORMULA", PLACEHOLDER: "FRONTEND_PLACEHOLDER", BACKEND: "BACKEND" };

const rnd = (v) => {
  if (ROUNDING_RULE === "round") return Math.round(v);
  if (ROUNDING_RULE === "floor") return Math.floor(v);
  if (ROUNDING_RULE === "ceil") return Math.ceil(v);
  return v;
};

/** bruto x dpp% x tarif%, dengan bilangan bulat (BigInt) agar bebas galat floating point. */
export const calculateBp21Pph = (bruto, dpp, tarif) => {
  if ([bruto, dpp, tarif].some((v) => v === null || v === undefined || !Number.isFinite(v))) return null;
  const scale = 10 ** MAX_TARIF_DECIMALS;
  const num = BigInt(Math.round(bruto)) * BigInt(Math.round(dpp * scale)) * BigInt(Math.round(tarif * scale));
  const exact = Number(num) / (10000 * scale * scale);
  return rnd(Math.round(exact * 1e6) / 1e6);
};

export const defaultBp21Calculation = ({ facility, bruto, dpp, tarif }) => {
  if (!facility) return { pph: null, verified: false, source: BP21_CALC_SOURCE.PLACEHOLDER, note: "Pilih Fasilitas Pajak terlebih dahulu." };
  // DTP/SKB: DPP dan Tarif menunggu pemetaan Nama Objek Pajak; selama kosong PPh tetap 0 (bukan hasil resmi).
  if (dpp === null || dpp === undefined || tarif === null || tarif === undefined) return { pph: 0, verified: false, source: BP21_CALC_SOURCE.PLACEHOLDER, note: "DPP/Tarif belum tersedia." };
  return { pph: calculateBp21Pph(bruto ?? 0, dpp, tarif), verified: false, source: BP21_CALC_SOURCE.FORMULA, note: "PPh = Bruto x DPP x Tarif, dihitung otomatis." };
};

let impl = defaultBp21Calculation;
export const configureBp21Calculation = (fn) => { impl = typeof fn === "function" ? fn : defaultBp21Calculation; };
export const calculateBp21 = (input) => impl(input);
