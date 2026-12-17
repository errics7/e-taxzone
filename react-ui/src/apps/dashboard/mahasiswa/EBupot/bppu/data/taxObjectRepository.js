/**
 * Lapisan akses data master Nama Objek Pajak.
 *
 * Satu-satunya pintu ke taxObjectMaster. UI hanya memakai fungsi di sini (lewat
 * ebupotService.getTaxObjects). Mengganti ke backend = mengganti isi fungsi get* di bawah
 * (atau menyuntikkan provider lain lewat configureEbupotService) tanpa mengubah komponen.
 *
 * Fungsi mengembalikan Promise dan SALINAN data (UI tidak bisa mengubah master).
 */
import { taxObjectMaster } from "./taxObjectMaster";
import { FACILITY } from "../../bpuConstants";

export const FACILITY_TYPE = { OTHER: "FASILITAS_LAINNYA", NONE: "TANPA_FASILITAS" };

/** Menerima nilai master ("FASILITAS_LAINNYA") maupun nilai form (FACILITY.OTHER). */
const normalizeFacility = (f) => {
  if (f === FACILITY.OTHER || f === FACILITY_TYPE.OTHER) return FACILITY_TYPE.OTHER;
  if (f === FACILITY.NONE || f === FACILITY_TYPE.NONE) return FACILITY_TYPE.NONE;
  return null; // DTP atau tidak dikenal: tidak ada objek pajak
};

const copy = (o) => ({ ...o, facilityEligibility: [...o.facilityEligibility] });
const active = () => taxObjectMaster.filter((o) => o.isActive);

export const getTaxObjectsByFacility = async (facilityType) => {
  const f = normalizeFacility(facilityType);
  if (!f) return [];
  return active().filter((o) => o.facilityEligibility.includes(f)).map(copy);
};

export const getTaxObjectById = async (id) => {
  const o = taxObjectMaster.find((x) => x.id === id);
  return o ? copy(o) : null;
};

export const getTaxObjectByCode = async (code) => {
  const o = taxObjectMaster.find((x) => x.code === code);
  return o ? copy(o) : null;
};

/* ---------- pemetaan ke bentuk yang dipakai formulir ---------- */

/** Label tampilan Sifat Pajak Penghasilan. KEPUTUSAN: label mengikuti kode master; perlu konfirmasi istilah resmi. */
export const TAX_NATURE_LABEL = { FINAL: "Final", NON_FINAL: "Non Final" };

/** Hanya tarif yang sudah SIMULATION_ONLY/VERIFIED dan bertipe persen yang boleh dipakai otomatis. */
export const RATE_USABLE_STATUS = ["SIMULATION_ONLY", "VERIFIED"];

export const toFormItem = (o) => {
  const rateUsable =
    typeof o.defaultRate === "number" && o.rateType === "PERCENTAGE" && RATE_USABLE_STATUS.includes(o.verificationStatus);
  return {
    id: o.id,
    name: o.name,
    jenisPajak: o.taxType,
    kodeObjekPajak: o.code,
    sifatPajak: TAX_NATURE_LABEL[o.taxNature] || o.taxNature || "",
    kap: o.kap, // null jika belum tersedia; tidak dikarang
    tarif: rateUsable ? o.defaultRate : null, // null = BUKAN 0%
    verificationStatus: o.verificationStatus,
  };
};

/** Provider untuk ebupotService (antarmuka masterProvider). */
export const taxObjectMasterProvider = {
  getTaxObjects: async (facility) => ({
    available: true,
    simulation: true, // sumber ini data simulasi, bukan master resmi
    items: (await getTaxObjectsByFacility(facility)).map(toFormItem),
  }),
  // NITKU belum punya sumber data (tidak dikarang).
  getNitkuOptions: async () => ({ available: false, items: [] }),
};
