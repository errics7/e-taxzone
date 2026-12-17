import { taxObjectMaster } from "./taxObjectMaster";
import {
  getTaxObjectsByFacility, getTaxObjectById, getTaxObjectByCode, toFormItem, taxObjectMasterProvider, FACILITY_TYPE,
} from "./taxObjectRepository";
import { FACILITY } from "../../bpuConstants";
import { applyFacility, applyTaxObject, emptyForm, setDpp, setTarif } from "../bpuFormLogic";

describe("struktur master", () => {
  test("8 objek, id & kode unik, field wajib ada", () => {
    expect(taxObjectMaster).toHaveLength(8);
    expect(new Set(taxObjectMaster.map((o) => o.id)).size).toBe(8);
    expect(new Set(taxObjectMaster.map((o) => o.code)).size).toBe(8);
    taxObjectMaster.forEach((o) => ["id","code","name","taxType","taxNature","defaultRate","rateType","kap","facilityEligibility","verificationStatus","isActive"].forEach((k) => expect(o).toHaveProperty(k)));
  });
  test("tidak ada yang berstatus resmi; KAP tidak dikarang; PENDING tanpa tarif", () => {
    taxObjectMaster.forEach((o) => { expect(["SIMULATION_ONLY", "PENDING"]).toContain(o.verificationStatus); expect(o.kap).toBeNull(); });
    taxObjectMaster.filter((o) => o.verificationStatus === "PENDING").forEach((o) => expect(o.defaultRate).toBeNull());
  });
});

describe("fungsi akses", () => {
  test("by facility: menerima nilai master maupun nilai form", async () => {
    expect((await getTaxObjectsByFacility(FACILITY_TYPE.NONE)).length).toBe(8);
    expect((await getTaxObjectsByFacility(FACILITY.OTHER)).length).toBe(8);
    expect(await getTaxObjectsByFacility(FACILITY.DTP)).toEqual([]);
    expect(await getTaxObjectsByFacility("")).toEqual([]);
  });
  test("by facility menghormati facilityEligibility dan isActive", async () => {
    const o = taxObjectMaster[0]; const saved = { e: o.facilityEligibility, a: o.isActive };
    o.facilityEligibility = ["FASILITAS_LAINNYA"];
    expect((await getTaxObjectsByFacility(FACILITY.NONE)).find((x) => x.id === o.id)).toBeUndefined();
    expect((await getTaxObjectsByFacility(FACILITY.OTHER)).find((x) => x.id === o.id)).toBeDefined();
    o.facilityEligibility = saved.e; o.isActive = false;
    expect((await getTaxObjectsByFacility(FACILITY.OTHER)).find((x) => x.id === o.id)).toBeUndefined();
    o.isActive = saved.a;
  });
  test("by id & by code; tidak ketemu -> null", async () => {
    expect((await getTaxObjectById("OBJ-004")).name).toBe("Jasa Hukum");
    expect((await getTaxObjectByCode("24-104-07")).id).toBe("OBJ-004");
    expect(await getTaxObjectById("x")).toBeNull(); expect(await getTaxObjectByCode("x")).toBeNull();
  });
  test("mengembalikan salinan: mengubah hasil tidak mengubah master", async () => {
    const a = await getTaxObjectById("OBJ-001"); a.name = "DIUBAH"; a.facilityEligibility.push("X");
    expect(taxObjectMaster[0].name).toBe("Jasa Teknik"); expect(taxObjectMaster[0].facilityEligibility).toHaveLength(2);
  });
});

describe("pemetaan ke form & autofill", () => {
  test("SIMULATION_ONLY: tarif terpakai; PENDING: tarif null (bukan 0)", async () => {
    expect(toFormItem(await getTaxObjectById("OBJ-001"))).toMatchObject({ jenisPajak: "PPh Pasal 23", kodeObjekPajak: "24-104-01", sifatPajak: "Non Final", kap: null, tarif: 2 });
    const pend = toFormItem(await getTaxObjectById("OBJ-007"));
    expect(pend.tarif).toBeNull(); expect(pend.verificationStatus).toBe("PENDING");
    expect(toFormItem(await getTaxObjectById("OBJ-008")).sifatPajak).toBe("Final");
  });
  test("PENDING dengan defaultRate terisi tetap tidak dipakai", () => {
    expect(toFormItem({ ...taxObjectMaster[0], verificationStatus: "PENDING" }).tarif).toBeNull();
    expect(toFormItem({ ...taxObjectMaster[0], rateType: "FLAT" }).tarif).toBeNull();
  });
  test("provider menandai simulation dan NITKU tidak dikarang", async () => {
    const r = await taxObjectMasterProvider.getTaxObjects(FACILITY.NONE);
    expect(r).toMatchObject({ available: true, simulation: true }); expect(r.items).toHaveLength(8);
    expect(await taxObjectMasterProvider.getNitkuOptions()).toEqual({ available: false, items: [] });
  });
  test("Tanpa Fasilitas + Jasa Teknik: tarif 2 read-only, DPP 2.000.000 -> PPh 40.000", async () => {
    const item = toFormItem(await getTaxObjectById("OBJ-001"));
    const f = setDpp(applyTaxObject(applyFacility(emptyForm(), FACILITY.NONE), item), 2000000);
    expect(f).toMatchObject({ tarif: 2, pph: 40000, tarifUnavailable: false, kodeObjekPajak: "24-104-01" });
    expect(setTarif(f, 9).tarif).toBe(2);
  });
  test("Tanpa Fasilitas + Royalti (PENDING): tarif kosong, PPh kosong", async () => {
    const f = setDpp(applyTaxObject(applyFacility(emptyForm(), FACILITY.NONE), toFormItem(await getTaxObjectById("OBJ-007"))), 5000000);
    expect(f).toMatchObject({ tarif: null, pph: null, tarifUnavailable: true });
  });
  test("Fasilitas Lainnya + Royalti: tarif diisi pengguna -> PPh dihitung", async () => {
    let f = applyTaxObject(applyFacility(emptyForm(), FACILITY.OTHER), toFormItem(await getTaxObjectById("OBJ-007")));
    f = setTarif(setDpp(f, 1000000), 15);
    expect(f.pph).toBe(150000); expect(f.tarifUnavailable).toBe(false);
  });
});
