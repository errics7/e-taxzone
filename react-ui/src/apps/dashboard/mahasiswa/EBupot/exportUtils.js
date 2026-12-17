import * as XLSX from "xlsx";
import jsPDF from "jspdf";

/** Ekspor sisi-klien (tanpa backend) dari data yang sedang tampil. */

const toMatrix = (rows, columns) => [
  columns.map((c) => c.label),
  ...rows.map((r) => columns.map((c) => r[c.key])),
];

export const saveBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const exportCsv = (rows, columns, name) => {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = toMatrix(rows, columns).map((r) => r.map(esc).join(",")).join("\r\n");
  saveBlob(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" }), `${name}.csv`);
};

export const exportExcel = (rows, columns, name) => {
  const ws = XLSX.utils.aoa_to_sheet(toMatrix(rows, columns));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "BPPU");
  XLSX.writeFile(wb, `${name}.xlsx`);
};

export const exportPdf = (rows, columns, name, title) => {
  const doc = new jsPDF({ orientation: "landscape" });
  doc.setFontSize(12);
  doc.text(`${title} (data simulasi)`, 14, 14);
  doc.setFontSize(8);
  const colW = (doc.internal.pageSize.getWidth() - 28) / columns.length;
  let y = 24;
  const line = (cells, bold) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    let h = 5;
    cells.forEach((c, i) => {
      const t = doc.splitTextToSize(String(c ?? ""), colW - 2);
      h = Math.max(h, t.length * 4 + 1);
      doc.text(t, 14 + i * colW, y);
    });
    y += h;
    if (y > 190) { doc.addPage(); y = 14; }
  };
  const [head, ...body] = toMatrix(rows, columns);
  line(head, true);
  body.forEach((r) => line(r, false));
  doc.save(`${name}.pdf`);
};
