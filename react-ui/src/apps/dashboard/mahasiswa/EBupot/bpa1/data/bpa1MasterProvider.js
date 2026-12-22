/**
 * Penyedia master default BPA1.
 *  - Nama Objek Pajak: 3 pilihan + pemetaan Jenis/Kode Pajak DIBERIKAN pengguna (arahan implementasi BPA1).
 *  - Status PTKP: 8 pilihan dari client (sama dengan MP/BP21).
 *  - Jenis Kelamin: dua pilihan umum, perlu konfirmasi client (manual hanya menampilkan contoh "M").
 *  - NITKU pemotong: BELUM tersedia (tidak ada data dummy).
 *  - Nilai PTKP (Rp) dan Kode Penghasilan: BELUM tersedia -> field otomatis tetap kosong.
 * Backend/adapter dapat menggantinya lewat configureBpa1Service({ masterProvider }).
 */
import { MP_PTKP_OPTIONS } from "../../mp/data/mpPtkpOptions";

export const BPA1_TAX_OBJECTS = [
  { id: "PEGAWAI_TETAP", name: "Penghasilan yang Diterima atau Diperoleh Pegawai Tetap", jenisPajak: "Pasal 21", kodeObjekPajak: "21-100-01" },
  { id: "PENSIUNAN_TERATUR", name: "Penghasilan yang Diterima atau Diperoleh Pensiunan Secara Teratur", jenisPajak: "Pasal 21", kodeObjekPajak: "21-100-02" },
  { id: "PEGAWAI_TETAP_DAERAH_TERTENTU", name: "Penghasilan yang Diterima atau Diperoleh Pegawai Tetap yang Menerima Fasilitas di Daerah Tertentu", jenisPajak: "Pasal 21", kodeObjekPajak: "21-100-32" },
];

export const BPA1_GENDER_OPTIONS = [
  { value: "LAKI_LAKI", label: "Laki-laki" },
  { value: "PEREMPUAN", label: "Perempuan" },
];

export const bpa1MasterProvider = {
  getTaxObjects: async () => ({ available: true, simulation: true, items: BPA1_TAX_OBJECTS.map((o) => ({ ...o })) }),
  getPtkpOptions: async () => ({ available: true, simulation: true, items: MP_PTKP_OPTIONS.map((o) => ({ ...o })) }),
  getGenderOptions: async () => ({ available: true, simulation: true, items: BPA1_GENDER_OPTIONS.map((o) => ({ ...o })) }),
  getNitkuOptions: async () => ({ available: false, items: [] }),
};
