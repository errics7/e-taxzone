import { createContext, useContext } from "react";

/**
 * State ringan lintas halaman E-Bupot (hanya frontend/mock).
 * deletedIds: id dokumen "Belum Terbit" yang sudah dihapus pada sesi ini,
 * agar daftar tetap konsisten saat pengguna berpindah submenu.
 */
export const EBupotContext = createContext({
  deletedIds: [],
  markDeleted: () => {},
});

export const useEBupot = () => useContext(EBupotContext);
