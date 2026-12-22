/**
 * Pilihan Status PTKP untuk form MP, urutan persis sesuai screenshot referensi dari client.
 * Data frontend sementara; ganti dengan data backend lewat configureMpService({ masterProvider }).
 * Tidak ada pilihan lain yang boleh ditambahkan tanpa konfirmasi.
 */
export const MP_PTKP_VALUES = ["TK/0", "TK/1", "TK/2", "TK/3", "K/0", "K/1", "K/2", "K/3"];
export const MP_PTKP_OPTIONS = MP_PTKP_VALUES.map((v) => ({ value: v, label: v }));
