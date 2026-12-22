/**
 * Aturan isian per Fasilitas Pajak (BP21), berupa DATA agar mudah diganti hasil API/backend.
 *  objek  : Nama Objek Pajak boleh dipilih (tetap disabled selama master objek belum tersedia)
 *  bruto / dpp / tarif : boleh diisi pengguna
 *  pph    : SELALU read-only (dihitung sistem)
 * Sebelum fasilitas dipilih seluruh isian terkunci. Untuk DTP dan SKB, DPP dan Tarif menunggu pemetaan
 * dari Nama Objek Pajak, jadi tidak dapat diisi.
 */
import { BP21_FACILITY } from "../bp21Constants";

export const BP21_FACILITY_RULES = {
  [BP21_FACILITY.OTHER]: { editable: { objek: true, bruto: true, dpp: true, tarif: true, pph: false } },
  [BP21_FACILITY.DTP]: { editable: { objek: true, bruto: true, dpp: false, tarif: false, pph: false } },
  [BP21_FACILITY.SKB]: { editable: { objek: true, bruto: true, dpp: false, tarif: false, pph: false } },
};

const LOCKED = { editable: { objek: false, bruto: false, dpp: false, tarif: false, pph: false } };
export const getBp21FacilityRule = (facility) => BP21_FACILITY_RULES[facility] || LOCKED;
