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
import { getFacilityRule, PLACEHOLDER_NOTE } from "./data/mpFacilityRules";

export const CALC_SOURCE = { MANUAL: "MANUAL_INPUT", PLACEHOLDER: "FRONTEND_PLACEHOLDER", BACKEND: "BACKEND" };

export const placeholderCalculation = ({ facility, tarif, pph }) => {
  const rule = getFacilityRule(facility);
  if (facility === FACILITY.OTHER) {
    return { tarif: tarif ?? null, pph: pph ?? null, verified: false, source: CALC_SOURCE.MANUAL, note: "Diisi manual oleh pengguna." };
  }
  if (!facility) return { tarif: null, pph: null, verified: false, source: CALC_SOURCE.PLACEHOLDER, note: "Pilih Fasilitas Pajak terlebih dahulu." };
  return { tarif: rule.reset.tarif, pph: rule.reset.pph, verified: false, source: CALC_SOURCE.PLACEHOLDER, note: PLACEHOLDER_NOTE };
};

let impl = placeholderCalculation;
export const configureMpCalculation = (fn) => { impl = typeof fn === "function" ? fn : placeholderCalculation; };

export const calculateMp = (input) => impl(input);
