/**
 * Pengubah .docx -> PDF di browser untuk "Master Template E-TaxZone Polinema" (jsPDF + fflate, tanpa dependensi baru).
 * Membaca XML template yang SUDAH terisi, lalu menggambar ulang persis parameter di dalamnya: ukuran halaman & margin, lebar kolom tabel,
 * isian warna sel, garis (solid/putus-putus), font (Arial -> Helvetica), ukuran/tebal/warna huruf, rata teks, spasi paragraf, logo (gambar template),
 * header/footer (nomor halaman) dan watermark. Mendukung subset OOXML yang dipakai template (tabel satu tingkat, paragraf, gambar inline).
 * Bukan pengganti penuh Word: bila template memakai fitur lain (tabel bersarang, tab selain tab kanan, dsb.) perlu ditambahkan di sini.
 */
import jsPDF from "jspdf";
import { unzipSync, strFromU8 } from "fflate";

const kids = (el, name) => (el ? Array.from(el.childNodes).filter((n) => n.nodeType === 1 && (!name || n.localName === name)) : []);
const kid = (el, name) => kids(el, name)[0] || null;
const W = (el, a = "val") => (el ? el.getAttribute(`w:${a}`) : null);
const num = (v, d = 0) => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? d : Number(v));
const tw = (v) => num(v) / 20; // twip -> pt
const hex = (c) => { const m = /^[0-9a-f]{6}$/i.exec(c || ""); return m ? [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)] : null; };
const parse = (xml) => new DOMParser().parseFromString(xml, "application/xml");

const readBorders = (el) => { // tblBorders / tcBorders
  const out = {};
  kids(el).forEach((b) => { out[b.localName] = { val: W(b), sz: num(W(b, "sz")), color: hex(W(b, "color")) }; });
  return out;
};
const readMar = (el) => { const o = {}; kids(el).forEach((m) => { if (W(m, "w") !== null) o[m.localName] = tw(W(m, "w")); }); return o; };

export const renderDocxToPdf = (bytes) => {
  const files = unzipSync(bytes);
  const read = (n) => (files[n] ? parse(strFromU8(files[n])) : null);
  const doc = read("word/document.xml"); const body = kid(doc.documentElement, "body");
  const rels = {}; Array.from(read("word/_rels/document.xml.rels").getElementsByTagName("Relationship")).forEach((r) => { rels[r.getAttribute("Id")] = r.getAttribute("Target"); });
  const styles = read("word/styles.xml");
  const dsz = num(W(kid(kid(kid(kid(styles.documentElement, "docDefaults"), "rPrDefault"), "rPr"), "sz")), 18) / 2;

  const sect = kid(body, "sectPr");
  const pg = kid(sect, "pgSz"); const mar = kid(sect, "pgMar");
  const PW = tw(W(pg, "w")); const PH = tw(W(pg, "h"));
  const M = { t: tw(W(mar, "top")), r: tw(W(mar, "right")), b: tw(W(mar, "bottom")), l: tw(W(mar, "left")), header: tw(W(mar, "header")), footer: tw(W(mar, "footer")) };
  const titlePg = Boolean(kid(sect, "titlePg"));
  const part = (type, tag) => { const r = kids(sect, tag).find((x) => W(x, "type") === type); return r ? read(`word/${rels[r.getAttribute("r:id")]}`) : null; };
  const hdrs = { default: part("default", "headerReference"), first: part("first", "headerReference") };
  const ftrs = { default: part("default", "footerReference"), first: part("first", "footerReference") };

  const pdf = new jsPDF({ unit: "pt", format: [PW, PH], orientation: "portrait" });
  pdf.deletePage(1); pdf.addPage([PW, PH]);
  const CW = PW - M.l - M.r;
  const imgCache = {};
  const imageOf = (rid) => { if (!imgCache[rid]) imgCache[rid] = files[`word/${rels[rid]}`]; return imgCache[rid]; };

  const setFont = (r) => { pdf.setFont("helvetica", r.b ? "bold" : "normal"); pdf.setFontSize(r.size); };
  const tw_ = (txt, r) => { setFont(r); return pdf.getTextWidth(txt); };

  /** Paragraf -> {before, after, lines:[{h, items, w, baseline}], jc, border, tabRight} */
  const layoutPara = (p, width, ctx) => {
    const ppr = kid(p, "pPr"); const sp = kid(ppr, "spacing"); const jc = W(kid(ppr, "jc")) || "left";
    const lineRule = W(sp, "lineRule") || "auto"; const line = num(W(sp, "line"), 240);
    const before = tw(W(sp, "before")); const after = tw(W(sp, "after"));
    const tabEl = kid(kid(ppr, "tabs"), "tab"); const tabPos = tabEl ? tw(W(tabEl, "pos")) : null;
    const bd = kid(kid(ppr, "pBdr"), "bottom");
    // token
    const toks = []; let field = null;
    kids(p, "r").forEach((r) => {
      const rpr = kid(r, "rPr");
      const st = { b: Boolean(kid(rpr, "b")), size: num(W(kid(rpr, "sz")), dsz * 2) / 2, color: hex(W(kid(rpr, "color"))) || [0, 0, 0] };
      kids(r).forEach((c) => {
        const n = c.localName;
        if (n === "t") { String(c.textContent).split(/(\t|\s+)/).filter((x) => x !== "").forEach((w) => toks.push(w === "\t" ? { tab: true, st } : { text: w, st, space: /^\s+$/.test(w) })); }
        else if (n === "instrText") field = String(c.textContent).trim();
        else if (n === "fldChar" && W(c, "fldCharType") === "end" && field) { toks.push({ text: field === "PAGE" ? String(ctx.page) : String(ctx.pages), st, space: false }); field = null; }
        else if (n === "drawing") {
          const ext = c.getElementsByTagName("wp:extent")[0]; const blip = c.getElementsByTagName("a:blip")[0];
          if (ext && blip) toks.push({ img: imageOf(blip.getAttribute("r:embed")), w: num(ext.getAttribute("cx")) / 12700, h: num(ext.getAttribute("cy")) / 12700, st });
        }
      });
    });
    // baris
    const lines = []; let cur = { items: [], w: 0 };
    const push = () => { lines.push(cur); cur = { items: [], w: 0 }; };
    toks.forEach((t) => {
      if (t.tab) { cur.items.push({ tab: true, st: t.st }); return; }
      const w = t.img ? t.w : tw_(t.text, t.st);
      if (!t.img && !t.space && cur.w + w > width + 0.01 && cur.items.some((i) => !i.space)) {
        while (cur.items.length && cur.items[cur.items.length - 1].space) cur.items.pop(); // buang spasi ujung
        cur.w = cur.items.reduce((a, i) => a + i.w, 0); push();
      }
      if (!t.img && !t.space && w > width) { // token lebih lebar dari kolom: potong per karakter
        let buf = ""; Array.from(t.text).forEach((ch) => { if (tw_(buf + ch, t.st) > width && buf) { cur.items.push({ text: buf, st: t.st, w: tw_(buf, t.st) }); cur.w += tw_(buf, t.st); push(); buf = ""; } buf += ch; });
        if (buf) { cur.items.push({ text: buf, st: t.st, w: tw_(buf, t.st) }); cur.w += tw_(buf, t.st); }
        return;
      }
      if (t.space && !cur.items.length) return; // tanpa spasi di awal baris
      cur.items.push({ ...t, w }); cur.w += w;
    });
    push();
    lines.forEach((l) => {
      const maxSize = Math.max(0, ...l.items.map((i) => (i.img ? 0 : i.st.size))) || dsz;
      const imgH = Math.max(0, ...l.items.map((i) => (i.img ? i.h : 0)));
      let h = Math.max(maxSize * 1.15, imgH);
      if (lineRule === "exact") h = line / 20; else if (lineRule === "atLeast") h = Math.max(h, line / 20); else h *= line / 240;
      l.h = h; l.size = maxSize; l.imgH = imgH;
    });
    const height = before + lines.reduce((a, l) => a + l.h, 0) + after;
    return { before, after, lines, jc, tabPos, bd, height };
  };

  const drawPara = (L, x, y, width) => { // y = atas paragraf (termasuk before)
    let yy = y + L.before;
    L.lines.forEach((l) => {
      const base = yy + l.h - (l.imgH ? 0 : l.size * 0.24);
      let cx = x;
      if (L.jc === "center") cx = x + (width - l.w) / 2; else if (L.jc === "right") cx = x + width - l.w;
      const tabAt = l.items.findIndex((i) => i.tab);
      l.items.forEach((it, idx) => {
        if (it.tab) return;
        if (tabAt >= 0 && idx > tabAt && it === l.items[tabAt + 1]) { // tab kanan: sisa baris rata kanan pada posisi tab
          const rest = l.items.slice(tabAt + 1).reduce((a, i) => a + i.w, 0); cx = x + (L.tabPos || width) - rest;
        }
        if (it.img) { try { pdf.addImage(it.img, "PNG", cx, yy + l.h - it.h, it.w, it.h); } catch (e) { /* gambar gagal: abaikan */ } }
        else if (!it.space) { setFont(it.st); pdf.setTextColor(...it.st.color); pdf.text(it.text, cx, base); }
        cx += it.w;
      });
      yy += l.h;
    });
    if (L.bd && W(L.bd) !== "nil" && W(L.bd) !== "none") { pdf.setDrawColor(...(hex(W(L.bd, "color")) || [0, 0, 0])); pdf.setLineWidth(num(W(L.bd, "sz"), 4) / 8); pdf.line(x, yy + 1.5, x + width, yy + 1.5); }
  };

  const dash = (val) => pdf.setLineDashPattern(val === "dashed" ? [3, 2] : val === "dotted" ? [1, 1.5] : [], 0);
  const edge = (b, x1, y1, x2, y2) => {
    if (!b || !b.val || b.val === "none" || b.val === "nil" || !b.sz) return;
    pdf.setDrawColor(...(b.color || [0, 0, 0])); pdf.setLineWidth(b.sz / 8); dash(b.val); pdf.line(x1, y1, x2, y2); dash("single");
  };

  // ===== halaman
  let pageNo = 1; let y = M.t; const bottom = () => PH - M.b;
  const pageParts = []; // untuk header/footer yang digambar akhir (butuh jumlah halaman)
  const watermark = (h) => {
    const tp = h && Array.from(h.getElementsByTagName("v:textpath")).find((t) => t.getAttribute("string")); if (!tp) return;
    const txt = tp.getAttribute("string"); const shape = tp.parentNode;
    const style = shape.getAttribute("style") || ""; const wpt = num((/width:([\d.]+)pt/.exec(style) || [])[1], 540); const rot = num((/rotation:([\d.]+)/.exec(style) || [])[1], 315);
    const fill = hex((shape.getAttribute("fillcolor") || "").replace("#", "")) || [176, 176, 176];
    const op = num((h.getElementsByTagName("v:fill")[0] || { getAttribute: () => ".4" }).getAttribute("opacity"), 0.4);
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(10); const unit = pdf.getTextWidth(txt) / 10; const size = wpt / unit; pdf.setFontSize(size);
    const ang = (360 - rot) * (Math.PI / 180); const cx = M.l + CW / 2; const cy = M.t + (PH - M.t - M.b) / 2; const tw2 = wpt;
    const ox = cx - (tw2 / 2) * Math.cos(ang) + size * 0.35 * Math.sin(ang); const oy = cy + (tw2 / 2) * Math.sin(ang) + size * 0.35 * Math.cos(ang);
    pdf.saveGraphicsState(); pdf.setGState(new pdf.GState({ opacity: op })); pdf.setTextColor(...fill); pdf.text(txt, ox, oy, { angle: (360 - rot) % 360 }); pdf.restoreGraphicsState();
  };
  const hdrOf = (n) => (titlePg && n === 1 ? hdrs.first : hdrs.default) || hdrs.default;
  const ftrOf = (n) => (titlePg && n === 1 ? ftrs.first : ftrs.default) || ftrs.default;
  const startPage = () => { pageParts.push(pageNo); watermark(hdrOf(pageNo)); y = M.t; };
  const newPage = () => { pdf.addPage([PW, PH]); pageNo += 1; startPage(); };
  startPage();

  const drawHeaderFooter = (n, total) => {
    pdf.setPage(n);
    const h = hdrOf(n); if (h) kids(h.documentElement, "p").forEach((p, i) => { const L = layoutPara(p, CW, { page: n, pages: total }); if (L.lines.some((l) => l.items.length)) drawPara(L, M.l, M.header + (i ? 0 : 0), CW); });
    const f = ftrOf(n); if (f) kids(f.documentElement, "p").forEach((p) => { const L = layoutPara(p, CW, { page: n, pages: total }); drawPara(L, M.l, PH - M.footer - L.height, CW); });
  };

  /** Tata letak tabel (bisa bersarang): {rows:[{cells,rh,tr}], height} */
  const layoutTable = (tbl, ctx) => {
    const tpr = kid(tbl, "tblPr"); const tb = readBorders(kid(tpr, "tblBorders")); const dm = readMar(kid(tpr, "tblCellMar"));
    const grid = kids(kid(tbl, "tblGrid"), "gridCol").map((g) => tw(W(g, "w")));
    const trs = kids(tbl, "tr");
    const rows = trs.map((tr, ri) => {
      const trh = kid(kid(tr, "trPr"), "trHeight");
      let col = 0;
      const cells = kids(tr, "tc").map((tc) => {
        const tcp = kid(tc, "tcPr"); const span = num(W(kid(tcp, "gridSpan")), 1);
        const width = grid.slice(col, col + span).reduce((a, b) => a + b, 0) || tw(W(kid(tcp, "tcW"), "w")); const xs = grid.slice(0, col).reduce((a, b) => a + b, 0); col += span;
        const mg = { top: 0, left: 5.4, bottom: 0, right: 5.4, ...dm, ...readMar(kid(tcp, "tcMar")) };
        const inner = width - mg.left - mg.right;
        const blocks = kids(tc).filter((e) => e.localName === "p" || e.localName === "tbl").map((e) => (e.localName === "p" ? { para: layoutPara(e, inner, ctx) } : { tbl: layoutTable(e, ctx) }));
        const content = blocks.reduce((a, bl) => a + (bl.para ? bl.para.height : bl.tbl.height), 0);
        return { tcp, width, xs, mg, blocks, content, h: content + mg.top + mg.bottom, va: W(kid(tcp, "vAlign")) || "top", first: ri === 0, last: ri === trs.length - 1, cIdx: col - span, n: span };
      });
      let rh = Math.max(0, ...cells.map((c) => c.h));
      if (trh) { const v = tw(W(trh, "val")); rh = W(trh, "hRule") === "exact" ? v : Math.max(rh, v); }
      return { tr, cells, rh, header: Boolean(kid(kid(tr, "trPr"), "tblHeader")) };
    });
    return { rows, grid, tb, height: rows.reduce((a, r) => a + r.rh, 0) };
  };
  const drawRowAt = (T, row, x0, y0) => {
    row.cells.forEach((c) => {
      const x = x0 + c.xs; const sh = hex(W(kid(c.tcp, "shd"), "fill"));
      if (sh) { pdf.setFillColor(...sh); pdf.rect(x, y0, c.width, row.rh, "F"); }
      const cb = readBorders(kid(c.tcp, "tcBorders"));
      const pick = (side, inside) => cb[side] || (inside ? T.tb[inside === "H" ? "insideH" : "insideV"] : T.tb[side]);
      const lastCol = c.cIdx + c.n >= T.grid.length;
      edge(pick("top", c.first ? null : "H"), x, y0, x + c.width, y0);
      edge(pick("bottom", c.last ? null : "H"), x, y0 + row.rh, x + c.width, y0 + row.rh);
      edge(pick("left", c.cIdx === 0 ? null : "V"), x, y0, x, y0 + row.rh);
      edge(pick("right", lastCol ? null : "V"), x + c.width, y0, x + c.width, y0 + row.rh);
      let cy = y0 + c.mg.top; const free = row.rh - c.mg.top - c.mg.bottom - c.content;
      if (c.va === "center") cy += Math.max(0, free / 2); else if (c.va === "bottom") cy += Math.max(0, free);
      c.blocks.forEach((bl) => {
        if (bl.para) { drawPara(bl.para, x + c.mg.left, cy, c.width - c.mg.left - c.mg.right); cy += bl.para.height; }
        else { let ty = cy; bl.tbl.rows.forEach((r) => { drawRowAt(bl.tbl, r, x + c.mg.left, ty); ty += r.rh; }); cy += bl.tbl.height; }
      });
    });
  };
  const drawTable = (tbl) => {
    const T = layoutTable(tbl, { page: pageNo, pages: 0 });
    const headers = T.rows.filter((r) => r.header);
    T.rows.forEach((row) => {
      if (y + row.rh > bottom() && y > M.t + 1) { newPage(); headers.filter((h) => h !== row).forEach((h) => { drawRowAt(T, h, M.l, y); y += h.rh; }); }
      drawRowAt(T, row, M.l, y); y += row.rh;
    });
  };

  kids(body).forEach((el) => {
    if (el.localName === "tbl") drawTable(el);
    else if (el.localName === "p") {
      const L = layoutPara(el, CW, { page: pageNo, pages: 0 });
      if (y + L.height > bottom() && y > M.t + 1) newPage();
      drawPara(L, M.l, y, CW); y += L.height;
    }
  });
  const total = pdf.getNumberOfPages();
  for (let n = 1; n <= total; n += 1) drawHeaderFooter(n, total);
  return pdf;
};
