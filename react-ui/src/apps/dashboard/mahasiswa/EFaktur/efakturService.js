/**
 * Service E-Faktur (adapter, pola sama dengan E-Bupot). Tahap UI/UX: belum ada backend.
 * - loadList: mengembalikan hanya isi repositori memori (kosong). Tidak ada data contoh palsu.
 * - Semua aksi bisnis (kirim, ubah, hapus, pengganti, batal) -> BACKEND_NOT_CONFIGURED, tidak pernah dianggap sukses.
 */
import { createMemoryDocumentRepository } from "../EBupot/serviceAdapters";
import { ServiceError, ERROR_CODES } from "../EBupot/ebupotErrors";

export const createEfakturService = ({ repository = createMemoryDocumentRepository() } = {}) => ({
  async loadList(kind /* "keluaran" | "masukan" */, filters = {}) {
    const all = await repository.list();
    const rows = all.filter((d) => d.kind === kind);
    return { rows, total: rows.length, filters };
  },
  async loadDashboard() {
    const all = await repository.list();
    return { total: all.length };
  },
  async perform(operation) {
    throw new ServiceError(`Aksi "${operation}" belum terhubung ke backend.`, { code: ERROR_CODES.NOT_CONFIGURED, operation });
  },
});

export const efakturService = createEfakturService();
