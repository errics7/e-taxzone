/**
 * Logika murni modal Sign Document (tanpa React/DOM) agar bisa diuji.
 * Kredensial TIDAK disimpan di mana pun oleh modul ini: hanya divalidasi dan diteruskan.
 */

export const SIGNING_TYPE = { value: "TAX_PAYER_SIGNATURE", label: "Tax Payer Signature" };

/** KO DJP disebut di manual. Penyedia sertifikat elektronik lain berasal dari backend. */
export const KO_DJP = { value: "KO_DJP", label: "KO DJP" };

export const SIGN_MODE = { ISSUE: "issue", AMEND: "amend", CANCEL: "cancel" };

export const emptySignature = () => ({ providerId: "", signerId: "", signerPassword: "" });

/** Petunjuk isian bergantung pada penyedia (sesuai manual). */
export const credentialHints = (providerId) => {
  if (providerId === KO_DJP.value) return { id: "Isi dengan NIK.", password: "Isi dengan Passphrase." };
  if (providerId) return { id: "Isi dengan identitas sesuai penyedia sertifikat elektronik.", password: "Isi dengan password sertifikat elektronik." };
  return { id: undefined, password: undefined };
};

export const validateSignature = (sig) => {
  const e = {};
  if (!sig.providerId) e.providerId = "Signer Provider wajib dipilih.";
  if (!String(sig.signerId || "").trim()) e.signerId = "Signer ID wajib diisi.";
  if (!sig.signerPassword) e.signerPassword = sig.providerId === KO_DJP.value ? "Passphrase wajib diisi." : "Signer Password wajib diisi.";
  return e;
};

/** Objek yang diteruskan ke service/gateway. Password tidak di-trim (spasi bisa bagian dari sandi). */
export const toSignaturePayload = (sig) => ({
  signingType: SIGNING_TYPE.value,
  providerId: sig.providerId,
  signerId: String(sig.signerId).trim(),
  signerPassword: sig.signerPassword,
});

export const SIGN_COPY = {
  [SIGN_MODE.ISSUE]: {
    note: (n) => `Menandatangani ${n} dokumen untuk diterbitkan.`,
    success: "Data successfully issued!",
    failure: "Penerbitan gagal. Status dokumen tidak berubah.",
  },
  [SIGN_MODE.AMEND]: {
    note: () => "Menandatangani bukti pemotongan pengganti. Dokumen asli tidak diubah sebelum penandatanganan berhasil.",
    success: "Replacement document successfully issued!",
    failure: "Penerbitan dokumen pengganti gagal. Dokumen asli tidak berubah.",
  },
  [SIGN_MODE.CANCEL]: {
    note: (n) => `Menandatangani pembatalan ${n} dokumen. Dokumen tidak dihapus; akan dipindahkan ke Tidak Valid setelah berhasil.`,
    success: "Data successfully cancelled!",
    failure: "Pembatalan gagal. Status dokumen tetap Diterbitkan.",
  },
};
