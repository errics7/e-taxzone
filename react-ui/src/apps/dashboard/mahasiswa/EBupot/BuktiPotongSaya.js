import React from "react";
import { Link } from "react-router-dom";
import { InfoOutlined } from "@mui/icons-material";
import { FOCUS } from "./ui";

export default function BuktiPotongSaya() {
  return (
    <div className="p-4 md:p-6">
      <nav aria-label="Breadcrumb" className="text-sm text-gray-500 mb-1">
        <Link to="/home" className={`hover:underline rounded ${FOCUS}`}>Beranda</Link> / eBupot / <span className="text-gray-800">Bukti Potong Saya</span>
      </nav>
      <h1 className="text-2xl font-bold text-blue-900 mb-4">EBUPOT BUKTI POTONG SAYA</h1>
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-10 text-center">
        <InfoOutlined className="text-blue-900" sx={{ fontSize: 40 }} />
        <p className="mt-3 text-base font-medium text-gray-800">Halaman ini belum tersedia pada tahap ini.</p>
        <p className="text-sm text-gray-500">Bukti Potong Saya akan dikembangkan pada tahap berikutnya.</p>
      </div>
    </div>
  );
}
