import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, Prompt, useHistory, useParams } from "react-router-dom";
import useBeforeUnload from "../useBeforeUnload";
import toast from "react-hot-toast";
import {
  FACILITY, FACILITY_OPTIONS, DOCUMENT_TYPES, ROUTES, VARIANTS, canEdit, canAmend, getMasaPajakOptions, masaPajakKey, masaPajakLabel, variantOfStatus,
} from "../bpuConstants";
import {
  emptyForm, applyFacility, applyTaxObject, setDpp, setTarif, isTarifReadOnly, validateDraft, validateSubmit, todayIso,
} from "./bpuFormLogic";
import { ebupotService } from "./bppuService";
import Combobox from "../Combobox";
import { FormSection, FieldRow, TextInput, MoneyInput, PercentInput, DateField, describe } from "../BpuFormFields";
import { ConfirmDialog } from "../BpuDialogs";
import { BTN_PRIMARY, BTN_OUTLINE, FOCUS } from "../ui";

const LEAVE_MSG = "Perubahan belum disimpan. Tinggalkan halaman ini?";

/** mode: 'create' | 'view' | 'edit' | 'amend' (ganti dokumen yang sudah diterbitkan) */
export default function BpuFormPage({ mode }) {
  const { id } = useParams();
  const history = useHistory();
  const readOnly = mode === "view";
  const lockInfo = mode === "amend"; // Informasi Umum tidak dapat diubah saat Amend
  const [form, setForm] = useState(emptyForm);
  const [initialJson, setInitialJson] = useState(JSON.stringify(emptyForm()));
  const [doc, setDoc] = useState(null);
  const [load, setLoad] = useState(mode === "create" ? "ready" : "loading"); // loading|ready|notfound|error
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(null); // null | 'draft' | 'submit'
  const [serverError, setServerError] = useState("");
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [master, setMaster] = useState({ facility: "", status: "idle", items: [] }); // idle|loading|ready|unavailable|error
  const leaving = useRef(false);
  const now = useMemo(() => new Date(), []);
  const today = todayIso(now);
  const masaOptions = useMemo(() => getMasaPajakOptions(now), [now]);

  const dirty = !readOnly && JSON.stringify(form) !== initialJson;
  useBeforeUnload(dirty); // tutup tab / muat ulang

  /* ---- muat dokumen (view/edit) ---- */
  useEffect(() => {
    if (mode === "create") return undefined;
    let alive = true;
    setLoad("loading");
    ebupotService.getDocument(id).then((d) => {
      if (!alive) return;
      if (!d) { setLoad("notfound"); return; }
      if (mode === "edit" && !canEdit(d.status)) { history.replace(ROUTES.view(id)); return; }
      if (mode === "amend" && !canAmend(d)) { history.replace(ROUTES.view(id)); return; }
      const f = { ...emptyForm(), ...d.form };
      setDoc(d); setForm(f); setInitialJson(JSON.stringify(f)); setLoad("ready");
    }).catch(() => alive && setLoad("error"));
    return () => { alive = false; };
  }, [id, mode, history]);

  /* ---- data master objek pajak, bergantung pada fasilitas ---- */
  const loadMaster = useCallback((facility) => {
    if (!facility || facility === FACILITY.DTP) { setMaster({ facility, status: "idle", items: [] }); return; }
    setMaster({ facility, status: "loading", items: [] });
    ebupotService.getTaxObjects(facility)
      .then((r) => setMaster((m) => (m.facility !== facility ? m : { facility, status: r.available ? "ready" : "unavailable", simulation: !!r.simulation, items: r.items || [] })))
      .catch(() => setMaster((m) => (m.facility !== facility ? m : { facility, status: "error", items: [] })));
  }, []);
  useEffect(() => { if (load === "ready" && form.fasilitas && master.facility !== form.fasilitas) loadMaster(form.fasilitas); }, [load, form.fasilitas, master.facility, loadMaster]);

  const clearErr = (k) => setErrors((e) => { if (!e[k]) return e; const n = { ...e }; delete n[k]; return n; });
  const patch = (k, v) => { setForm((f) => ({ ...f, [k]: v })); clearErr(k); };

  const onFacility = (v) => { setForm((f) => applyFacility(f, v)); clearErr("fasilitas"); clearErr("namaObjekPajakId"); clearErr("tarif"); loadMaster(v); };
  const onObject = (v) => {
    const item = master.items.find((i) => i.id === v);
    setForm((f) => applyTaxObject(f, item)); clearErr("namaObjekPajakId"); clearErr("tarif");
  };

  const objectOptions = master.items.map((i) => ({ value: i.id, label: i.name, keywords: i.kodeObjekPajak })); // kode ikut dicari
  const objectEmpty =
    master.status === "unavailable" ? "Data master Nama Objek Pajak belum tersedia (menunggu integrasi backend)."
    : master.status === "error" ? "Data master gagal dimuat. Muat ulang halaman untuk mencoba lagi."
    : "Tidak ada pilihan.";
  const objectHint =
    !readOnly && master.status === "unavailable" ? "Data master Nama Objek Pajak belum tersedia. Pilihan, tarif, dan KAP akan terisi setelah backend terhubung."
    : !readOnly && master.status === "error" ? "Data master Nama Objek Pajak gagal dimuat."
    : !readOnly && master.status === "ready" && master.simulation ? "Data master bersifat simulasi, bukan master resmi. Jangan dipakai untuk transaksi pajak sungguhan." : undefined;

  // Informasi data yang belum terverifikasi (tidak dianggap 0%, tidak diwajibkan).
  const selObj = master.items.find((i) => i.id === form.namaObjekPajakId);
  const tarifHint = form.tarifUnavailable
    ? "Master tarif belum tersedia untuk objek pajak ini, sehingga tarif dan Pajak Penghasilan belum dapat dihitung."
    : isTarifReadOnly(form) && selObj && selObj.verificationStatus === "SIMULATION_ONLY" && form.tarif !== null
      ? "Tarif otomatis berasal dari data simulasi, bukan master tarif resmi." : undefined;
  const kapMissing = Boolean(form.namaObjekPajakId) && !form.kap;
  const kapHint = kapMissing ? "KAP belum tersedia di data master." : undefined;

  /* ---- navigasi ---- */
  const listPath = ROUTES.list(doc ? variantOfStatus(doc.status) : "belum-terbit");
  const goList = (state) => { leaving.current = true; history.push(listPath, state); };
  const requestLeave = () => { if (dirty) setConfirmLeave(true); else goList(); };

  useEffect(() => {
    if (!dirty) return undefined;
    const h = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  /* ---- simpan ---- */
  const focusFirst = (errs) => {
    const order = ["masaPajak", "nomorIdentitasWp", "nama", "fasilitas", "namaObjekPajakId", "dpp", "tarif", "jenisDokumen", "nomorDokumen", "tanggalDokumen"];
    const k = order.find((x) => errs[x]);
    const el = k && document.getElementById(`f-${k}`);
    if (el) { el.scrollIntoView({ block: "center" }); el.focus({ preventScroll: true }); }
  };

  const run = async (kind) => {
    setServerError("");
    const errs = kind === "submit" ? validateSubmit(form, now) : validateDraft(form, now);
    setErrors(errs);
    if (Object.keys(errs).length) {
      toast.error(kind === "submit" ? "Terdapat isian yang belum lengkap atau tidak valid." : "Terdapat isian yang tidak valid.");
      setTimeout(() => focusFirst(errs), 0);
      return;
    }
    setSaving(kind);
    try {
      // Amend: Konfirmasi HANYA menyimpan perubahan dan mengembalikan dokumen ke Belum Terbit (tanpa Sign Document).
      // Penandatanganan dilakukan nanti lewat tombol Terbitkan yang sudah ada.
      const saved = mode === "amend" ? await ebupotService.submitAmendment(doc.id, form)
        : kind === "submit" ? await ebupotService.submit(form, doc?.id) : await ebupotService.saveDraft(form, doc?.id);
      toast.success(mode === "amend" ? "Perubahan disimpan. Dokumen kembali ke Belum Terbit dan siap diterbitkan."
        : kind === "submit" ? "Bukti pemotongan disimpan dengan status Siap Ditandatangani." : "Konsep bukti pemotongan disimpan.");
      leaving.current = true;
      history.push(ROUTES.list("belum-terbit"), { saved: { id: saved.id, masaPajak: form.masaPajak, tahun: form.tahun } });
    } catch (e) {
      setServerError(e.message || "Terjadi kesalahan pada server.");
      toast.error("Penyimpanan gagal. Silakan coba lagi.");
      setSaving(null);
    }
  };


  /* ---- tampilan status muat ---- */
  const crumbLast = mode === "create" ? "Buat" : mode === "edit" ? "Ubah" : mode === "amend" ? "Ganti" : "Lihat";
  const header = (
    <>
      <nav aria-label="Breadcrumb" className="text-sm text-gray-500 mb-1">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li><Link to="/home" className={`hover:underline rounded ${FOCUS}`}>Beranda</Link></li><li aria-hidden="true">/</li>
          <li>eBupot</li><li aria-hidden="true">/</li>
          <li><Link to={listPath} className={`hover:underline rounded ${FOCUS}`}>{VARIANTS[variantOfStatus(doc?.status)].crumb}</Link></li><li aria-hidden="true">/</li>
          <li aria-current="page" className="text-gray-800">{crumbLast}</li>
        </ol>
      </nav>
      <h1 className="text-2xl font-bold text-blue-900 mb-4">EBUPOT BPU</h1>
    </>
  );

  if (load !== "ready") {
    return (
      <div className="p-4 md:p-6">
        {header}
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-10 text-center" aria-busy={load === "loading"}>
          <p className="text-base font-medium text-gray-800" role={load === "loading" ? "status" : "alert"}>
            {load === "loading" ? "Memuat dokumen..." : load === "notfound" ? "Dokumen tidak ditemukan." : "Dokumen tidak dapat dimuat."}
          </p>
          {load !== "loading" && <Link to={ROUTES.list("belum-terbit")} className={`${BTN_OUTLINE} mt-4`}>Go to Search</Link>}
        </div>
      </div>
    );
  }

  const e = errors;
  const ids = (k, hint) => describe(`f-${k}`, { error: e[k], hint });
  const tarifRO = readOnly || isTarifReadOnly(form);
  // Field turunan terkunci (abu-abu) sampai pilihan induknya dibuat.
  const lockNoFacility = !readOnly && !form.fasilitas;
  const lockNoDocType = !readOnly && !form.jenisDokumen;
  const objectDisabled = !form.fasilitas || form.fasilitas === FACILITY.DTP;

  return (
    <div className="p-4 md:p-6">
      <Prompt when={dirty} message={() => (leaving.current ? true : LEAVE_MSG)} />
      {header}
      {readOnly && (
        <p className="mb-4 text-sm text-gray-600 bg-blue-50 border border-blue-200 rounded-lg px-4 py-2" role="status">
          Mode lihat: seluruh isian bersifat baca-saja.
          {doc && canEdit(doc.status) && <> Gunakan <Link to={ROUTES.edit(doc.id)} className={`underline text-blue-900 rounded ${FOCUS}`}>Ubah</Link> untuk melanjutkan pengisian.</>}
        </p>
      )}
      {mode === "amend" && (
        <p className="mb-4 text-sm text-gray-700 bg-yellow-50 border border-yellow-300 rounded-lg px-4 py-2" role="status">
          Mode ganti: data bukti pemotongan{doc?.nomorPemotongan ? ` ${doc.nomorPemotongan}` : ""} sudah dimuat. Setelah Update, dokumen kembali ke Belum Terbit dan baru ditandatangani saat Anda menekan Terbitkan.
        </p>
      )}
      {serverError && <p role="alert" className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2">{serverError}</p>}

      <form noValidate onSubmit={(ev) => ev.preventDefault()}>
        <FormSection title="Informasi Umum">
          <FieldRow id="f-masaPajak" label="Masa Pajak" required error={e.masaPajak}>
            <Combobox id="f-masaPajak" value={masaPajakKey(form.masaPajak, form.tahun)} valueLabel={masaPajakLabel(form.masaPajak, form.tahun)} readOnly={readOnly} disabled={lockInfo} invalid={!!e.masaPajak} describedBy={ids("masaPajak")}
              options={masaOptions} onChange={(v) => { const o = masaOptions.find((x) => x.value === v); setForm((f) => ({ ...f, masaPajak: o ? o.bulan : null, tahun: o ? o.tahun : null })); }} />
          </FieldRow>
          <FieldRow id="f-status" label="Status" required>
            <TextInput id="f-status" value="NORMAL" disabled onChange={() => {}} />
          </FieldRow>
          <FieldRow id="f-nomorIdentitasWp" label="Nomor Identitas WP" required error={e.nomorIdentitasWp}>
            <TextInput id="f-nomorIdentitasWp" value={form.nomorIdentitasWp} readOnly={readOnly} disabled={lockInfo} invalid={!!e.nomorIdentitasWp} describedBy={ids("nomorIdentitasWp")} maxLength={30} onChange={(v) => patch("nomorIdentitasWp", v)} />
          </FieldRow>
          <FieldRow id="f-nama" label="Nama" required error={e.nama}>
            <TextInput id="f-nama" value={form.nama} readOnly={readOnly} disabled={lockInfo} invalid={!!e.nama} describedBy={ids("nama")} onChange={(v) => patch("nama", v)} />
          </FieldRow>
          <FieldRow id="f-nitkuPenerima" label="NITKU/Nomor Identitas Subunit Organisasi Penerima Penghasilan" required>
            <TextInput id="f-nitkuPenerima" value={form.nitkuPenerima} disabled onChange={() => {}} />
          </FieldRow>
        </FormSection>

        <FormSection title="Pajak Penghasilan (Rp)">
          <FieldRow id="f-fasilitas" label="Fasilitas Pajak yang Dimiliki oleh Penerima Penghasilan" required error={e.fasilitas}>
            <Combobox id="f-fasilitas" value={form.fasilitas} readOnly={readOnly} invalid={!!e.fasilitas} describedBy={ids("fasilitas")}
              options={FACILITY_OPTIONS} onChange={onFacility} />
          </FieldRow>
          <FieldRow id="f-namaObjekPajakId" label="Nama Objek Pajak" required error={e.namaObjekPajakId} hint={objectHint}>
            <Combobox id="f-namaObjekPajakId" value={form.namaObjekPajakId} valueLabel={form.namaObjekPajak} searchable
              disabled={!readOnly && objectDisabled} readOnly={readOnly} loading={master.status === "loading"} emptyMessage={objectEmpty}
              placeholder={objectDisabled && !readOnly ? "Pilih fasilitas pajak terlebih dahulu" : "Pilih salah satu"}
              invalid={!!e.namaObjekPajakId} describedBy={ids("namaObjekPajakId", objectHint)} options={objectOptions} onChange={onObject} />
          </FieldRow>
          <FieldRow id="f-jenisPajak" label="Jenis Pajak" required><TextInput id="f-jenisPajak" value={form.jenisPajak} disabled onChange={() => {}} /></FieldRow>
          <FieldRow id="f-kodeObjekPajak" label="Kode Objek Pajak" required><TextInput id="f-kodeObjekPajak" value={form.kodeObjekPajak} disabled onChange={() => {}} /></FieldRow>
          <FieldRow id="f-sifatPajak" label="Sifat Pajak Penghasilan" required><TextInput id="f-sifatPajak" value={form.sifatPajak} disabled onChange={() => {}} /></FieldRow>
          <FieldRow id="f-dpp" label="Dasar Pengenaan Pajak (Rp)" required error={e.dpp} hint={lockNoFacility ? "Pilih Fasilitas Pajak terlebih dahulu." : undefined}>
            <MoneyInput id="f-dpp" value={form.dpp} readOnly={readOnly} disabled={lockNoFacility} invalid={!!e.dpp} describedBy={ids("dpp", lockNoFacility && "x")} onChange={(v) => { setForm((f) => setDpp(f, v)); clearErr("dpp"); }} />
          </FieldRow>
          <FieldRow id="f-tarif" label="Tarif (%)" required={!form.tarifUnavailable} error={e.tarif} hint={tarifHint}>
            <PercentInput id="f-tarif" value={form.tarif} readOnly={tarifRO} disabled={lockNoFacility} invalid={!!e.tarif} describedBy={ids("tarif", tarifHint)} onChange={(v) => { setForm((f) => setTarif(f, v)); clearErr("tarif"); }} />
          </FieldRow>
          <FieldRow id="f-pph" label="Pajak Penghasilan (Rp)" required={!form.tarifUnavailable}>
            <MoneyInput id="f-pph" value={form.pph} readOnly onChange={() => {}} />
          </FieldRow>
          <FieldRow id="f-kap" label="KAP" required={!kapMissing} hint={kapHint}><TextInput id="f-kap" value={form.kap} disabled onChange={() => {}} /></FieldRow>
        </FormSection>

        <FormSection title="Dokumen Referensi">
          <FieldRow id="f-jenisDokumen" label="Jenis Dokumen" required error={e.jenisDokumen}>
            <Combobox id="f-jenisDokumen" value={form.jenisDokumen} valueLabel={form.jenisDokumen} searchable readOnly={readOnly} invalid={!!e.jenisDokumen} describedBy={ids("jenisDokumen")}
              options={DOCUMENT_TYPES.map((t) => ({ value: t, label: t }))} onChange={(v) => patch("jenisDokumen", v)} />
          </FieldRow>
          <FieldRow id="f-nomorDokumen" label="Nomor Dokumen" required error={e.nomorDokumen} hint={lockNoDocType ? "Pilih Jenis Dokumen terlebih dahulu." : undefined}>
            <TextInput id="f-nomorDokumen" value={form.nomorDokumen} readOnly={readOnly} disabled={lockNoDocType} invalid={!!e.nomorDokumen} describedBy={ids("nomorDokumen", lockNoDocType && "x")} onChange={(v) => patch("nomorDokumen", v)} />
          </FieldRow>
          <FieldRow id="f-tanggalDokumen" label="Tanggal Dokumen" required error={e.tanggalDokumen}>
            <DateField id="f-tanggalDokumen" value={form.tanggalDokumen} max={today} readOnly={readOnly} disabled={lockNoDocType} invalid={!!e.tanggalDokumen} describedBy={ids("tanggalDokumen")} onChange={(v) => patch("tanggalDokumen", v)} />
          </FieldRow>
          <FieldRow id="f-nitkuDokumen" label="NITKU/Nomor Identitas Sub Unit Organisasi" required>
            <TextInput id="f-nitkuDokumen" value={form.nitkuDokumen} disabled onChange={() => {}} />
          </FieldRow>
          <FieldRow id="f-pembayaranPphInstansi" label="Untuk Instansi Pemerintah, Pembayaran PPh Menggunakan">
            <TextInput id="f-pembayaranPphInstansi" value={form.pembayaranPphInstansi || ""} readOnly={readOnly} maxLength={100} onChange={(v) => patch("pembayaranPphInstansi", v)} />
          </FieldRow>
          <FieldRow id="f-nomorSp2d" label="Nomor SP2D">
            <TextInput id="f-nomorSp2d" value={form.nomorSp2d || ""} readOnly={readOnly} maxLength={50} onChange={(v) => patch("nomorSp2d", v)} />
          </FieldRow>
        </FormSection>

        <div className="flex flex-wrap justify-end gap-2 mt-6 mb-2">
          {!readOnly && (
            <>
              <button type="button" className={BTN_PRIMARY} disabled={!!saving} onClick={() => run("submit")}>{saving === "submit" ? "Menyimpan..." : mode === "amend" ? "Update" : "Submit"}</button>
              {mode !== "amend" && (
                <button type="button" className={BTN_OUTLINE} disabled={!!saving} onClick={() => run("draft")}>{saving === "draft" ? "Menyimpan..." : "Simpan Konsep"}</button>
              )}
            </>
          )}
          <button type="button" className={BTN_OUTLINE} disabled={!!saving} onClick={requestLeave}>Go to Search</button>
        </div>
        {!readOnly && (
          <p className="text-xs text-gray-500 text-right">
            {mode === "amend"
              ? "Update menyimpan perubahan dan mengembalikan dokumen ke Belum Terbit. Penandatanganan dilakukan lewat tombol Terbitkan."
              : "Submit menyimpan dokumen sebagai Siap Ditandatangani. Penerbitan dilakukan lewat tombol Terbitkan di daftar Belum Terbit."}
          </p>
        )}
      </form>

      <ConfirmDialog open={confirmLeave} title="Tinggalkan halaman?" tone="danger" confirmLabel="Tinggalkan" onClose={() => setConfirmLeave(false)}
        onConfirm={() => { setConfirmLeave(false); goList(); }}>
        <p>Ada perubahan yang belum disimpan. Jika Anda meninggalkan halaman ini, perubahan tersebut akan hilang.</p>
      </ConfirmDialog>
    </div>
  );
}
