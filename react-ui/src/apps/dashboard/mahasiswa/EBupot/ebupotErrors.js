/**
 * Error terstruktur untuk service E-Bupot. Logika murni (tanpa React/DOM) agar dapat diuji.
 *
 * Tujuan: saat proses gagal, pengembang bisa langsung tahu DI MANA gagalnya
 * (operasi, kode, status HTTP, pesan backend, endpoint).
 *
 * KEAMANAN: report hanya memuat method + URL + status + pesan. Body request, header,
 * dan kredensial penandatanganan TIDAK PERNAH diambil dari error.
 */

export const ERROR_CODES = {
  NOT_CONFIGURED: "BACKEND_NOT_CONFIGURED",
  NETWORK: "NETWORK_ERROR",
  HTTP: "HTTP_ERROR",
  VALIDATION: "CLIENT_VALIDATION",
  UNEXPECTED: "UNEXPECTED_ERROR",
};

export class ServiceError extends Error {
  constructor(message, { code = ERROR_CODES.UNEXPECTED, operation, status, backendMessage, method, url, requestId } = {}) {
    super(message);
    this.name = "ServiceError";
    this.code = code;
    this.operation = operation;
    this.status = status;
    this.backendMessage = backendMessage;
    this.method = method;
    this.url = url;
    this.requestId = requestId;
  }
}

const MAX = 500;
const clip = (v) => {
  if (v == null) return undefined;
  const s = typeof v === "string" ? v : (() => { try { return JSON.stringify(v); } catch (e) { return String(v); } })();
  return s.length > MAX ? `${s.slice(0, MAX)}…` : s;
};

const pickBackendMessage = (data) => {
  if (!data) return undefined;
  if (typeof data === "string") return clip(data);
  return clip(data.message || data.error || data.errors || data.detail);
};

/** Ubah error apa pun (axios, ServiceError, Error biasa) menjadi ServiceError. */
export const normalizeError = (e, operation) => {
  if (e instanceof ServiceError) {
    if (!e.operation) e.operation = operation;
    return e;
  }
  if (e && e.response) {
    const r = e.response;
    return new ServiceError(`Server menolak permintaan (HTTP ${r.status}).`, {
      code: ERROR_CODES.HTTP, operation, status: r.status,
      backendMessage: pickBackendMessage(r.data),
      method: e.config?.method ? String(e.config.method).toUpperCase() : undefined,
      url: clip(e.config?.url),
      requestId: r.headers && (r.headers["x-request-id"] || r.headers["x-correlation-id"]),
    });
  }
  if (e && e.request) {
    return new ServiceError("Tidak dapat menjangkau server (tidak ada respons).", {
      code: ERROR_CODES.NETWORK, operation,
      method: e.config?.method ? String(e.config.method).toUpperCase() : undefined,
      url: clip(e.config?.url),
    });
  }
  return new ServiceError((e && e.message) || "Terjadi kesalahan yang tidak terduga.", { code: ERROR_CODES.UNEXPECTED, operation });
};

const hintFor = (err) => {
  if (err.code === ERROR_CODES.NOT_CONFIGURED) return "Adapter backend belum dihubungkan. Sambungkan lewat configureEbupotService({ lifecycleGateway, documentRepository, masterProvider }) di ebupotService.js.";
  if (err.code === ERROR_CODES.NETWORK) return "Periksa koneksi dan alamat server (API.HOST), lalu cek tab Network pada DevTools.";
  if (err.code === ERROR_CODES.VALIDATION) return "Permintaan tidak dikirim karena isian belum valid di sisi frontend.";
  if (err.status === 401 || err.status === 403) return "Sesi berakhir atau tidak punya hak akses. Cek token dan otorisasi akun.";
  if (err.status === 404) return "Endpoint atau dokumen tidak ditemukan. Cek path endpoint dan id dokumen.";
  if (err.status === 409) return "Konflik status dokumen di backend. Muat ulang daftar lalu coba lagi.";
  if (err.status === 400 || err.status === 422) return "Backend menolak data yang dikirim. Cek pesan backend dan bentuk payload.";
  if (err.status >= 500) return "Kesalahan di sisi server. Cek log backend dengan waktu dan request id di bawah.";
  return undefined;
};

/** Ringkasan siap tampil + teks siap salin untuk laporan bug. */
export const buildErrorReport = (input, now = new Date()) => {
  const err = input instanceof ServiceError ? input : normalizeError(input);
  const lines = [
    ["Operasi", err.operation],
    ["Kode", err.code],
    ["Status HTTP", err.status != null ? String(err.status) : undefined],
    ["Permintaan", err.method || err.url ? [err.method, err.url].filter(Boolean).join(" ") : undefined],
    ["Pesan backend", err.backendMessage],
    ["Request ID", err.requestId],
    ["Waktu", now.toISOString()],
  ].filter(([, v]) => v);
  const hint = hintFor(err);
  const text = [`E-Bupot BPPU: ${err.message}`, ...lines.map(([k, v]) => `${k}: ${v}`), hint ? `Saran: ${hint}` : null].filter(Boolean).join("\n");
  return { message: err.message, lines: lines.map(([label, value]) => ({ label, value })), hint, text };
};
