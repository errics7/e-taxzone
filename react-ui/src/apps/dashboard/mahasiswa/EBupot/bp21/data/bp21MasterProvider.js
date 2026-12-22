/**
 * Penyedia master default BP21. Hanya Status PTKP yang tersedia (8 pilihan dari client, sama dengan MP).
 * Nama Objek Pajak dan pemetaannya (Jenis Pajak, Kode, Sifat, DPP, Tarif, KAP-KJS) BELUM diberikan,
 * jadi `available: false` dan tidak ada data rekaan. Saat tersedia, backend/adapter cukup mengembalikan
 *   { available: true, items: [{ id, name, jenisPajak, kodeObjekPajak, sifatPajak, dpp, tarif, kap }] }
 * lewat configureBp21Service({ masterProvider }) tanpa mengubah form.
 */
import { MP_PTKP_OPTIONS } from "../../mp/data/mpPtkpOptions";

export const bp21MasterProvider = {
  getTaxObjects: async () => ({ available: false, items: [] }),
  getPtkpOptions: async () => ({ available: true, simulation: true, items: MP_PTKP_OPTIONS.map((o) => ({ ...o })) }),
  getNitkuOptions: async () => ({ available: false, items: [] }),
};
