import React from "react";
import BpuListPage from "../BpuListPage";
import { BP21_LIST_PROFILE } from "./bp21ListProfile";

export const Bp21BelumTerbit = () => <BpuListPage key="bp21-belum-terbit" variant="belum-terbit" profile={BP21_LIST_PROFILE} />;
export const Bp21Diterbitkan = () => <BpuListPage key="bp21-diterbitkan" variant="diterbitkan" profile={BP21_LIST_PROFILE} />;
export const Bp21TidakValid = () => <BpuListPage key="bp21-tidak-valid" variant="tidak-valid" profile={BP21_LIST_PROFILE} />;
