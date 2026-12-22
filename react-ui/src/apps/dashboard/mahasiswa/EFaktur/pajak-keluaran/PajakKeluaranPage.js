import React, { useMemo } from "react";
import EFakturListPage from "../EFakturListPage";
import { keluaranProfile } from "./keluaranProfile";

export default function PajakKeluaranPage() {
  const profile = useMemo(keluaranProfile, []);
  return <EFakturListPage profile={profile} />;
}
