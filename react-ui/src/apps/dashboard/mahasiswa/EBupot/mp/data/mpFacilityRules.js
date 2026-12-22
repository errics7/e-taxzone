/**
 * Aturan isian per Fasilitas Pajak (MP). Berupa DATA, bukan logika tersebar, supaya mudah
 * dipindahkan ke database/backend: ganti isi `MP_FACILITY_RULES` dengan hasil API, bentuknya tetap.
 *
 *  editable : field mana yang boleh diisi pengguna setelah fasilitas dipilih.
 *  reset    : nilai awal saat fasilitas dipilih. `null` = kosong (diisi pengguna);
 *             angka = nilai PLACEHOLDER sementara (BELUM terverifikasi, menunggu konfirmasi).
 *
 * Sebelum fasilitas dipilih seluruh isian terkunci (lihat getFacilityRule(""))
 */
import { FACILITY } from "../../bpuConstants";

export const PLACEHOLDER_NOTE = "Nilai 0 bersifat sementara, menunggu konfirmasi aturan perhitungan resmi.";

export const MP_FACILITY_RULES = {
  [FACILITY.OTHER]: {
    editable: { objek: true, bruto: true, tarif: true, pph: false }, // PPh dihitung otomatis
    reset: { tarif: null, pph: null },
  },
  [FACILITY.DTP]: {
    editable: { objek: true, bruto: true, tarif: false, pph: false },
    reset: { tarif: 0, pph: 0 },
  },
  [FACILITY.NONE]: {
    editable: { objek: true, bruto: true, tarif: false, pph: false },
    reset: { tarif: 0, pph: 0 },
  },
};

const LOCKED = { editable: { objek: false, bruto: false, tarif: false, pph: false }, reset: { tarif: null, pph: null } };

export const getFacilityRule = (facility) => MP_FACILITY_RULES[facility] || LOCKED;
