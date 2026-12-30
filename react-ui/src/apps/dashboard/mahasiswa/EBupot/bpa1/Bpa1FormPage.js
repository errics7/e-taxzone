import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, Prompt, useHistory, useParams } from "react-router-dom";
import useBeforeUnload from "../useBeforeUnload";
import toast from "react-hot-toast";
import { canEdit, canAmend, variantOfStatus, getMasaPajakOptions, masaPajakKey, masaPajakLabel } from "../bpuConstants";
import {
  BPA1_ROUTES, BPA1_VARIANTS, BPA1_PAGE_TITLE, BPA1_FACILITY_OPTIONS, BPA1_JENIS_PEMOTONGAN_OPTIONS, BPA1_PEGAWAI_ASING_OPTIONS,
} from "./bpa1Constants";
import {
  emptyBpa1Form, periodComplete, getAkhirOptions, setBpa1Awal, setBpa1Akhir, applyBpa1Object, setBpa1GrossUp,
  getBpa1Calc, validateBpa1Draft, validateBpa1Submit,
} from "./bpa1FormLogic";
import { BPA1_UNVERIFIED_RULES } from "./bpa1CalculationService";
import { bpa1Service, BPA1_AMEND_LOCKED } from "./bpa1Service";
import Combobox from "../Combobox";
import { FormSection, FieldRow, TextInput, MoneyInput, describe } from "../BpuFormFields";
import { ConfirmDialog } from "../BpuDialogs";
import { BTN_PRIMARY, BTN_OUTLINE, FOCUS } from "../ui";

const LEAVE_MSG = "Perubahan belum disimpan. Tinggalkan halaman ini?";
const ERROR_ORDER = [
  "bekerjaLebihSatu", "masaPajakAwal", "masaPajakAkhir", "pegawaiAsing", "nomorIdentitasWp", "nama", "alamat", "negara", "jenisKelamin",
  "statusPtkp", "jabatan", "namaObjekPajakId", "jenisPemotongan", "gajiPensiun", "tunjanganPph", "iuranPensiun", "zakat",
  "pphDipotongSebelumnya", "pphDitanggungPemerintah", "fasilitas", "nitku",
];

/** mode: 'create' | 'view' | 'edit' | 'amend' */
export default function Bpa1FormPage({ mode }) {
  const { id } = useParams();
  const history = useHistory();
  const readOnly = mode === "view";
  const lockInfo = mode === "amend"; // Informasi Umum tidak dapat diubah saat Amend
  const masaOptions = useMemo(() => getMasaPajakOptions(new Date()), []);
  const [form, setForm] = useState(emptyBpa1Form);
  const [initialJson, setInitialJson] = useState(JSON.stringify(emptyBpa1Form()));
  const [doc, setDoc] = useState(null);
  const [load, setLoad] = useState(mode === "create" ? "ready" : "loading");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(null);
  const [serverError, setServerError] = useState("");
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [objects, setObjects] = useState({ status: "loading", items: [] });
  const [ptkp, setPtkp] = useState({ status: "loading", items: [] });
  const [gender, setGender] = useState({ status: "loading", items: [] });
  const [nitku, setNitku] = useState({ status: "loading", items: [] });
  const [getData, setGetData] = useState({ busy: false, message: "" });
  const leaving = useRef(false);

  const dirty = !readOnly && JSON.stringify(form) !== initialJson;
  useBeforeUnload(dirty); // tutup tab / muat ulang
  const ctx = {
    objectRequired: objects.status === "ready", ptkpRequired: ptkp.status === "ready",
    genderRequired: gender.status === "ready", nitkuRequired: nitku.status === "ready" && !lockInfo,
  };

  /* ---- muat dokumen (view/edit/amend) ---- */
  useEffect(() => {
    if (mode === "create") return undefined;
    let alive = true;
    setLoad("loading");
    bpa1Service.getDocument(id).then((d) => {
      if (!alive) return;
      if (!d) { setLoad("notfound"); return; }
      if (mode === "edit" && !canEdit(d.status)) { history.replace(BPA1_ROUTES.view(id)); return; }
      if (mode === "amend" && !canAmend(d)) { history.replace(BPA1_ROUTES.view(id)); return; }
      const f = { ...emptyBpa1Form(), ...d.form };
      setDoc(d); setForm(f); setInitialJson(JSON.stringify(f)); setLoad("ready");
    }).catch(() => alive && setLoad("error"));
    return () => { alive = false; };
  }, [id, mode, history]);

  /* ---- master (tidak diinvensi: tersedia hanya bila provider menyediakan) ---- */
  useEffect(() => {
    let alive = true;
    const pull = (fn, set) => fn().then((r) => alive && set({ status: r.available ? "ready" : "unavailable", items: r.items || [] })).catch(() => alive && set({ status: "error", items: [] }));
    pull(() => bpa1Service.getTaxObjects(), setObjects);
    pull(() => bpa1Service.getPtkpOptions(), setPtkp);
    pull(() => bpa1Service.getGenderOptions(), setGender);
    pull(() => bpa1Service.getNitkuOptions(), setNitku);
    return () => { alive = false; };
  }, []);

  const clearErr = (...ks) => setErrors((e) => { if (!ks.some((k) => e[k])) return e; const n = { ...e }; ks.forEach((k) => delete n[k]); return n; });
  const patch = (k, v) => { setForm((f) => ({ ...f, [k]: v })); clearErr(k); };

  /* ---- navigasi ---- */
  const listPath = BPA1_ROUTES.list(doc ? variantOfStatus(doc.status) : "belum-terbit");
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
    let errs = kind === "submit" ? validateBpa1Submit(form, ctx) : validateBpa1Draft(form);
    if (lockInfo) errs = Object.fromEntries(Object.entries(errs).filter(([k]) => !BPA1_AMEND_LOCKED.includes(k)));
    setErrors(errs);
    if (Object.keys(errs).length) {
      toast.error(kind === "submit" ? "Terdapat isian yang belum lengkap atau tidak valid." : "Terdapat isian yang tidak valid.");
      setTimeout(() => focusFirst(errs), 0);
      return;
    }
    setSaving(kind);
    try {
      // Amend: Update HANYA menyimpan perubahan dan mengembalikan dokumen ke Belum Terbit (tanpa Sign Document).
      const saved = mode === "amend" ? await bpa1Service.submitAmendment(doc.id, form)
        : kind === "submit" ? await bpa1Service.submit(form, doc?.id) : await bpa1Service.saveDraft(form, doc?.id);
      toast.success(mode === "amend" ? "Perubahan disimpan. Dokumen kembali ke Belum Terbit dan siap diterbitkan."
        : kind === "submit" ? "Bukti pemotongan disimpan dengan status Siap Ditandatangani." : "Konsep bukti pemotongan disimpan.");
      leaving.current = true;
      history.push(BPA1_ROUTES.list("belum-terbit"), { saved: { id: saved.id, masaPajak: form.masaPajakAwal, tahun: form.tahunAwal } });
    } catch (e) {
      setServerError(e.message || "Terjadi kesalahan pada server.");
      toast.error("Penyimpanan gagal. Silakan coba lagi.");
      setSaving(null);
    }
  };

  const onGetData = async () => {
    setGetData({ busy: true, message: "" });
    try {
      await bpa1Service.getPreviousSlip(form.nomorBuktiSebelumnya);
      setGetData({ busy: false, message: "" }); // hasil belum dipetakan: tidak ada kontrak backend
    } catch (e) {
      setGetData({ busy: false, message: e.message || "Pengambilan data gagal." });
    }
  };

  const crumbLast = mode === "create" ? "Buat" : mode === "edit" ? "Ubah" : mode === "amend" ? "Ganti" : "Lihat";
  const header = (
    <>
      <nav aria-label="Breadcrumb" className="text-sm text-gray-500 mb-1">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li><Link to="/home" className={`hover:underline rounded ${FOCUS}`}>Beranda</Link></li><li aria-hidden="true">/</li>
          <li>eBupot</li><li aria-hidden="true">/</li>
          <li>BPA1</li><li aria-hidden="true">/</li>
          <li><Link to={listPath} className={`hover:underline rounded ${FOCUS}`}>{BPA1_VARIANTS[variantOfStatus(doc?.status)].crumb}</Link></li><li aria-hidden="true">/</li>
          <li aria-current="page" className="text-gray-800">{crumbLast}</li>
        </ol>
      </nav>
      <h1 className="text-2xl font-bold text-blue-900 mb-4">{BPA1_PAGE_TITLE}</h1>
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
          {load !== "loading" && <Link to={BPA1_ROUTES.list("belum-terbit")} className={`${BTN_OUTLINE} mt-4`}>Go to Search</Link>}
        </div>
      </div>
    );
  }

  const e = errors;
  const ids = (k, hint) => describe(`f-${k}`, { error: e[k], hint });
  const calc = getBpa1Calc(form);
  const active = periodComplete(form);
  const lockLower = !readOnly && !active; // Bagian 2-4 menunggu Masa Pajak Awal & Akhir
  const lowerHint = lockLower ? "Isi Masa Pajak Awal dan Masa Pajak Akhir terlebih dahulu." : undefined;
  const akhirOptions = getAkhirOptions(masaOptions, form);
  const objectOptions = objects.items.map((i) => ({ value: i.id, label: i.name, keywords: i.kodeObjekPajak }));
  const nitkuHint = !readOnly && nitku.status === "unavailable" ? "Data master NITKU belum tersedia (menunggu integrasi backend), sehingga belum diwajibkan." : undefined;
  const money = (key, label, { required, auto, hint, lock } = {}) => (
    <FieldRow id={`f-${key}`} label={label} required={required} error={e[key]} hint={hint || lowerHint}>
      <MoneyInput id={`f-${key}`} value={auto ? calc[key] : form[key]} readOnly={readOnly} disabled={auto ? true : (lockLower || lock)} invalid={!!e[key]} describedBy={ids(key, hint || lowerHint)}
        onChange={auto ? () => {} : (v) => patch(key, v)} />
    </FieldRow>
  );
  const dis = (flag) => !readOnly && flag;

  return (
    <div className="p-4 md:p-6">
      <Prompt when={dirty} message={() => (leaving.current ? true : LEAVE_MSG)} />
      {header}
      {readOnly && (
        <p className="mb-4 text-sm text-gray-600 bg-blue-50 border border-blue-200 rounded-lg px-4 py-2" role="status">
          Mode lihat: seluruh isian bersifat baca-saja.
          {doc && canEdit(doc.status) && <> Gunakan <Link to={BPA1_ROUTES.edit(doc.id)} className={`underline text-blue-900 rounded ${FOCUS}`}>Ubah</Link> untuk melanjutkan pengisian.</>}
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
          <FieldRow id="f-bekerjaLebihSatu" label="Bekerja di Lebih dari Satu Pemberi Kerja" required error={e.bekerjaLebihSatu}>
            <Combobox id="f-bekerjaLebihSatu" value={form.bekerjaLebihSatu} readOnly={readOnly} disabled={lockInfo} invalid={!!e.bekerjaLebihSatu} describedBy={ids("bekerjaLebihSatu")}
              placeholder="Pilih" options={BPA1_PEGAWAI_ASING_OPTIONS} onChange={(v) => patch("bekerjaLebihSatu", v)} />
          </FieldRow>
          <FieldRow id="f-masaPajakAwal" label="Masa Pajak Awal" required error={e.masaPajakAwal}>
            <Combobox id="f-masaPajakAwal" value={masaPajakKey(form.masaPajakAwal, form.tahunAwal)} valueLabel={masaPajakLabel(form.masaPajakAwal, form.tahunAwal)} readOnly={readOnly} disabled={lockInfo}
              invalid={!!e.masaPajakAwal} describedBy={ids("masaPajakAwal")} placeholder="Pilih" options={masaOptions}
              onChange={(v) => { setForm((f) => setBpa1Awal(f, masaOptions.find((x) => x.value === v))); clearErr("masaPajakAwal", "masaPajakAkhir"); }} />
          </FieldRow>
          <FieldRow id="f-masaPajakAkhir" label="Masa Pajak Akhir" required error={e.masaPajakAkhir}
            hint={!readOnly && !lockInfo && form.masaPajakAwal === null ? "Pilih Masa Pajak Awal terlebih dahulu." : undefined}>
            <Combobox id="f-masaPajakAkhir" value={masaPajakKey(form.masaPajakAkhir, form.tahunAkhir)} valueLabel={masaPajakLabel(form.masaPajakAkhir, form.tahunAkhir)} readOnly={readOnly}
              disabled={lockInfo || (!readOnly && form.masaPajakAwal === null)} invalid={!!e.masaPajakAkhir} describedBy={ids("masaPajakAkhir")} placeholder="Pilih" options={akhirOptions}
              onChange={(v) => { setForm((f) => setBpa1Akhir(f, akhirOptions.find((x) => x.value === v))); clearErr("masaPajakAkhir"); }} />
          </FieldRow>
          <FieldRow id="f-status" label="Status" required>
            <TextInput id="f-status" value="NORMAL" disabled onChange={() => {}} />
          </FieldRow>
          <FieldRow id="f-pegawaiAsing" label="Pegawai Asing" required error={e.pegawaiAsing}>
            <Combobox id="f-pegawaiAsing" value={form.pegawaiAsing} readOnly={readOnly} disabled={lockInfo} invalid={!!e.pegawaiAsing} describedBy={ids("pegawaiAsing")}
              placeholder="Pilih" options={BPA1_PEGAWAI_ASING_OPTIONS} onChange={(v) => patch("pegawaiAsing", v)} />
          </FieldRow>
          <FieldRow id="f-nomorIdentitasWp" label="Nomor Identitas WP" required error={e.nomorIdentitasWp}>
            <TextInput id="f-nomorIdentitasWp" value={form.nomorIdentitasWp} readOnly={readOnly} disabled={lockInfo} invalid={!!e.nomorIdentitasWp} describedBy={ids("nomorIdentitasWp")} maxLength={30} onChange={(v) => patch("nomorIdentitasWp", v)} />
          </FieldRow>
          <FieldRow id="f-nama" label="Nama" required error={e.nama}>
            <TextInput id="f-nama" value={form.nama} readOnly={readOnly} disabled={lockInfo} invalid={!!e.nama} describedBy={ids("nama")} onChange={(v) => patch("nama", v)} />
          </FieldRow>
          <FieldRow id="f-alamat" label="Alamat" required error={e.alamat}>
            <TextInput id="f-alamat" value={form.alamat} readOnly={readOnly} disabled={lockInfo} invalid={!!e.alamat} describedBy={ids("alamat")} maxLength={500} onChange={(v) => patch("alamat", v)} />
          </FieldRow>
          <FieldRow id="f-nomorPaspor" label="Nomor Paspor">
            <TextInput id="f-nomorPaspor" value={form.nomorPaspor} readOnly={readOnly} disabled={lockInfo} maxLength={30} onChange={(v) => patch("nomorPaspor", v)} />
          </FieldRow>
          <FieldRow id="f-negara" label="Negara" required error={e.negara}>
            <TextInput id="f-negara" value={form.negara} readOnly={readOnly} disabled={lockInfo} invalid={!!e.negara} describedBy={ids("negara")} onChange={(v) => patch("negara", v)} />
          </FieldRow>
          <FieldRow id="f-jenisKelamin" label="Jenis Kelamin" required={gender.status === "ready"} error={e.jenisKelamin}>
            <Combobox id="f-jenisKelamin" value={form.jenisKelamin} valueLabel={gender.items.find((x) => x.value === form.jenisKelamin)?.label} readOnly={readOnly} disabled={lockInfo || (!readOnly && gender.status !== "ready")}
              invalid={!!e.jenisKelamin} describedBy={ids("jenisKelamin")} placeholder={gender.status === "ready" ? "Pilih" : "Belum tersedia"} options={gender.items} onChange={(v) => patch("jenisKelamin", v)} />
          </FieldRow>
          <FieldRow id="f-statusPtkp" label="Status PTKP" required={ptkp.status === "ready"} error={e.statusPtkp}>
            <Combobox id="f-statusPtkp" value={form.statusPtkp} valueLabel={form.statusPtkp} readOnly={readOnly} disabled={lockInfo || (!readOnly && ptkp.status !== "ready")}
              loading={ptkp.status === "loading"} invalid={!!e.statusPtkp} describedBy={ids("statusPtkp")} emptyMessage="Data master Status PTKP belum tersedia."
              placeholder={ptkp.status === "ready" ? "Pilih Status PTKP" : "Belum tersedia"} options={ptkp.items} onChange={(v) => patch("statusPtkp", v)} />
          </FieldRow>
          <FieldRow id="f-jabatan" label="Jabatan" required error={e.jabatan}>
            <TextInput id="f-jabatan" value={form.jabatan} readOnly={readOnly} disabled={lockInfo} invalid={!!e.jabatan} describedBy={ids("jabatan")} onChange={(v) => patch("jabatan", v)} />
          </FieldRow>
          <FieldRow id="f-namaObjekPajakId" label="Nama Objek Pajak" required={objects.status === "ready"} error={e.namaObjekPajakId}>
            <Combobox id="f-namaObjekPajakId" value={form.namaObjekPajakId} valueLabel={form.namaObjekPajak} searchable readOnly={readOnly} disabled={lockInfo || (!readOnly && objects.status !== "ready")}
              loading={objects.status === "loading"} invalid={!!e.namaObjekPajakId} describedBy={ids("namaObjekPajakId")} placeholder="Pilih salah satu" emptyMessage="Data master Nama Objek Pajak belum tersedia."
              options={objectOptions} onChange={(v) => { setForm((f) => applyBpa1Object(f, objects.items.find((i) => i.id === v))); clearErr("namaObjekPajakId"); }} />
          </FieldRow>
          <FieldRow id="f-jenisPajak" label="Jenis Pajak" required><TextInput id="f-jenisPajak" value={form.jenisPajak} disabled onChange={() => {}} /></FieldRow>
          <FieldRow id="f-kodeObjekPajak" label="Kode Objek Pajak" required><TextInput id="f-kodeObjekPajak" value={form.kodeObjekPajak} disabled onChange={() => {}} /></FieldRow>
          <FieldRow id="f-jenisPemotongan" label="Jenis Pemotongan" required error={e.jenisPemotongan}>
            <Combobox id="f-jenisPemotongan" value={form.jenisPemotongan} valueLabel={BPA1_JENIS_PEMOTONGAN_OPTIONS.find((x) => x.value === form.jenisPemotongan)?.label} readOnly={readOnly} disabled={lockInfo}
              invalid={!!e.jenisPemotongan} describedBy={ids("jenisPemotongan")} placeholder="Pilih" options={BPA1_JENIS_PEMOTONGAN_OPTIONS} onChange={(v) => patch("jenisPemotongan", v)} />
          </FieldRow>
        </FormSection>

        <FormSection title="Penghasilan Bruto">
          {money("gajiPensiun", "Gaji/Pensiun atau THT/JHT (Rp)", { required: true })}
          <FieldRow id="f-grossUp" label="Penghitungan Gross Up" hint={lowerHint}>
            <input id="f-grossUp" type="checkbox" className={`h-4 w-4 mt-2 rounded border-gray-400 ${FOCUS}`} checked={!!form.grossUp} disabled={readOnly || lockLower}
              onChange={(ev) => { setForm((f) => setBpa1GrossUp(f, ev.target.checked)); clearErr("tunjanganPph"); }} />
          </FieldRow>
          {money("tunjanganPph", "Tunjangan PPh (Rp)", { required: true, lock: form.grossUp, hint: form.grossUp && !readOnly ? "Gross Up dipakai: nilai terisi otomatis, tetapi rumus Gross Up belum tersedia sehingga belum dihitung (dianggap kosong)." : undefined })}
          {money("tunjanganLain", "Tunjangan Lainnya, Uang Lembur dan Sebagainya (Rp)")}
          {money("honorarium", "Honorarium dan Imbalan Lain Sejenisnya (Rp)")}
          {money("premiAsuransi", "Premi Asuransi yang Dibayar Pemberi Kerja (Rp)")}
          {money("natura", "Penerimaan Dalam Bentuk Natura dan Kenikmatan Lainnya yang Dikenakan Pemotongan PPh Pasal 21 (Rp)")}
          {money("tantiem", "Tantiem, Bonus, Gratifikasi, Jasa Produksi dan THR (Rp)")}
          {money("jumlahBruto", "Jumlah Penghasilan Bruto (Rp)", { auto: true })}
        </FormSection>

        <FormSection title="Pengurang">
          {money("biayaJabatan", "Biaya Jabatan/Biaya Pensiun (Rp)", { auto: true })}
          {money("iuranPensiun", "Iuran Pensiun atau Iuran THT/JHT (Rp)", { required: true })}
          {money("zakat", "Zakat atau Sumbangan Keagamaan yang Bersifat Wajib (Rp)", { required: true })}
          {money("jumlahPengurang", "Jumlah Pengurangan (Rp)", { auto: true })}
        </FormSection>

        <FormSection title="Penghitungan PPh Pasal 21">
          {!readOnly && (
            <p className="mb-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-3 py-2" role="note">
              Hasil hitung otomatis memakai aturan sementara yang belum diverifikasi ({BPA1_UNVERIFIED_RULES.join("; ")}) dan bukan hasil resmi; backend wajib menghitung ulang.{form.grossUp && " Gross Up belum dihitung."}
            </p>
          )}
          {money("jumlahNeto", "Jumlah Penghasilan Neto (Rp)", { auto: true, required: true })}
          <FieldRow id="f-nomorBuktiSebelumnya" label="Nomor Bukti Pemotongan BPA1/BPA2 dari Pemberi Kerja Sebelumnya (Jika Ada)" hint={lowerHint}>
            <TextInput id="f-nomorBuktiSebelumnya" value={form.nomorBuktiSebelumnya} readOnly={readOnly} disabled={lockLower} maxLength={60} onChange={(v) => { patch("nomorBuktiSebelumnya", v); setGetData((g) => ({ ...g, message: "" })); }} />
            {!readOnly && (
              <div className="mt-2">
                <button type="button" id="f-getData" className={BTN_PRIMARY} disabled={lockLower || getData.busy || !form.nomorBuktiSebelumnya.trim()} onClick={onGetData}>{getData.busy ? "Memuat..." : "Get Data"}</button>
                {getData.message && <p role="alert" className="mt-1 text-xs text-red-600">{getData.message}</p>}
                {!getData.message && <p className="mt-1 text-xs text-amber-700">Get Data belum terintegrasi dengan backend; tidak ada data yang diisi otomatis.</p>}
              </div>
            )}
          </FieldRow>
          {money("netoSebelumnya", "Penghasilan Neto dari Bukti Pemotongan Sebelumnya (Rp)", { auto: true })}
          {money("netoSetahun", "Jumlah Penghasilan Neto untuk Perhitungan PPh Pasal 21 (Setahun/Disetahunkan) (Rp)", { auto: true, required: true })}
          {money("ptkp", "Penghasilan Tidak Kena Pajak (Rp)", { auto: true, required: true,  })}
          {money("pkp", "Penghasilan Kena Pajak Setahun/Disetahunkan (Rp)", { auto: true })}
          {money("pphAtasPkp", "PPh Pasal 21 atas Penghasilan Kena Pajak Setahun/Disetahunkan (Rp)", { auto: true, required: true })}
          {money("pphTerutang", "PPh Pasal 21 Terutang (Rp)", { auto: true })}
          {money("pphDipotongSebelumnya", "PPh Pasal 21 Dipotong dari Bukti Pemotongan Sebelumnya (Rp)", { required: true })}
          {money("pphTerutangIni", "PPh Pasal 21 Terutang pada Bukti Pemotongan Ini (Dapat Dikreditkan pada SPT Tahunan) (Rp)", { auto: true, required: true })}
          {money("pphDitanggungPemerintah", "PPh Pasal 21 yang Telah Dipotong/Ditanggung Pemerintah (Rp)", { required: true })}
          {money("pphKurangLebih", "PPh Pasal 21 Kurang (Lebih) Dipotong pada Masa Pajak Desember/Masa Pajak Terakhir (Rp)", { auto: true, required: true })}
          <FieldRow id="f-fasilitas" label="Jenis Fasilitas pada Masa Pajak Desember/Masa Pajak Terakhir" required error={e.fasilitas} hint={lowerHint}>
            <Combobox id="f-fasilitas" value={form.fasilitas} readOnly={readOnly} disabled={dis(lockLower)} invalid={!!e.fasilitas} describedBy={ids("fasilitas", lowerHint)} placeholder="Pilih Fasilitas"
              options={BPA1_FACILITY_OPTIONS} onChange={(v) => patch("fasilitas", v)} />
          </FieldRow>
          <FieldRow id="f-kodePenghasilan" label="Kode Penghasilan">
            <TextInput id="f-kodePenghasilan" value={calc.kodePenghasilan || ""} disabled onChange={() => {}} />
          </FieldRow>
          <FieldRow id="f-nitku" label="NITKU/Nomor Identitas Sub Unit Organisasi" required={nitku.status === "ready"} error={e.nitku} hint={nitkuHint}>
            <Combobox id="f-nitku" value={form.nitku} valueLabel={form.nitku} readOnly={readOnly} disabled={lockInfo || (!readOnly && (lockLower || nitku.status !== "ready"))} loading={nitku.status === "loading"}
              invalid={!!e.nitku} describedBy={ids("nitku", nitkuHint)} emptyMessage="Data master NITKU belum tersedia." placeholder={nitku.status === "ready" ? "Pilih NITKU" : "Belum tersedia"}
              options={nitku.items} onChange={(v) => patch("nitku", v)} />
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
