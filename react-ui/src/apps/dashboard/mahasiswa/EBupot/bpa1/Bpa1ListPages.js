import React from "react";
import BpuListPage from "../BpuListPage";
import { BPA1_LIST_PROFILE } from "./bpa1ListProfile";

export const Bpa1BelumTerbit = () => <BpuListPage key="bpa1-belum-terbit" variant="belum-terbit" profile={BPA1_LIST_PROFILE} />;
export const Bpa1Diterbitkan = () => <BpuListPage key="bpa1-diterbitkan" variant="diterbitkan" profile={BPA1_LIST_PROFILE} />;
export const Bpa1TidakValid = () => <BpuListPage key="bpa1-tidak-valid" variant="tidak-valid" profile={BPA1_LIST_PROFILE} />;
