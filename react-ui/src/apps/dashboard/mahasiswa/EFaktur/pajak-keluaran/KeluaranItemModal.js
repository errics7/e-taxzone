import React, { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogActions, DialogTitle, IconButton } from "@mui/material";
import { Close } from "@mui/icons-material";
import Combobox from "../../EBupot/Combobox";
import { TextInput, MoneyInput, PercentInput, describe } from "../../EBupot/BpuFormFields";
import { sanitizePercentText, parsePercent, formatPercent } from "../../EBupot/formatUtils";
import { BTN_PRIMARY, BTN_OUTLINE } from "../ui";
import { Field, ReadOnlyValue } from "../EFakturFields";
import { calcLine } from "./keluaranCalculation";
import { validateItem, newItem } from "./keluaranFormLogic";
import { keluaranMaster } from "./keluaranMaster";

/** Kuantitas: angka dengan maks. 2 desimal; nilai ke atas berupa angka. */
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

/** Modal Tambah/Edit Barang/Jasa. Rule = aturan pajak terverifikasi (atau null -> hasil pajak "Belum tersedia"). */
export default function KeluaranItemModal({ open, item, editing, rule, only, onSave, onClose }) {
  const [it, setIt] = useState(newItem);
  const [errors, setErrors] = useState({});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) { setIt(item ? { ...item } : newItem()); setErrors({}); } }, [open]);
  const set = (k, v) => setIt((p) => ({ ...p, [k]: v }));

  const kodeItem = keluaranMaster.getKodeItem(it.tipe);
  const satuan = keluaranMaster.getSatuan();
  const ctx = { satuanRequired: satuan.available, kodeItemRequired: kodeItem.available, only };
  const calc = useMemo(() => calcLine(it, rule), [it, rule]);
  const isJasa = it.tipe === "JASA";
  const namaLabel = isJasa ? "Nama Jasa" : "Nama Barang";

  // Centang: isi awal = DPP saat ini (atau nilai manual sebelumnya bila pernah diisi). Hapus centang: nilai manual tetap disimpan, tetapi tidak dipakai.
  const toggleManual = (on) => setIt((p) => ({ ...p, dppLainManual: on, dppLain: on && (p.dppLain === null || p.dppLain === undefined) ? (calcLine(p, rule).dppNilaiLain ?? calcLine(p, rule).dpp) : p.dppLain }));

  const save = () => {
    const e = validateItem(it, ctx);
    setErrors(e);
    if (Object.keys(e).length) return;
    onSave({ ...it, nama: it.nama.trim(), diskon: it.diskon || 0, tarifPpnbm: it.tarifPpnbm || 0, dppLainManual: Boolean(it.dppLainManual) });
  };
  const e = errors;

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
                    <input type="radio" name="tipe-item" value={v} checked={it.tipe === v} disabled={Boolean(only) && only !== v}
                      onChange={() => setIt((p) => ({ ...p, tipe: v, kodeItem: "" }))} /> {l}
                  </label>
                ))}
              </div>
              {only && <p className="text-xs text-amber-700 mt-1">Kode transaksi ini hanya mengizinkan Barang.</p>}
              {e.tipe && <p role="alert" className="text-xs text-red-600 mt-1">{e.tipe}</p>}
            </fieldset>
            <Field id="item-nama" label={namaLabel} required error={e.nama}>
              <TextInput id="item-nama" value={it.nama} onChange={(v) => set("nama", v)} invalid={Boolean(e.nama)} describedBy={describe("item-nama", { error: e.nama })} />
            </Field>
            <Field id="item-kode" label="Kode Item" required={kodeItem.available} error={e.kodeItem}
              hint={kodeItem.available ? undefined : `Daftar kode ${isJasa ? "jasa" : "barang"} belum tersedia.`}>
              <Combobox id="item-kode" value={it.kodeItem} options={kodeItem.items} onChange={(v) => set("kodeItem", v)} disabled={!kodeItem.available} searchable
                placeholder={kodeItem.available ? "Pilih Kode Item" : "Belum tersedia"} />
            </Field>
            <Field id="item-satuan" label="Satuan" required={satuan.available} error={e.satuan} hint={satuan.available ? undefined : "Daftar satuan belum tersedia."}>
              <Combobox id="item-satuan" value={it.satuan} options={satuan.items} onChange={(v) => set("satuan", v)} disabled={!satuan.available} searchable
                placeholder={satuan.available ? "Pilih Satuan" : "Belum tersedia"} />
            </Field>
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
            <Field id="item-total" label="Total Harga"><ReadOnlyValue id="item-total" value={calc.totalHarga} /></Field>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-blue-900">Detail Pajak</h3>
            {!rule && <p role="status" className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-2">Aturan pajak untuk kode transaksi &amp; tanggal faktur ini belum terkonfirmasi, sehingga DPP Nilai Lain, PPN, dan PPnBM tidak dihitung.</p>}
            <Field id="item-dpp" label="DPP (Dasar Pengenaan Pajak)"><ReadOnlyValue id="item-dpp" value={calc.dpp} /></Field>
            <div>
              <label className="flex items-center gap-2 text-sm text-gray-700 mb-2">
                <input id="item-dpplain-manual" type="checkbox" checked={Boolean(it.dppLainManual)} onChange={(ev) => toggleManual(ev.target.checked)} />
                Isi DPP Lainnya secara manual
              </label>
              <Field id="item-dppnl" label="DPP Nilai Lain" required={Boolean(it.dppLainManual)} error={e.dppLain}>
                {it.dppLainManual
                  ? <MoneyInput id="item-dppnl" value={it.dppLain} onChange={(v) => set("dppLain", v)} invalid={Boolean(e.dppLain)} describedBy={describe("item-dppnl", { error: e.dppLain })} />
                  : <ReadOnlyValue id="item-dppnl" value={rule ? calc.dppNilaiLain ?? calc.dpp : null} />}
              </Field>
              <p className="text-xs text-gray-500 mt-1">PPN dihitung dari DPP Nilai Lain, bukan dari DPP.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field id="item-tarif" label="Tarif PPN (%)"><ReadOnlyValue id="item-tarif" value={calc.tarifPpn} money={false} suffix="%" /></Field>
              <Field id="item-ppn" label="Jumlah PPN"><ReadOnlyValue id="item-ppn" value={calc.ppn} /></Field>
              <Field id="item-pbmrate" label="Tarif PPnBM (%)" error={e.tarifPpnbm}>
                <PercentInput id="item-pbmrate" value={it.tarifPpnbm} onChange={(v) => set("tarifPpnbm", v)} invalid={Boolean(e.tarifPpnbm)} disabled={Boolean(rule) && !rule.ppnbmBerlaku}
                  describedBy={describe("item-pbmrate", { error: e.tarifPpnbm })} />
              </Field>
              <Field id="item-pbm" label="Jumlah PPnBM"><ReadOnlyValue id="item-pbm" value={calc.ppnbm} /></Field>
            </div>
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
