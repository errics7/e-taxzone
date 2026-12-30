import React, { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogActions, DialogTitle, IconButton } from "@mui/material";
import { Close } from "@mui/icons-material";
import { TextInput, MoneyInput, describe } from "../../EBupot/BpuFormFields";
import { sanitizePercentText, parsePercent, formatPercent } from "../../EBupot/formatUtils";
import { BTN_PRIMARY, BTN_OUTLINE } from "../ui";
import { Field } from "../EFakturFields";
import { calcLine, TARIF_PPN_PERSEN } from "./masukanCalculation";
import { validateItem, newItem } from "./masukanLogic";

function QtyInput({ id, value, onChange, invalid, describedBy }) {
  const [text, setText] = useState(formatPercent(value));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (parsePercent(text) !== value) setText(formatPercent(value)); }, [value]);
  return (
    <input id={id} type="text" inputMode="decimal" autoComplete="off" value={text} aria-invalid={invalid || undefined} aria-describedby={describedBy}
      onChange={(e) => { const t = sanitizePercentText(e.target.value).replace(/(,\d{2}).*/, "$1"); setText(t); onChange(parsePercent(t)); }}
      className={`text-sm border rounded px-2 py-1.5 bg-white w-full text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500 ${invalid ? "border-red-500" : "border-gray-300"}`} />
  );
}
const Auto = ({ children = "Otomatis" }) => <span className="ml-2 align-middle text-[11px] font-medium text-blue-900 bg-blue-50 border border-blue-200 rounded px-1.5 py-0.5">{children}</span>;

/** Modal Tambah/Edit Barang/Jasa Pajak Masukan (terpisah dari Pajak Keluaran). */
export default function MasukanItemModal({ open, item, editing, only, onSave, onClose }) {
  const [it, setIt] = useState(newItem);
  const [errors, setErrors] = useState({});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) { setIt(item ? { ...item } : newItem()); setErrors({}); } }, [open]);
  const set = (k, v) => setIt((p) => ({ ...p, [k]: v }));
  const calc = useMemo(() => calcLine(it), [it]);
  const isJasa = it.tipe === "JASA";
  const e = errors;

  const toggleDppLain = (checked) => setIt((p) => {
    if (!checked) return { ...p, dppLainManual: false }; // nilai manual tetap tersimpan agar tidak hilang bila dicentang lagi
    return { ...p, dppLainManual: true, dppLain: p.dppLain === null || p.dppLain === undefined ? calcLine(p).dppLain : p.dppLain };
  });
  const save = () => {
    const er = validateItem(it, { only });
    setErrors(er);
    if (Object.keys(er).length) return;
    onSave({ ...it, nama: it.nama.trim(), kodeItem: String(it.kodeItem || "").trim(), satuan: String(it.satuan || "").trim(), diskon: it.diskon || 0, ppnbm: it.ppnbm || 0 });
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md" scroll="paper" aria-labelledby="item-modal-title">
      <DialogTitle id="item-modal-title" sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "1.05rem", fontWeight: 600 }}>
        {editing ? "Edit Barang/Jasa" : "Tambah Barang/Jasa"}
        <IconButton aria-label="Tutup" onClick={onClose} size="small"><Close fontSize="small" /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-blue-900">Detail Transaksi</h3>
            <fieldset>
              <legend className="text-sm text-gray-700 mb-1">Tipe<span className="text-red-600" aria-hidden="true"> *</span></legend>
              <div className="flex gap-6">
                {[["BARANG", "Barang"], ["JASA", "Jasa"]].map(([v, l]) => (
                  <label key={v} className="flex items-center gap-2 text-sm">
                    <input type="radio" name="tipe-item" value={v} checked={it.tipe === v} disabled={Boolean(only) && only !== v} onChange={() => set("tipe", v)} /> {l}
                  </label>
                ))}
              </div>
              {only && <p className="text-xs text-amber-700 mt-1">Kode transaksi ini hanya mengizinkan Barang.</p>}
              {e.tipe && <p role="alert" className="text-xs text-red-600 mt-1">{e.tipe}</p>}
            </fieldset>
            <Field id="item-nama" label={isJasa ? "Nama Jasa" : "Nama Barang"} required error={e.nama}>
              <TextInput id="item-nama" value={it.nama} onChange={(v) => set("nama", v)} invalid={Boolean(e.nama)} describedBy={describe("item-nama", { error: e.nama })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field id="item-kode" label="Kode Item"><TextInput id="item-kode" value={it.kodeItem} maxLength={50} onChange={(v) => set("kodeItem", v)} /></Field>
              <Field id="item-satuan" label="Satuan"><TextInput id="item-satuan" value={it.satuan} maxLength={30} onChange={(v) => set("satuan", v)} /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field id="item-harga" label="Harga Satuan" required error={e.hargaSatuan}>
                <MoneyInput id="item-harga" value={it.hargaSatuan} onChange={(v) => set("hargaSatuan", v)} invalid={Boolean(e.hargaSatuan)} describedBy={describe("item-harga", { error: e.hargaSatuan })} />
              </Field>
              <Field id="item-qty" label="Kuantitas" required error={e.kuantitas}>
                <QtyInput id="item-qty" value={it.kuantitas} onChange={(v) => set("kuantitas", v)} invalid={Boolean(e.kuantitas)} describedBy={describe("item-qty", { error: e.kuantitas })} />
              </Field>
            </div>
            <Field id="item-diskon" label="Diskon" error={e.diskon}>
              <MoneyInput id="item-diskon" value={it.diskon} onChange={(v) => set("diskon", v)} invalid={Boolean(e.diskon)} describedBy={describe("item-diskon", { error: e.diskon })} />
            </Field>
            <Field id="item-total" label={<>Total Harga<Auto /></>}><MoneyInput id="item-total" value={calc.totalHarga} disabled onChange={() => {}} /></Field>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-blue-900">Detail DPP dan Pajak</h3>
            <Field id="item-dpp" label={<>DPP{!it.dppManual && <Auto>Otomatis dari Total Harga</Auto>}</>} error={e.dpp}
              hint={it.dppManual ? undefined : undefined}>
              <MoneyInput id="item-dpp" value={calc.dpp} onChange={(v) => setIt((p) => ({ ...p, dppManual: true, dpp: v }))} invalid={Boolean(e.dpp)} describedBy={describe("item-dpp", { error: e.dpp })} />
              {it.dppManual && (
                <button type="button" className="mt-1 text-xs text-blue-900 underline" onClick={() => setIt((p) => ({ ...p, dppManual: false, dpp: null }))}>Kembalikan ke nilai otomatis (Total Harga)</button>
              )}
            </Field>
            <label className="flex items-center gap-2 text-sm text-gray-800">
              <input id="item-dpplain-manual" type="checkbox" checked={Boolean(it.dppLainManual)} onChange={(ev) => toggleDppLain(ev.target.checked)} /> Isi DPP Lainnya secara manual
            </label>
            <Field id="item-dpplain" label={<>DPP Lainnya{!it.dppLainManual && <Auto>Mengikuti DPP</Auto>}</>} error={e.dppLain}>
              <MoneyInput id="item-dpplain" value={calc.dppLain} disabled={!it.dppLainManual} onChange={(v) => set("dppLain", v)} invalid={Boolean(e.dppLain)} describedBy={describe("item-dpplain", { error: e.dppLain })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field id="item-tarif" label="Tarif PPN"><div id="item-tarif" role="status" className="flex items-center justify-end min-h-[34px] text-sm border border-gray-300 rounded px-2 py-1.5 bg-gray-100 text-gray-800">{TARIF_PPN_PERSEN}%</div></Field>
              <Field id="item-ppn" label={<>Jumlah PPN<Auto /></>}><MoneyInput id="item-ppn" value={calc.ppn} disabled onChange={() => {}} /></Field>
            </div>
            <p className="text-xs text-gray-500">PPN = DPP Lainnya × {TARIF_PPN_PERSEN}%, dihitung otomatis.</p>
            <Field id="item-ppnbm" label="PPnBM (nominal)" error={e.ppnbm} hint={undefined}>
              <MoneyInput id="item-ppnbm" value={it.ppnbm} onChange={(v) => set("ppnbm", v)} invalid={Boolean(e.ppnbm)} describedBy={describe("item-ppnbm", { error: e.ppnbm })} />
              <p className="mt-1 text-xs text-gray-500">Diisi manual; tidak dihitung otomatis.</p>
            </Field>
          </div>
        </div>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <button type="button" onClick={onClose} className={BTN_OUTLINE}>Batal</button>
        <button type="button" onClick={save} className={BTN_PRIMARY}>Simpan Item</button>
      </DialogActions>
    </Dialog>
  );
}
