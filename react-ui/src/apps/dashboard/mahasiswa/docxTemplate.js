/**
 * Mesin pengisi template .docx (Master Template E-TaxZone Polinema).
 * Hanya mengganti placeholder {{nama}} di XML template; tata letak, font, warna, logo, dan teks tetap milik template.
 *  - {{kunci}}                  : diganti nilai (di-escape XML). Nilai kosong/tidak ada -> "-" (kecuali kunci di `blank`).
 *  - {{#kunci}} ... {{/kunci}}  : (a) di satu baris tabel (sel pertama s.d. terakhir) -> baris diulang per item bila nilainya array,
 *                                  atau dihapus bila false; (b) paragraf penanda terpisah -> blok dihapus bila false;
 *                                  (c) blok = satu tabel penuh -> tabel dihapus bila false.
 * Penanda blok dan catatan "BLOK KONDISIONAL" milik template tidak pernah ikut tercetak.
 * Zip memakai fflate (dependensi bawaan jspdf), jadi tidak ada dependensi baru.
 */
import { unzipSync, zipSync, strFromU8, strToU8 } from "fflate";

export const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const textOf = (xml) => xml.replace(/<[^>]+>/g, "");

const paraBounds = (xml, i) => {
  const a = Math.max(xml.lastIndexOf("<w:p>", i), xml.lastIndexOf("<w:p ", i));
  const b = xml.indexOf("</w:p>", i) + 6;
  return [a, b];
};
const rowBounds = (xml, i) => {
  const a = Math.max(xml.lastIndexOf("<w:tr>", i), xml.lastIndexOf("<w:tr ", i));
  const b = xml.indexOf("</w:tr>", i) + 7;
  return [a, b];
};
const stripTags = (xml, key) => xml.split(`{{#${key}}}`).join("").split(`{{/${key}}}`).join("");
const fillScalars = (xml, data, blank, dropSep) => {
  let out = xml;
  dropSep.forEach((k) => { if (!data[k]) out = out.split(`{{${k}}}, `).join(""); });
  return out.replace(/\{\{([a-z0-9_]+)\}\}/g, (_, k) => {
    const v = data[k];
    if (v === undefined || v === null || String(v).trim() === "") return blank.includes(k) || dropSep.includes(k) ? "" : "-";
    return esc(v);
  });
};

const processSections = (xml, data) => {
  let out = xml;
  // catatan internal template
  out = out.replace(/<w:p[ >](?:(?!<\/w:p>)[\s\S])*?BLOK KONDISIONAL(?:(?!<\/w:p>)[\s\S])*?<\/w:p>/g, "");
  const keys = Array.from(new Set((out.match(/\{\{#[a-z0-9_]+\}\}/g) || []).map((t) => t.slice(3, -2))));
  keys.forEach((key) => {
    const open = `{{#${key}}}`; const close = `{{/${key}}}`;
    const oi = out.indexOf(open); const ci = out.indexOf(close, oi);
    if (oi < 0 || ci < 0) { out = stripTags(out, key); return; }
    const val = data[key]; const isList = Array.isArray(val);
    const [pA, pAEnd] = paraBounds(out, oi);
    const markerOnly = textOf(out.slice(pA, pAEnd)).trim() === open; // penanda berdiri sendiri di paragrafnya -> mode paragraf/tabel
    const [ro, roEnd] = rowBounds(out, oi); const [rc] = rowBounds(out, ci);
    if (!markerOnly && ro >= 0 && ro === rc && ro < oi && roEnd > ci) { // mode baris
      const row = out.slice(ro, roEnd);
      let repl = "";
      if (isList) repl = val.map((item) => fillScalars(stripTags(row, key), { ...data, ...item }, [], [])).join("");
      else if (val) repl = stripTags(row, key);
      out = out.slice(0, ro) + repl + out.slice(roEnd);
      return;
    }
    const [po] = paraBounds(out, oi); const [, pcEnd] = paraBounds(out, ci);
    const ts = out.lastIndexOf("<w:tbl>", oi); const te = out.indexOf("</w:tbl>", ci) + 8;
    const insideTable = ts >= 0 && out.lastIndexOf("</w:tbl>", oi) < ts;
    if (insideTable && textOf(out.slice(ts, te)).startsWith(open) && textOf(out.slice(ts, te)).trimEnd().endsWith(close)) { // mode tabel
      out = out.slice(0, ts) + (val ? stripTags(out.slice(ts, te), key) : "") + out.slice(te);
      return;
    }
    if (val) { // mode paragraf: hanya hapus paragraf penanda
      const [, poEnd] = paraBounds(out, oi);
      let res = out; const cStart = paraBounds(res, ci)[0];
      res = res.slice(0, cStart) + res.slice(pcEnd); res = res.slice(0, po) + res.slice(poEnd); out = res;
    } else out = out.slice(0, po) + out.slice(pcEnd);
  });
  return out;
};

/** bytes: Uint8Array .docx; data: {kunci: nilai | boolean | array}; opts.blank: kunci yang boleh kosong; opts.dropSep: kunci yang, bila kosong, menghilangkan ", " sesudahnya. */
export const fillDocx = (bytes, data, { blank = ["qr_code", "qr_ttd"], dropSep = ["kota_faktur"] } = {}) => {
  const files = unzipSync(bytes);
  const out = {};
  Object.keys(files).forEach((name) => {
    if (/^word\/(document|header\d*|footer\d*)\.xml$/.test(name)) {
      out[name] = strToU8(fillScalars(processSections(strFromU8(files[name]), data), data, blank, dropSep));
    } else out[name] = [files[name], { level: /\.(png|jpe?g)$/i.test(name) ? 0 : 6 }];
  });
  return zipSync(out);
};

export const b64ToBytes = (b64) => { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i += 1) u[i] = bin.charCodeAt(i); return u; };

/** Muat template terbundel (chunk terpisah, hanya diunduh saat dokumen diunduh). kind: bppu|bp21|bpa1|keluaran|masukan */
const LOADERS = {
  bppu: () => import("./docxTemplates/bppu"), bp21: () => import("./docxTemplates/bp21"), bpa1: () => import("./docxTemplates/bpa1"),
  keluaran: () => import("./docxTemplates/fakturKeluaran"), masukan: () => import("./docxTemplates/fakturMasukan"),
};
export const loadTemplate = async (kind) => b64ToBytes((await LOADERS[kind]()).default);
export const buildDocxBlob = async (kind, data) => new Blob([fillDocx(await loadTemplate(kind), data)], { type: DOCX_MIME });

/** PDF dari template yang sudah terisi (layout mengikuti isi .docx template). */
export const buildPdfBlob = async (kind, data) => {
  const { renderDocxToPdf } = await import("./docxToPdf");
  return renderDocxToPdf(fillDocx(await loadTemplate(kind), data)).output("blob");
};
