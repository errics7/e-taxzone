import React, { useEffect, useRef, useState } from "react";
import { Link, Prompt, useHistory, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { BULAN, FACILITY, canEdit, canAmend, variantOfStatus } from "../bpuConstants";
import { MP_ROUTES, MP_VARIANTS, MP_PAGE_TITLE, MP_FACILITY_OPTIONS, MP_BUPOT_STATUS_OPTIONS, PEGAWAI_ASING_OPTIONS } from "./mpConstants";
import { emptyMpForm, applyFacility, applyObject, setBruto, setTarif, setPph, getEditableFields, validateDraft, validateSubmit } from "./mpFormLogic";
import { PLACEHOLDER_NOTE } from "./data/mpFacilityRules";
import { mpService } from "./mpService";
import Combobox from "../Combobox";
import { FormSection, FieldRow, TextInput, MoneyInput, PercentInput, describe } from "../BpuFormFields";
import { ConfirmDialog } from "../BpuDialogs";
import SignDocumentDialog from "../SignDocumentDialog";
import { notifySuccess } from "../notify";
import { SIGN_MODE, SIGN_COPY } from "../bpuSignLogic";
import { BTN_PRIMARY, BTN_OUTLINE, FOCUS } from "../ui";

const LEAVE_MSG = "Perubahan belum disimpan. Tinggalkan halaman ini?";
const ERROR_ORDER = ["masaPajak", "status", "pegawaiAsing", "nomorIdentitasWp", "nama", "alamat", "statusPtkp", "jabatan", "fasilitas", "namaObjekPajakId", "bruto", "tarif", "pph"];

/** mode: 'create' | 'view' | 'edit' | 'amend' */
export default function MpFormPage({ mode }) {
  const { id } = useParams();
  const history = useHistory();
  const readOnly = mode === "view";
  const [form, setForm] = useState(emptyMpForm);
  const [initialJson, setInitialJson] = useState(JSON.stringify(emptyMpForm()));
  const [doc, setDoc] = useState(null);
  const [load, setLoad] = useState(mode === "create" ? "ready" : "loading");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(null);
  const [serverError, setServerError] = useState("");
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [signOpen, setSignOpen] = useState(false);
  const [master, setMaster] = useState({ facility: "", status: "idle", items: [] });
  const [ptkp, setPtkp] = useState({ status: "loading", items: [] });
  const leaving = useRef(false);

  const dirty = !readOnly && JSON.stringify(form) !== initialJson;
  const ptkpRequired = ptkp.status === "ready";

  /* ---- muat dokumen (view/edit/amend) ---- */
  useEffect(() => {
    if (mode === "create") return undefined;
    let alive = true;
    setLoad("loading");
    mpService.getDocument(id).then((d) => {
      if (!alive) return;
      if (!d) { setLoad("notfound"); return; }
      if (mode === "edit" && !canEdit(d.status)) { history.replace(MP_ROUTES.view(id)); return; }
      if (mode === "amend" && !canAmend(d)) { history.replace(MP_ROUTES.view(id)); return; }
      const f = { ...emptyMpForm(), ...d.form };
      setDoc(d); setForm(f); setInitialJson(JSON.stringify(f)); setLoad("ready");
    }).catch(() => alive && setLoad("error"));
    return () => { alive = false; };
  }, [id, mode, history]);

  /* ---- master Status PTKP (tidak diinvensi: tersedia hanya bila backend menyediakan) ---- */
  useEffect(() => {
    let alive = true;
    mpService.getPtkpOptions()
      .then((r) => alive && setPtkp({ status: r.available ? "ready" : "unavailable", items: r.items || [] }))
      .catch(() => alive && setPtkp({ status: "error", items: [] }));
    return () => { alive = false; };
  }, []);

  /* ---- master objek pajak, bergantung pada fasilitas ---- */
  const loadMaster = (facility) => {
    if (!facility) { setMaster({ facility, status: "idle", items: [] }); return; }
    setMaster({ facility, status: "loading", items: [] });
    mpService.getTaxObjects(facility)
      .then((r) => setMaster((m) => (m.facility !== facility ? m : { facility, status: r.available ? "ready" : "unavailable", simulation: !!r.simulation, items: r.items || [] })))
      .catch(() => setMaster((m) => (m.facility !== facility ? m : { facility, status: "error", items: [] })));
  };
  useEffect(() => {
    if (load === "ready" && form.fasilitas && master.facility !== form.fasilitas) loadMaster(form.fasilitas);
  }, [load, form.fasilitas, master.facility]);

  const clearErr = (...ks) => setErrors((e) => { if (!ks.some((k) => e[k])) return e; const n = { ...e }; ks.forEach((k) => delete n[k]); return n; });
  const patch = (k, v) => { setForm((f) => ({ ...f, [k]: v })); clearErr(k); };
  const onFacility = (v) => { setForm((f) => applyFacility(f, v)); clearErr("fasilitas", "namaObjekPajakId", "tarif", "pph"); loadMaster(v); };
  const onObject = (v) => { setForm((f) => applyObject(f, master.items.find((i) => i.id === v))); clearErr("namaObjekPajakId"); };

  const objectOptions = master.items.map((i) => ({ value: i.id, label: i.name, keywords: i.kodeObjekPajak }));
  const objectEmpty =
    master.status === "unavailable" ? "Data master Nama Objek Pajak belum tersedia (menunggu integrasi backend)."
    : master.status === "error" ? "Data master gagal dimuat. Muat ulang halaman untuk mencoba lagi."
    : "Tidak ada pilihan.";

  /* ---- navigasi ---- */
  const listPath = MP_ROUTES.list(doc ? variantOfStatus(doc.status) : "belum-terbit");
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
    const k = ERROR_ORDER.find((x) => errs[x]);
    const el = k && document.getElementById(`f-${k}`);
    if (el) { el.scrollIntoView({ block: "center" }); el.focus({ preventScroll: true }); }
  };

  const run = async (kind) => {
    setServerError("");
    const errs = kind === "submit" ? validateSubmit(form, { ptkpRequired }) : validateDraft(form);
    setErrors(errs);
    if (Object.keys(errs).length) {
      toast.error(kind === "submit" ? "Terdapat isian yang belum lengkap atau tidak valid." : "Terdapat isian yang tidak valid.");
      setTimeout(() => focusFirst(errs), 0);
      return;
    }
    if (mode === "amend") { setSignOpen(true); return; }
    setSaving(kind);
    try {
      const saved = kind === "submit" ? await mpService.submit(form, doc?.id) : await mpService.saveDraft(form, doc?.id);
      toast.success(kind === "submit" ? "Bukti pemotongan disimpan dengan status Siap Ditandatangani." : "Konsep bukti pemotongan disimpan.");
      leaving.current = true;
      history.push(MP_ROUTES.list("belum-terbit"), { saved: { id: saved.id, masaPajak: form.masaPajak, tahun: null } });
    } catch (e) {
      setServerError(e.message || "Terjadi kesalahan pada server.");
      toast.error("Penyimpanan gagal. Silakan coba lagi.");
      setSaving(null);
    }
  };

  // Resolve hanya jika backend sukses membuat dokumen pengganti; bila gagal, dokumen asli tidak disentuh.
  const confirmAmendSign = async (signature) => {
    await mpService.amend(doc.id, form, signature);
    leaving.current = true;
    setSignOpen(false);
    notifySuccess(SIGN_COPY[SIGN_MODE.AMEND].success);
    history.push(MP_ROUTES.list("diterbitkan"));
  };

  const crumbLast = mode === "create" ? "Buat" : mode === "edit" ? "Ubah" : mode === "amend" ? "Ganti" : "Lihat";
  const header = (
    <>
      <nav aria-label="Breadcrumb" className="text-sm text-gray-500 mb-1">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li><Link to="/home" className={`hover:underline rounded ${FOCUS}`}>Beranda</Link></li><li aria-hidden="true">/</li>
          <li>eBupot</li><li aria-hidden="true">/</li>
          <li>MP</li><li aria-hidden="true">/</li>
          <li><Link to={listPath} className={`hover:underline rounded ${FOCUS}`}>{MP_VARIANTS[variantOfStatus(doc?.status)].crumb}</Link></li><li aria-hidden="true">/</li>
          <li aria-current="page" className="text-gray-800">{crumbLast}</li>
        </ol>
      </nav>
      <h1 className="text-2xl font-bold text-blue-900 mb-4">{MP_PAGE_TITLE}</h1>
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
          {load !== "loading" && <Link to={MP_ROUTES.list("belum-terbit")} className={`${BTN_OUTLINE} mt-4`}>Go to Search</Link>}
        </div>
      </div>
    );
  }

  const e = errors;
  const ids = (k, hint) => describe(`f-${k}`, { error: e[k], hint });
  const ed = getEditableFields(form);
  // Sebelum fasilitas dipilih: seluruh isian bergantung (Nama Objek, Bruto, Tarif, PPh) abu-abu & tidak dapat diisi.
  const lockNoFacility = !readOnly && !form.fasilitas;
  const lockHint = lockNoFacility ? "Pilih Fasilitas Pajak terlebih dahulu." : undefined;
  const placeholderHint = !readOnly && (form.fasilitas === FACILITY.DTP || form.fasilitas === FACILITY.NONE) ? PLACEHOLDER_NOTE : undefined;
  const dis = (flag) => !readOnly && !flag; // disabled bila tidak boleh diisi
  const nameOfMonth = form.masaPajak ? BULAN[form.masaPajak - 1] : "";
  const ptkpHint = !readOnly && ptkp.status === "unavailable" ? "Data master Status PTKP belum tersedia (menunggu integrasi backend), sehingga belum diwajibkan."
    : !readOnly && ptkp.status === "error" ? "Data master Status PTKP gagal dimuat." : undefined;

  return (
    <div className="p-4 md:p-6">
      <Prompt when={dirty} message={() => (leaving.current ? true : LEAVE_MSG)} />
      {header}
      {readOnly && (
        <p className="mb-4 text-sm text-gray-600 bg-blue-50 border border-blue-200 rounded-lg px-4 py-2" role="status">
          Mode lihat: seluruh isian bersifat baca-saja.
          {doc && canEdit(doc.status) && <> Gunakan <Link to={MP_ROUTES.edit(doc.id)} className={`underline text-blue-900 rounded ${FOCUS}`}>Ubah</Link> untuk melanjutkan pengisian.</>}
        </p>
      )}
      {mode === "amend" && (
        <p className="mb-4 text-sm text-gray-700 bg-yellow-50 border border-yellow-300 rounded-lg px-4 py-2" role="status">
          Mode ganti: data bukti pemotongan{doc?.nomorPemotongan ? ` ${doc.nomorPemotongan}` : ""} sudah dimuat. Dokumen asli tidak berubah sampai penandatanganan dokumen pengganti berhasil.
        </p>
      )}
      {serverError && <p role="alert" className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2">{serverError}</p>}

      <form noValidate onSubmit={(ev) => ev.preventDefault()}>
        <FormSection title="Informasi Umum">
          <FieldRow id="f-masaPajak" label="Masa Pajak" required error={e.masaPajak}>
            <Combobox id="f-masaPajak" value={form.masaPajak} valueLabel={nameOfMonth} readOnly={readOnly} invalid={!!e.masaPajak} describedBy={ids("masaPajak")}
              options={BULAN.map((b, i) => ({ value: i + 1, label: b }))} onChange={(v) => patch("masaPajak", v)} />
          </FieldRow>
          <FieldRow id="f-status" label="Status" required error={e.status}>
            <Combobox id="f-status" value={form.status} valueLabel={form.status} readOnly={readOnly} invalid={!!e.status} describedBy={ids("status")}
              options={MP_BUPOT_STATUS_OPTIONS} onChange={(v) => patch("status", v)} />
          </FieldRow>
          <FieldRow id="f-pegawaiAsing" label="Pegawai Asing" required error={e.pegawaiAsing}>
            <Combobox id="f-pegawaiAsing" value={form.pegawaiAsing} readOnly={readOnly} invalid={!!e.pegawaiAsing} describedBy={ids("pegawaiAsing")}
              options={PEGAWAI_ASING_OPTIONS} onChange={(v) => patch("pegawaiAsing", v)} />
          </FieldRow>
          <FieldRow id="f-nomorIdentitasWp" label="Nomor Identitas WP" required error={e.nomorIdentitasWp}>
            <TextInput id="f-nomorIdentitasWp" value={form.nomorIdentitasWp} readOnly={readOnly} invalid={!!e.nomorIdentitasWp} describedBy={ids("nomorIdentitasWp")} maxLength={30} onChange={(v) => patch("nomorIdentitasWp", v)} />
          </FieldRow>
          <FieldRow id="f-nama" label="Nama" required error={e.nama}>
            <TextInput id="f-nama" value={form.nama} readOnly={readOnly} invalid={!!e.nama} describedBy={ids("nama")} onChange={(v) => patch("nama", v)} />
          </FieldRow>
          <FieldRow id="f-alamat" label="Alamat Pegawai" required error={e.alamat}>
            <TextInput id="f-alamat" value={form.alamat} readOnly={readOnly} invalid={!!e.alamat} describedBy={ids("alamat")} maxLength={500} onChange={(v) => patch("alamat", v)} />
          </FieldRow>
          <FieldRow id="f-nomorPaspor" label="Nomor Paspor">
            <TextInput id="f-nomorPaspor" value={form.nomorPaspor} readOnly={readOnly} maxLength={30} onChange={(v) => patch("nomorPaspor", v)} />
          </FieldRow>
          <FieldRow id="f-negaraAsal" label="Negara Asal">
            <TextInput id="f-negaraAsal" value={form.negaraAsal} readOnly={readOnly} onChange={(v) => patch("negaraAsal", v)} />
          </FieldRow>
          <FieldRow id="f-statusPtkp" label="Status PTKP" required={ptkpRequired} error={e.statusPtkp} hint={ptkpHint}>
            <Combobox id="f-statusPtkp" value={form.statusPtkp} valueLabel={form.statusPtkp} readOnly={readOnly} disabled={!readOnly && ptkp.status !== "ready"}
              loading={ptkp.status === "loading"} invalid={!!e.statusPtkp} describedBy={ids("statusPtkp", ptkpHint)}
              emptyMessage="Data master Status PTKP belum tersedia." placeholder={ptkp.status === "ready" ? "Pilih salah satu" : "Belum tersedia"}
              options={ptkp.items} onChange={(v) => patch("statusPtkp", v)} />
          </FieldRow>
          <FieldRow id="f-jabatan" label="Jabatan" required error={e.jabatan}>
            <TextInput id="f-jabatan" value={form.jabatan} readOnly={readOnly} invalid={!!e.jabatan} describedBy={ids("jabatan")} onChange={(v) => patch("jabatan", v)} />
          </FieldRow>
        </FormSection>

        <FormSection title="Fasilitas Perpajakan">
          <FieldRow id="f-fasilitas" label="Fasilitas Pajak yang Dimiliki oleh Penerima Penghasilan" required error={e.fasilitas}>
            <Combobox id="f-fasilitas" value={form.fasilitas} readOnly={readOnly} invalid={!!e.fasilitas} describedBy={ids("fasilitas")}
              options={MP_FACILITY_OPTIONS} onChange={onFacility} />
          </FieldRow>
          <FieldRow id="f-namaObjekPajakId" label="Nama Objek Pajak" required error={e.namaObjekPajakId} hint={lockHint}>
            <Combobox id="f-namaObjekPajakId" value={form.namaObjekPajakId} valueLabel={form.namaObjekPajak} searchable
              disabled={dis(ed.objek)} readOnly={readOnly} loading={master.status === "loading"} emptyMessage={objectEmpty}
              placeholder={lockNoFacility ? "Pilih fasilitas pajak terlebih dahulu" : "Pilih salah satu"}
              invalid={!!e.namaObjekPajakId} describedBy={ids("namaObjekPajakId", lockHint)} options={objectOptions} onChange={onObject} />
          </FieldRow>
          <FieldRow id="f-jenisPajak" label="Jenis Pajak" required><TextInput id="f-jenisPajak" value={form.jenisPajak} disabled onChange={() => {}} /></FieldRow>
          <FieldRow id="f-kodeObjekPajak" label="Kode Objek Pajak" required><TextInput id="f-kodeObjekPajak" value={form.kodeObjekPajak} disabled onChange={() => {}} /></FieldRow>
          <FieldRow id="f-bruto" label="Penghasilan Bruto (Rp)" required error={e.bruto} hint={lockHint}>
            <MoneyInput id="f-bruto" value={form.bruto} readOnly={readOnly} disabled={dis(ed.bruto)} invalid={!!e.bruto} describedBy={ids("bruto", lockHint)}
              onChange={(v) => { setForm((f) => setBruto(f, v)); clearErr("bruto"); }} />
          </FieldRow>
          <FieldRow id="f-tarif" label="Tarif (%)" required error={e.tarif} hint={placeholderHint}>
            <PercentInput id="f-tarif" value={form.tarif} readOnly={readOnly} disabled={dis(ed.tarif)} invalid={!!e.tarif} describedBy={ids("tarif", placeholderHint)}
              onChange={(v) => { setForm((f) => setTarif(f, v)); clearErr("tarif"); }} />
          </FieldRow>
          <FieldRow id="f-pph" label="Pajak Penghasilan yang Dipotong (Rp)" required error={e.pph}>
            <MoneyInput id="f-pph" value={form.pph} readOnly={readOnly} disabled={dis(ed.pph)} invalid={!!e.pph} describedBy={ids("pph")}
              onChange={(v) => { setForm((f) => setPph(f, v)); clearErr("pph"); }} />
          </FieldRow>
          <FieldRow id="f-kap" label="KAP-KJS" required><TextInput id="f-kap" value={form.kap} disabled onChange={() => {}} /></FieldRow>
          <FieldRow id="f-nitku" label="NITKU/Nomor Identitas Sub Unit Organisasi" required><TextInput id="f-nitku" value={form.nitku} disabled onChange={() => {}} /></FieldRow>
        </FormSection>

        <div className="flex flex-wrap justify-end gap-2 mt-6 mb-2">
          {!readOnly && (
            <>
              <button type="button" className={BTN_PRIMARY} disabled={!!saving} onClick={() => run("submit")}>{saving === "submit" ? "Menyimpan..." : "Submit"}</button>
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
              ? "Submit memvalidasi isian lalu membuka penandatanganan dokumen pengganti."
              : "Submit menyimpan dokumen sebagai Siap Ditandatangani. Penerbitan dilakukan lewat tombol Terbitkan di daftar Belum Terbit."}
          </p>
        )}
      </form>

      <SignDocumentDialog open={signOpen} mode={SIGN_MODE.AMEND} count={1} service={mpService} onConfirm={confirmAmendSign} onClose={() => setSignOpen(false)} />
      <ConfirmDialog open={confirmLeave} title="Tinggalkan halaman?" tone="danger" confirmLabel="Tinggalkan" onClose={() => setConfirmLeave(false)}
        onConfirm={() => { setConfirmLeave(false); goList(); }}>
        <p>Ada perubahan yang belum disimpan. Jika Anda meninggalkan halaman ini, perubahan tersebut akan hilang.</p>
      </ConfirmDialog>
    </div>
  );
}
