/**
 * Adapter bersama untuk service E-Bupot (BPPU, MP): repositori memori & gateway siklus default (tidak terhubung).
 */
import { ServiceError, ERROR_CODES } from "./ebupotErrors";

const newId = () =>
  (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `d-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);

/** Penyimpanan di memori modul. Hanya berisi isian pengguna; bukan pengganti database. */
export const createMemoryDocumentRepository = () => {
  let docs = [];
  return {
    list: async () => docs.slice(),
    get: async (id) => docs.find((d) => d.id === id) || null,
    save: async (doc) => {
      const now = new Date().toISOString();
      const i = doc.id ? docs.findIndex((d) => d.id === doc.id) : -1;
      if (i >= 0) { docs[i] = { ...docs[i], ...doc, updatedAt: now }; return docs[i]; }
      const created = { ...doc, id: newId(), createdAt: now, updatedAt: now };
      docs = [...docs, created];
      return created;
    },
    remove: async (ids) => { docs = docs.filter((d) => !ids.includes(d.id)); },
  };
};

const notConfigured = (operation) => async () => {
  throw new ServiceError(`Endpoint "${operation}" belum terhubung ke backend.`, { code: ERROR_CODES.NOT_CONFIGURED, operation });
};

/**
 * Bentuk yang diusulkan:
 *  issue({ ids, signature })                    -> resolve bila backend sukses menerbitkan
 *  amend({ originalId, payload, signature })    -> backend membuat dokumen pengganti TERKAIT dokumen asli
 *  cancel({ ids, signature })                   -> resolve bila backend sukses membatalkan
 *  download({ id })                             -> resolve { blob: Blob, filename?: string }
 *  getSignerProviders()                         -> { available, items: [{ value, label }] } (selain KO DJP)
 */
export const unavailableLifecycleGateway = {
  issue: notConfigured("issue"),
  amend: notConfigured("amend"),
  cancel: notConfigured("cancel"),
  download: notConfigured("download"),
  getSignerProviders: async () => ({ available: false, items: [] }),
};

