import React, { useCallback, useEffect, useRef, useState } from "react";
import { useHistory } from "react-router-dom";
import { ConfirmDialog } from "../EBupot/BpuDialogs";
import useBeforeUnload from "../EBupot/useBeforeUnload";

/**
 * Peringatan "perubahan belum disimpan" memakai modal desain website (bukan dialog bawaan browser).
 * Hanya aktif bila `when` = true (pengguna benar-benar mengubah/mengisi sesuatu). Mengembalikan elemen dialog untuk dirender.
 */
export default function useLeaveGuard(when) {
  const history = useHistory();
  const [pending, setPending] = useState(null);
  const allow = useRef(false);
  useBeforeUnload(when); // tutup tab / muat ulang
  useEffect(() => {
    if (!when) return undefined;
    const unblock = history.block((location, action) => {
      if (allow.current) return undefined;
      setPending({ location, action });
      return false;
    });
    return unblock;
  }, [when, history]);

  const stay = useCallback(() => setPending(null), []);
  const leave = useCallback(() => {
    const p = pending; setPending(null);
    if (!p) return;
    allow.current = true;
    if (p.action === "REPLACE") history.replace(p.location); else if (p.action === "POP") history.goBack(); else history.push(p.location);
  }, [pending, history]);

  const dialog = (
    <ConfirmDialog open={Boolean(pending)} title="Perubahan Belum Disimpan" tone="primary" confirmLabel="Ya, Tinggalkan" onConfirm={leave} onClose={stay}>
      <p>Perubahan belum disimpan. Tinggalkan halaman ini? Data yang diisi akan hilang.</p>
    </ConfirmDialog>
  );
  return dialog;
}
