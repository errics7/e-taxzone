/* global BigInt */
/**
 * Satu-satunya sumber perhitungan Faktur Pajak Keluaran (tabel, modal, dan ringkasan memakai fungsi ini).
 * Aritmetika baris (harga × kuantitas − diskon) aman dari manual [USUL]. Komponen pajak HANYA dihitung bila ada
 * aturan terverifikasi (lihat keluaranTaxRules); jika tidak, hasilnya `null` — tidak pernah angka tebakan.
 * Seluruh hitungan memakai bilangan bulat (BigInt) agar bebas galat floating point.
 */

const toInt = (n) => BigInt(Math.round(Number(n) || 0));
const QTY_SCALE = 100n; // kuantitas disimpan maks. 2 desimal
const BP = 10000n; // persen × 100 (basis point)

const roundDiv = (num, den, mode = "HALF_UP") => {
  if (den === 0n) return 0n;
  const q = num / den;
  const r = num % den;
  if (mode === "DOWN") return q;
  return r * 2n >= den ? q + 1n : q;
};

export const qtyToHundredths = (qty) => Math.round((Number(qty) || 0) * 100);

/** Nilai sebelum diskon = harga satuan × kuantitas (dibulatkan ke rupiah). */
export const grossOf = (item) => Number(roundDiv(toInt(item.hargaSatuan) * BigInt(qtyToHundredths(item.kuantitas)), QTY_SCALE));

export const calcLine = (item, rule) => {
  const totalHarga = grossOf(item);
  const diskon = Math.round(Number(item.diskon) || 0);
  const nilaiBaris = totalHarga - diskon; // = Total Harga (setelah diskon, sesuai screenshot) = DPP
  const base = { bruto: totalHarga, dppLainManual: item.dppLainManual === true, totalHarga: nilaiBaris, diskon, dpp: nilaiBaris, available: false, dppNilaiLain: null, tarifPpn: null, ppn: null, ppnbm: null };
  if (!rule || nilaiBaris < 0) return base;
  const mode = rule.pembulatan === "DOWN" ? "DOWN" : "HALF_UP";
  const dppBig = BigInt(nilaiBaris);
  // DPP Lainnya: manual (checkbox) -> nilai yang diisi pengguna; otomatis -> mengikuti DPP (atau pecahan aturan bila ada).
  // PPN SELALU dihitung dari DPP Lainnya, bukan dari DPP.
  const manual = item.dppLainManual === true;
  const nl = manual ? toInt(item.dppLain) : rule.dppNilaiLain ? roundDiv(dppBig * BigInt(rule.dppNilaiLain.pembilang), BigInt(rule.dppNilaiLain.penyebut), mode) : dppBig;
  const ppnBase = nl;
  const rateBp = BigInt(Math.round((Number(rule.tarifPpnPersen) || 0) * 100));
  const ppn = roundDiv(ppnBase * rateBp, BP, mode);
  const pbmBp = rule.ppnbmBerlaku ? BigInt(Math.round((Number(item.tarifPpnbm) || 0) * 100)) : 0n;
  const ppnbm = roundDiv(dppBig * pbmBp, BP, mode);
  return { ...base, available: true, dppNilaiLain: Number(nl), tarifPpn: Number(rule.tarifPpnPersen), ppn: Number(ppn), ppnbm: Number(ppnbm) };
};

export const calcTotals = (items, rule) => {
  const lines = items.map((it) => calcLine(it, rule));
  const sum = (k) => lines.reduce((a, l) => a + (l[k] || 0), 0);
  const available = lines.length > 0 && lines.every((l) => l.available);
  const t = {
    available, lines,
    totalHarga: sum("totalHarga"), totalDiskon: sum("diskon"), totalDpp: sum("dpp"),
    totalDppNilaiLain: lines.some((l) => l.dppNilaiLain !== null) ? sum("dppNilaiLain") : null,
    totalPpn: available ? sum("ppn") : null, totalPpnbm: available ? sum("ppnbm") : null,
  };
  t.totalKeseluruhan = available ? t.totalDpp + t.totalPpn + t.totalPpnbm : null;
  return t;
};
