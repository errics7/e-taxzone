import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useHistory, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import useLeaveGuard from "../useLeaveGuard";
import { useSelector } from "react-redux";
import { Add, Delete, Edit } from "@mui/icons-material";
import { Tooltip } from "@mui/material";
import { selectTaxpayerData } from "../../../../../redux/sptSlice";
import Combobox from "../../EBupot/Combobox";
import { FormSection, TextInput, DateField, describe } from "../../EBupot/BpuFormFields";
import { ConfirmDialog } from "../../EBupot/BpuDialogs";
import { todayIso } from "../../EBupot/formatUtils";
import { BTN_PRIMARY, BTN_OUTLINE, BTN_DANGER, BTN_TOOL, FOCUS, TH } from "../ui";
import { Field, ReadOnlyValue, rp } from "../EFakturFields";
import { EFAKTUR_ROUTES, EFAKTUR_SIM_NOTICE } from "../efakturConstants";
import {
  KODE_TRANSAKSI, KODE_CONFIG, FIXED, TIPE_FAKTUR_LABEL, STATUS_META, can, blockedReason, statusLabel, TIPE_ITEM,
} from "./keluaranConstants";
import {
  emptyKeluaranForm, setUangMuka, setPelunasan, derivePeriod, changeKode, hasSpecialData, validateDraft, validateSubmit, buildPayload, docToForm,
  getCalc, getRuleFor, allowedTipe,
} from "./keluaranFormLogic";
import { TAX_RULE_UNAVAILABLE_MESSAGE } from "./keluaranTaxRules";
import { keluaranMaster } from "./keluaranMaster";
import { VARIANTS } from "../fakturVariants";
import SimulasiTandaTanganDialog from "../SimulasiTandaTanganDialog";
import KreditPanel from "../pajak-masukan/KreditPanel";
import NomorFakturInput from "./NomorFakturInput";
import { formatNomor } from "./nomorFaktur";
import KeluaranItemModal from "./KeluaranItemModal";


/** mode: 'create' | 'edit' | 'view' | 'amend' (Keluaran: ganti faktur Approved/Cancelled) */
export default function KeluaranFormPage({ mode, variant = "keluaran" }) {
  const V = VARIANTS[variant];
  const KELUARAN_ROUTES = V.routes; // eslint-disable-line no-shadow
  const KELUARAN_TITLE = V.title; // eslint-disable-line no-shadow
  const keluaranService = V.service; // eslint-disable-line no-shadow
  const PL = V.party.label;
  const { id } = useParams();
  const history = useHistory();
  const taxpayer = useSelector(selectTaxpayerData);
  const readOnly = mode === "view";
  const amend = mode === "amend";
  const [initialForm] = useState(() => emptyKeluaranForm(todayIso()));
  const [form, setForm] = useState(initialForm);
  const [initialJson, setInitialJson] = useState(() => JSON.stringify(initialForm));
  const docOrig = useRef(null);
  const [load, setLoad] = useState(mode === "create" ? "ready" : "loading");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(null); // "draft" | "submit"
  const [modal, setModal] = useState({ open: false, item: null, editing: false });
  const [selected, setSelected] = useState([]);
  const [confirm, setConfirm] = useState(null); // {type:"submit"|"kode", kode?}
  const [serverError, setServerError] = useState("");
  const [done, setDone] = useState(false); // selesai simpan -> boleh keluar tanpa peringatan

  const addresses = useMemo(() => keluaranMaster.getAddresses(taxpayer), [taxpayer]);
  const bizCodes = useMemo(() => keluaranMaster.getBusinessCodes(taxpayer, form.alamatId), [taxpayer, form.alamatId]);
  const ctx = { alamatRequired: addresses.available, kodeBisnisRequired: bizCodes.available, partyLabel: PL, nomorRequired: variant === "masukan" };
  const period = derivePeriod(form.tanggalFaktur);
  const rule = getRuleFor(form);
  const calc = useMemo(() => getCalc(form), [form]); // eslint-disable-line react-hooks/exhaustive-deps
  const cfg = KODE_CONFIG[form.kodeTransaksi];
  const isApproved = form.status === "APPROVED";
  const dirty = !readOnly && JSON.stringify(form) !== initialJson;
  const leaveDialog = useLeaveGuard(dirty && !done);

  useEffect(() => {
    if (mode === "create") return undefined;
    let alive = true;
    keluaranService.getDocument(id).then((d) => {
      if (!alive) return;
      if (!d) { setLoad("missing"); return; }
      if (amend && (variant !== "keluaran" || !can(d.status, "amend"))) { setLoad("locked"); setForm(docToForm(d, variant)); return; }
      if (mode === "edit" && !can(d.status, "edit") && !(variant === "masukan" && d.status === "APPROVED")) { setLoad("locked"); setForm(docToForm(d, variant)); return; }
      const f = docToForm(d, variant); docOrig.current = { masaPajak: d.masaPajak, tahunPajak: d.tahunPajak }; setForm(f); setInitialJson(JSON.stringify(f)); setLoad("ready");
    }).catch(() => alive && setLoad("error"));
    return () => { alive = false; };
  }, [id, mode, variant, keluaranService]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setBuyer = (patch) => setForm((f) => ({ ...f, pembeli: { ...f.pembeli, ...patch } }));
  const onKode = (kode) => {
    if (kode === form.kodeTransaksi) return;
    if (hasSpecialData(form)) setConfirm({ type: "kode", kode }); else setForm((f) => changeKode(f, kode));
  };

  const backToList = () => setDone(true);
  useEffect(() => { if (done) history.push(KELUARAN_ROUTES.list); }, [done, history, KELUARAN_ROUTES.list]);
  const run = async (kind, signer) => {
    const payload = buildPayload(form, variant);
    const errs = kind === "submit" || kind === "update" ? validateSubmit(form, ctx) : validateDraft(form);
    if (amend && kind === "submit") { const o = docOrig.current; if (o && (payload.masaPajak !== o.masaPajak || payload.tahunPajak !== o.tahunPajak)) errs.tanggalFaktur = "Tanggal Faktur harus tetap berada pada Masa Pajak semula."; }
    setErrors(errs); setServerError("");
    if (Object.keys(errs).length) { toast.error(kind === "submit" ? "Periksa kembali isian yang wajib/valid." : "Konsep belum dapat disimpan."); return; }
    setSaving(kind);
    try {
      if (kind === "update") {
        await keluaranService.saveDraft(payload, ctx);
        toast.success("Perubahan faktur berhasil disimpan. Nomor Faktur dan status tidak berubah.");
      } else if (kind === "draft") {
        await keluaranService.saveDraft(payload);
        toast.success(payload.id ? `${KELUARAN_TITLE} (konsep) berhasil diperbarui.` : `${KELUARAN_TITLE} berhasil disimpan sebagai konsep.`);
      } else if (amend) {
        const d = await keluaranService.amendDocument(payload, signer, ctx);
        toast.success(`Amend berhasil. Faktur Pengganti berstatus Approved. Nomor Faktur: ${formatNomor(d.nomorFaktur)}`);
      } else {
        const d = await keluaranService.submitSimulation(payload, signer, ctx);
        toast.success(`Submit berhasil, status Approved. Nomor Faktur: ${formatNomor(d.nomorFaktur)}`);
      }
      backToList();
    } catch (e) {
      if (kind === "submit") { setConfirm(null); if (e.docId) { setForm((f) => ({ ...f, id: e.docId })); } }
      if (e.details) setErrors(e.details);
      setServerError(e.message || "Proses gagal.");
      toast.error(e.message || "Proses gagal.");
    } finally { setSaving(null); setConfirm(null); }
  };

  const saveItem = (item) => {
    setForm((f) => {
      const i = f.items.findIndex((x) => x.id === item.id);
      return { ...f, items: i >= 0 ? f.items.map((x) => (x.id === item.id ? item : x)) : [...f.items, item] };
    });
    setModal({ open: false, item: null, editing: false });
    setErrors((e) => { const { items, ...rest } = e; return rest; });
    toast.success(modal.editing ? "Item berhasil diperbarui." : "Item berhasil ditambahkan.");
  };
  const removeItems = (ids) => { setForm((f) => ({ ...f, items: f.items.filter((x) => !ids.includes(x.id)) })); setSelected([]); };
  const delSelected = () => { if (!selected.length) { toast("Pilih item yang akan dihapus.", { icon: "ℹ️" }); return; } removeItems(selected); };

  if (load === "loading") return <div className="p-6 text-sm text-gray-600" role="status">Memuat faktur…</div>;
  if (load === "missing" || load === "error") return (
    <div className="p-6"><p className="text-sm text-red-700" role="alert">{load === "missing" ? "Faktur tidak ditemukan (data simulasi hanya tersimpan selama halaman tidak dimuat ulang)." : "Gagal memuat faktur."}</p>
      <Link className="text-blue-900 underline text-sm" to={KELUARAN_ROUTES.list}>Kembali ke daftar</Link></div>
  );
  if (load === "locked") return (
    <div className="p-6"><p className="text-sm text-amber-800" role="alert">{blockedReason(form.status, "edit")}</p>
      <Link className="text-blue-900 underline text-sm" to={KELUARAN_ROUTES.lihat(id)}>Lihat faktur</Link></div>
  );

  const e = errors;
  const title = `${mode === "create" ? "Tambah" : mode === "edit" ? "Ubah" : amend ? "Amend" : "Lihat"} ${KELUARAN_TITLE}`;
  const only = allowedTipe(form.kodeTransaksi);
  const allSel = form.items.length > 0 && selected.length === form.items.length;

  return (
    <div className="p-4 sm:p-6 max-w-6xl">
      {leaveDialog}
      <nav aria-label="Breadcrumb" className="text-sm text-gray-600 mb-2">
        <Link to="/home" className="hover:underline">Beranda</Link> <span aria-hidden="true">›</span>{" "}
        <Link to={EFAKTUR_ROUTES.dasbor} className="hover:underline">e-Faktur</Link> <span aria-hidden="true">›</span>{" "}
        <Link to={KELUARAN_ROUTES.list} className="hover:underline">{KELUARAN_TITLE}</Link> <span aria-hidden="true">›</span>{" "}
        <span className="text-gray-900" aria-current="page">{title}</span>
      </nav>
      <div className="flex flex-wrap items-center gap-3 mb-1">
        <h1 className="text-xl font-semibold text-gray-900">{title}</h1>
        {form.status && form.id && !(variant === "masukan" && isApproved) && <span className={`px-3 py-1 rounded-full text-xs font-medium ${STATUS_META[form.status]?.cls || ""}`}>{statusLabel(form.status)}</span>}
      </div>
      <p className="text-xs text-gray-500 mb-4">{EFAKTUR_SIM_NOTICE}</p>
      {variant === "masukan" && mode !== "create" && isApproved && <KreditPanel id={id} />}
      {form.validationErrors?.length > 0 && (
        <div role="alert" className="mb-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded p-2"><b>Validasi simulasi gagal pada submit terakhir:</b><ul className="list-disc ml-5">{form.validationErrors.map((m) => <li key={m}>{m}</li>)}</ul></div>
      )}
      {serverError && <p role="alert" className="mb-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded p-2">{serverError}</p>}

      <FormSection title="Dokumen Transaksi">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 pt-3">
          <fieldset className="min-w-0">
            <legend className="text-sm text-gray-700 mb-1">Uang Muka</legend>
            <input id="f-uangMuka" type="checkbox" aria-label="Uang Muka" checked={form.uangMuka} disabled={readOnly} onChange={(ev) => setForm((f) => setUangMuka(f, ev.target.checked))} />
          </fieldset>
          <fieldset className="min-w-0">
            <legend className="text-sm text-gray-700 mb-1">Pelunasan</legend>
            <input id="f-pelunasan" type="checkbox" aria-label="Pelunasan" checked={form.pelunasan} disabled={readOnly} onChange={(ev) => setForm((f) => setPelunasan(f, ev.target.checked))} />
          </fieldset>
          <Field id="f-nomor" label="Nomor Faktur" required={variant === "masukan"} error={e.nomorFaktur}>
            <NomorFakturInput id="f-nomor" value={form.nomorFaktur} disabled={readOnly || isApproved || amend || variant !== "masukan"} invalid={Boolean(e.nomorFaktur)} describedBy={describe("f-nomor", { error: e.nomorFaktur })} onChange={(v) => set({ nomorFaktur: v })} />
          </Field>
          <Field id="f-kode" label="Kode Transaksi" required error={e.kodeTransaksi} className="lg:col-span-1">
            <Combobox id="f-kode" value={form.kodeTransaksi} disabled={readOnly} onChange={onKode} placeholder="Pilih Kode Transaksi" invalid={Boolean(e.kodeTransaksi)}
              options={KODE_TRANSAKSI.map((k) => ({ value: k.kode, label: `${k.kode} - ${k.label}` }))} />
          </Field>
          <Field id="f-tanggal" label="Tanggal Faktur" required error={e.tanggalFaktur}>
            <DateField id="f-tanggal" value={form.tanggalFaktur} onChange={(v) => set({ tanggalFaktur: v })} disabled={readOnly} invalid={Boolean(e.tanggalFaktur)} describedBy={describe("f-tanggal", { error: e.tanggalFaktur })} />
          </Field>
          <Field id="f-tipe" label="Jenis Faktur"><TextInput id="f-tipe" disabled value={TIPE_FAKTUR_LABEL[amend ? "PENGGANTI" : form.tipeFaktur] || form.tipeFaktur} onChange={() => {}} /></Field>
          <Field id="f-masa" label="Masa Pajak"><TextInput id="f-masa" disabled value={period.masaLabel} onChange={() => {}} /></Field>
          <Field id="f-tahun" label="Tahun Pajak"><TextInput id="f-tahun" disabled value={period.tahunPajak ? String(period.tahunPajak) : ""} onChange={() => {}} /></Field>
          <Field id="f-ref" label="Referensi Faktur"><TextInput id="f-ref" value={form.referensi} onChange={(v) => set({ referensi: v })} disabled={readOnly} /></Field>
          <Field id="f-alamat" label="Alamat" required={addresses.available} error={e.alamatId} hint={addresses.available ? undefined : "Data alamat profil belum tersedia."} className="sm:col-span-2">
            <Combobox id="f-alamat" value={form.alamatId} options={addresses.items} disabled={readOnly || !addresses.available} placeholder={addresses.available ? "Pilih Alamat" : "Belum tersedia"}
              onChange={(v) => set({ alamatId: v, kodeBisnis: "" })} invalid={Boolean(e.alamatId)} />
          </Field>
          <Field id="f-kb" label="Kode Bisnis" required={bizCodes.available} error={e.kodeBisnis} hint={bizCodes.available ? undefined : "Belum tersedia dari profil."}>
            <Combobox id="f-kb" value={form.kodeBisnis} options={bizCodes.items} disabled={readOnly || !bizCodes.available} placeholder={bizCodes.available ? "Pilih Kode Bisnis" : "Belum tersedia"} onChange={(v) => set({ kodeBisnis: v })} />
          </Field>
        </div>
        {cfg && <p className="mt-3 text-xs text-gray-600" role="note">{cfg.info}</p>}
        {cfg && cfg.special && (
          <div className="grid gap-4 sm:grid-cols-2 mt-3">
            {cfg.special.map((s) => (
              <Field key={s.key} id={`f-${s.key}`} label={s.label} required={s.required} error={e[s.key]}>
                <TextInput id={`f-${s.key}`} value={form.khusus[s.key]} disabled={readOnly} invalid={Boolean(e[s.key])}
                  onChange={(v) => setForm((f) => ({ ...f, khusus: { ...f.khusus, [s.key]: v } }))} />
              </Field>
            ))}
          </div>
        )}
      </FormSection>

      <FormSection title={`Data ${PL}`}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 pt-3">
          <Field id="f-tin" label="TIN / NPWP-NIK" required error={e.tin}>
            <TextInput id="f-tin" value={form.pembeli.tin} disabled={readOnly || amend} maxLength={16} invalid={Boolean(e.tin)} describedBy={describe("f-tin", { error: e.tin })}
              onChange={(v) => setBuyer({ tin: v.replace(/\D/g, "") })} />
          </Field>
          <Field id="f-jenis" label="Jenis Identitas"><TextInput id="f-jenis" disabled value="NPWP/NIK" onChange={() => {}} /></Field>
          <Field id="f-negara" label="Negara"><TextInput id="f-negara" disabled value="Indonesia" onChange={() => {}} /></Field>
          <Field id="f-nama" label={`Nama ${PL}`} required error={e.nama}>
            <TextInput id="f-nama" value={form.pembeli.nama} disabled={readOnly || amend} invalid={Boolean(e.nama)} describedBy={describe("f-nama", { error: e.nama })} onChange={(v) => setBuyer({ nama: v })} />
          </Field>
          <Field id="f-alamatp" label={`Alamat ${PL}`} required error={e.alamatPembeli}>
            <TextInput id="f-alamatp" value={form.pembeli.alamat} disabled={readOnly} invalid={Boolean(e.alamatPembeli)} describedBy={describe("f-alamatp", { error: e.alamatPembeli })} onChange={(v) => setBuyer({ alamat: v })} />
          </Field>
          <Field id="f-kodepos" label={`Kode Pos ${PL}`}><TextInput id="f-kodepos" value={form.pembeli.kodePos} maxLength={5} disabled={readOnly} onChange={(v) => setBuyer({ kodePos: v.replace(/\D/g, "") })} /></Field>
          <Field id="f-email" label={`Email ${PL}`} error={e.email}>
            <TextInput id="f-email" value={form.pembeli.email} disabled={readOnly} invalid={Boolean(e.email)} describedBy={describe("f-email", { error: e.email })} onChange={(v) => setBuyer({ email: v })} />
          </Field>
        </div>
      </FormSection>

      <FormSection title="Detail Barang/Jasa">
        {!readOnly && (
          <div className="flex flex-wrap gap-2 justify-end pt-3 mb-3">
            <button type="button" className={BTN_PRIMARY} onClick={() => setModal({ open: true, item: null, editing: false })}><Add fontSize="small" /> Tambah Item</button>
            <button type="button" className={BTN_DANGER} onClick={delSelected}><Delete fontSize="small" /> Hapus Item Terpilih</button>
          </div>
        )}
        {e.items && <p role="alert" className="text-xs text-red-600 mb-2">{e.items}</p>}
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Tabel detail barang/jasa, dapat digulir horizontal">
          <table className="w-full text-sm border-collapse min-w-[1200px]">
            <thead>
              <tr className="bg-yellow-400 text-gray-800">
                {!readOnly && <th className="p-3 w-10"><input type="checkbox" aria-label="Pilih semua item" checked={allSel} disabled={!form.items.length} onChange={() => setSelected(allSel ? [] : form.items.map((i) => i.id))} /></th>}
                {["Tipe", "Nama Barang/Jasa", "Kode Item", "Kuantitas", "Satuan", "Harga Satuan", "Total Harga", "Diskon", "DPP", "DPP Nilai Lain", "Tarif PPN", "Jumlah PPN", "PPnBM"].map((h) => <th key={h} scope="col" className={TH}>{h}</th>)}
                {!readOnly && <th scope="col" className={TH}>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {form.items.length === 0 && <tr><td colSpan={15} className="p-6 text-center text-gray-500">Belum ada item yang ditambahkan.</td></tr>}
              {form.items.map((it, i) => {
                const l = calc.lines[i];
                return (
                  <tr key={it.id} className="border-b border-gray-100">
                    {!readOnly && <td className="p-3"><input type="checkbox" aria-label={`Pilih ${it.nama}`} checked={selected.includes(it.id)} onChange={() => setSelected((s) => (s.includes(it.id) ? s.filter((x) => x !== it.id) : [...s, it.id]))} /></td>}
                    <td className="p-3">{TIPE_ITEM[it.tipe]}</td><td className="p-3">{it.nama}</td><td className="p-3">{it.kodeItem || "—"}</td>
                    <td className="p-3 text-right tabular-nums">{String(it.kuantitas).replace(".", ",")}</td><td className="p-3">{it.satuan || "—"}</td>
                    <td className="p-3 text-right tabular-nums">{rp(it.hargaSatuan)}</td><td className="p-3 text-right tabular-nums">{rp(l.totalHarga)}</td>
                    <td className="p-3 text-right tabular-nums">{rp(l.diskon)}</td><td className="p-3 text-right tabular-nums">{rp(l.dpp)}</td><td className="p-3 text-right tabular-nums">{rp(l.dppNilaiLain)}</td>
                    <td className="p-3 text-right">{l.available ? `${l.tarifPpn}%` : "—"}</td><td className="p-3 text-right tabular-nums">{rp(l.ppn)}</td><td className="p-3 text-right tabular-nums">{rp(l.ppnbm)}</td>
                    {!readOnly && (
                      <td className="p-3 whitespace-nowrap">
                        <Tooltip title="Edit item"><button type="button" aria-label={`Edit ${it.nama}`} className={`p-1 rounded text-blue-900 hover:bg-gray-100 ${FOCUS}`} onClick={() => setModal({ open: true, item: it, editing: true })}><Edit fontSize="small" /></button></Tooltip>
                        <Tooltip title="Hapus item"><button type="button" aria-label={`Hapus ${it.nama}`} className={`p-1 rounded text-red-600 hover:bg-gray-100 ${FOCUS}`} onClick={() => removeItems([it.id])}><Delete fontSize="small" /></button></Tooltip>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
            {form.items.length > 0 && (
              <tfoot><tr className="font-medium bg-gray-50"><td className="p-3 text-right" colSpan={readOnly ? 6 : 7}>Total</td><td className="p-3 text-right tabular-nums">{rp(calc.totalHarga)}</td><td className="p-3 text-right tabular-nums">{rp(calc.totalDiskon)}</td><td className="p-3 text-right tabular-nums">{rp(calc.totalDpp)}</td><td className="p-3 text-right tabular-nums">{rp(calc.totalDppNilaiLain)}</td><td /><td className="p-3 text-right tabular-nums">{rp(calc.totalPpn)}</td><td className="p-3 text-right tabular-nums">{rp(calc.totalPpnbm)}</td>{!readOnly && <td />}</tr></tfoot>
            )}
          </table>
        </div>
      </FormSection>

      <FormSection title="Ringkasan Transaksi">
        <div className="pt-3">
          {!calc.available && form.items.length > 0 && <p role="status" className="mb-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-2">{TAX_RULE_UNAVAILABLE_MESSAGE}</p>}
          {e.calc && <p role="alert" className="mb-3 text-xs text-red-600">{e.calc}</p>}
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[["Total Harga", calc.totalHarga], ["Total Diskon", calc.totalDiskon], ["Total DPP", calc.totalDpp], ...(calc.totalDppNilaiLain !== null ? [["Total DPP Nilai Lain", calc.totalDppNilaiLain]] : []),
              ["Total PPN", calc.totalPpn], ["Total PPnBM", calc.totalPpnbm], ["Total Keseluruhan", calc.totalKeseluruhan]].map(([k, v]) => (
              <div key={k}><dt className="text-xs text-gray-500 mb-1">{k}</dt><dd><ReadOnlyValue value={v} /></dd></div>
            ))}
          </dl>
        </div>
      </FormSection>

      <div className="flex flex-wrap gap-2 mt-2">
        {!readOnly && isApproved && !amend && <button type="button" className={BTN_PRIMARY} disabled={Boolean(saving)} onClick={() => run("update")}>{saving === "update" ? "Menyimpan…" : "Simpan Perubahan"}</button>}
        {!readOnly && !isApproved && !amend && <button type="button" className={BTN_OUTLINE} disabled={Boolean(saving)} onClick={() => run("draft")}>{saving === "draft" ? "Menyimpan…" : "Simpan Konsep"}</button>}
        {!readOnly && (amend || !isApproved) && <button type="button" className={BTN_PRIMARY} disabled={Boolean(saving)} onClick={() => { const er = validateSubmit(form, ctx); const o = docOrig.current; if (amend && o && (period.masaPajak !== o.masaPajak || period.tahunPajak !== o.tahunPajak)) er.tanggalFaktur = "Tanggal Faktur harus tetap berada pada Masa Pajak semula."; setErrors(er); if (Object.keys(er).length) { toast.error("Periksa kembali isian yang wajib/valid."); return; } setConfirm({ type: "submit" }); }}>{amend ? "Submit Amend" : "Submit"}</button>}
        <Link to={KELUARAN_ROUTES.list} className={BTN_TOOL}>{readOnly ? "Kembali ke daftar" : "Batal"}</Link>
      </div>

      <KeluaranItemModal open={modal.open} item={modal.item} editing={modal.editing} rule={rule} only={only} onSave={saveItem} onClose={() => setModal({ open: false, item: null, editing: false })} />

      {variant === "masukan" ? (
        <ConfirmDialog open={confirm?.type === "submit"} tone="primary" title="Konfirmasi Submit Faktur" confirmLabel="Ya, Submit" onConfirm={() => run("submit")} onClose={() => setConfirm(null)}>
          <p>Faktur pajak masukan akan di-submit dan statusnya menjadi <b>Approved</b>. Lanjutkan?</p>
        </ConfirmDialog>
      ) : (
        <SimulasiTandaTanganDialog open={confirm?.type === "submit"} count={1} onConfirm={(signer) => run("submit", signer)} onClose={() => setConfirm(null)} />
      )}
      <ConfirmDialog open={confirm?.type === "kode"} tone="primary" title="Ganti Kode Transaksi" confirmLabel="Ya, ganti" onConfirm={() => { setForm((f) => changeKode(f, confirm.kode)); setConfirm(null); }} onClose={() => setConfirm(null)}>
        <p>Isian khusus kode transaksi lama akan dikosongkan dan perhitungan dihitung ulang. Lanjutkan?</p>
      </ConfirmDialog>
    </div>
  );
}
