import React from "react";
import BpuListPage from "../BpuListPage";
import { MP_LIST_PROFILE } from "./mpListProfile";

export const MpBelumTerbit = () => <BpuListPage key="mp-belum-terbit" variant="belum-terbit" profile={MP_LIST_PROFILE} />;
export const MpDiterbitkan = () => <BpuListPage key="mp-diterbitkan" variant="diterbitkan" profile={MP_LIST_PROFILE} />;
export const MpTidakValid = () => <BpuListPage key="mp-tidak-valid" variant="tidak-valid" profile={MP_LIST_PROFILE} />;
