/**
 * Data master Faktur Pajak Keluaran (adapter). TIDAK ada data karangan:
 *  - Kode Item & Satuan: daftar belum diberikan -> kosong ("belum tersedia"), sehingga tidak diwajibkan.
 *  - Alamat & Kode Bisnis: dari profil wajib pajak (taxpayer.addresses) bila ada; selain itu "belum tersedia".
 * Nama field kode pos pada profil belum terkonfirmasi (perlu dikonfirmasi).
 */
const join = (a) => [a.address, a.village, a.district, a.city, a.province].filter(Boolean).join(", ");
const kodePosOf = (a) => a.postal_code ?? a.zip_code ?? a.kode_pos ?? "";

export const createKeluaranMaster = ({ kodeItem = { BARANG: [], JASA: [] }, satuan = [] } = {}) => ({
  getAddresses: (taxpayer) => {
    const list = Array.isArray(taxpayer && taxpayer.addresses) ? taxpayer.addresses : [];
    const items = list.filter((a) => join(a)).map((a, i) => ({ value: String(a.id ?? a.address_id ?? i), label: join(a), kodePos: kodePosOf(a) }));
    return { available: items.length > 0, items };
  },
  getBusinessCodes: (taxpayer, alamatId) => {
    const a = createKeluaranMaster().getAddresses(taxpayer).items.find((x) => x.value === alamatId);
    const vals = a && a.kodePos ? [a.kodePos] : [];
    return { available: vals.length > 0, items: vals.map((v) => ({ value: v, label: v })) };
  },
  getKodeItem: (tipe) => { const items = kodeItem[tipe] || []; return { available: items.length > 0, items }; },
  getSatuan: () => ({ available: satuan.length > 0, items: satuan }),
});
export const keluaranMaster = createKeluaranMaster();
