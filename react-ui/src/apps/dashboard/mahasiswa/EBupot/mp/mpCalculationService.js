/**
 * Layanan kalkulasi MP — SENGAJA terpisah dari kalkulasi BPPU.
 * Aturan tarif efektif / PPh 21 BELUM dikonfirmasi, jadi TIDAK ada rumus di sini:
 *  - Fasilitas Lainnya : tarif & PPh diisi pengguna; layanan hanya meneruskan nilainya.
 *  - DTP / Tanpa Fasilitas: tarif & PPh = 0 sebagai PLACEHOLDER (sesuai screenshot), ditandai belum terverifikasi.
 * Setelah aturan resmi ada, pasang lewat configureMpCalculation(fn) tanpa mengubah komponen.
 *
 * fn({ facility, objectId, bruto, tarif, pph, rule }) -> { tarif, pph, verified, source, note }
 */
import { FACILITY } from "../bpuConstants";
import { calculatePph } from "../bppu/bpuFormLogic";
import { getFacilityRule, PLACEHOLDER_NOTE } from "./data/mpFacilityRules";

export const CALC_SOURCE = { FORMULA: "FRONTEND_FORMULA", MANUAL: "MANUAL_INPUT", PLACEHOLDER: "FRONTEND_PLACEHOLDER", BACKEND: "BACKEND" };

/**
 * PPh MP = Penghasilan Bruto x Tarif / 100 (otomatis, read-only; rumus yang sama dengan BPPU tanpa DPP).
 * Tarif diisi pengguna (Fasilitas Lainnya) atau placeholder 0 (DTP/Tanpa Fasilitas). Pembulatan: lihat ROUNDING_RULE
 * di bppu/bpuFormLogic (belum dikonfirmasi). Backend wajib menghitung ulang.
 */
export const placeholderCalculation = ({ facility, bruto, tarif }) => {
  const rule = getFacilityRule(facility);
  if (!facility) return { tarif: null, pph: null, verified: false, source: CALC_SOURCE.PLACEHOLDER, note: "Pilih Fasilitas Pajak terlebih dahulu." };
  if (facility === FACILITY.OTHER) {
    return { tarif: tarif ?? null, pph: calculatePph(bruto, tarif), verified: false, source: CALC_SOURCE.FORMULA, note: "PPh = Bruto x Tarif, dihitung otomatis." };
  }
  return { tarif: rule.reset.tarif, pph: calculatePph(bruto ?? 0, rule.reset.tarif), verified: false, source: CALC_SOURCE.PLACEHOLDER, note: PLACEHOLDER_NOTE };
};

let impl = placeholderCalculation;
export const configureMpCalculation = (fn) => { impl = typeof fn === "function" ? fn : placeholderCalculation; };

export const calculateMp = (input) => impl(input);
