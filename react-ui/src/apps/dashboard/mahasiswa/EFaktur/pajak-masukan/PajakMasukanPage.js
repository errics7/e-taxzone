import React, { useMemo } from "react";
import EFakturListPage from "../EFakturListPage";
import { masukanProfile } from "./masukanProfile";

export default function PajakMasukanPage() {
  const profile = useMemo(masukanProfile, []);
  return <EFakturListPage profile={profile} />;
}
