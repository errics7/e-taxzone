/**
 * REFERENSI / SIMULASI Nama Objek Pajak untuk MP, diambil dari tabel perbandingan screenshot Coretax.
 * BUKAN master resmi dan BUKAN sumber produksi. Ganti dengan data backend lewat
 * configureMpService({ masterProvider }). Tidak ada tarif di sini: tarif belum terkonfirmasi.
 */
export const MP_TAX_OBJECT_MASTER = [
  {
    id: "mp-pegawai-tetap",
    name: "Penghasilan yang Diterima atau Diperoleh Pegawai Tetap",
    jenisPajak: "Pasal 21",
    kodeObjekPajak: "21-100-01",
    kap: "411121-100",
    verificationStatus: "REFERENCE_SCREENSHOT",
  },
  {
    id: "mp-pensiunan",
    name: "Penghasilan yang Diterima atau Diperoleh Pensiunan Secara Teratur",
    jenisPajak: "Pasal 21",
    kodeObjekPajak: "21-100-02",
    kap: "411121-100",
    verificationStatus: "REFERENCE_SCREENSHOT",
  },
  {
    id: "mp-daerah-tertentu",
    name: "Penghasilan yang Diterima atau Diperoleh oleh Pegawai Tetap yang Menerima Fasilitas di Daerah Tertentu",
    jenisPajak: "Pasal 21",
    kodeObjekPajak: "21-100-32",
    kap: "411121-100",
    verificationStatus: "REFERENCE_SCREENSHOT",
  },
];
