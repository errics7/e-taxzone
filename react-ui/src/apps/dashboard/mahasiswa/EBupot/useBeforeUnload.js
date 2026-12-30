import { useEffect } from "react";

/**
 * Peringatan standar browser saat menutup tab / memuat ulang / berpindah situs dengan data belum disimpan.
 * Teksnya ditentukan browser (tidak bisa diubah); hanya aktif selama `when` = true.
 * Perpindahan antarhalaman di dalam aplikasi ditangani terpisah (modal desain website).
 */
export default function useBeforeUnload(when) {
  useEffect(() => {
    if (!when) return undefined;
    const handler = (e) => { e.preventDefault(); e.returnValue = ""; return ""; };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [when]);
}
