import { MP_TAX_OBJECT_MASTER } from "./mpTaxObjectMaster";
import { MP_PTKP_OPTIONS } from "./mpPtkpOptions";

const clone = (o) => ({ ...o });

/** Ketiga objek tersedia untuk semua fasilitas (arahan pengguna). Hasil berupa salinan, master tidak bisa termutasi. */
export const getMpTaxObjectsByFacility = (facility) => (facility ? MP_TAX_OBJECT_MASTER.map(clone) : []);
export const getMpTaxObjectById = (id) => {
  const o = MP_TAX_OBJECT_MASTER.find((x) => x.id === id);
  return o ? clone(o) : null;
};
export const getMpTaxObjectByCode = (code) => {
  const o = MP_TAX_OBJECT_MASTER.find((x) => x.kodeObjekPajak === code);
  return o ? clone(o) : null;
};

/** Penyedia master default (data frontend sementara). Status PTKP: 8 pilihan dari client. NITKU TIDAK tersedia sampai backend terhubung. */
export const mpMasterProvider = {
  getTaxObjects: async (facility) => ({ available: true, simulation: true, items: getMpTaxObjectsByFacility(facility) }),
  getPtkpOptions: async () => ({ available: true, simulation: true, items: MP_PTKP_OPTIONS.map((o) => ({ ...o })) }),
  getNitkuOptions: async () => ({ available: false, items: [] }),
};
