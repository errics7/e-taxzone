import React from "react";
import KeluaranFormPage from "../pajak-keluaran/KeluaranFormPage";

/** Faktur Pajak Masukan = form Pajak Keluaran yang sama persis; lawan transaksi berlabel Penjual (simulasi, tanpa akun lawan transaksi). */
export default function MasukanFormPage(props) {
  return <KeluaranFormPage {...props} variant="masukan" />;
}
