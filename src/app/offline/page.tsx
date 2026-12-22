"use client";
import { WifiOff, RefreshCw } from "lucide-react";
import { APP_NAME } from "@/lib/constants";

/**
 * offline/page.tsx — Halaman fallback saat Service Worker mendeteksi
 * bahwa user offline dan konten tidak tersedia di cache.
 * SW mengalihkan ke /offline ketika fetch gagal.
 * #28 Fix: tambah info data cache, tombol reload (bukan redirect ke /)
 */
export default function OfflinePage() {
  return (
    <div className="stat-page">
      <div className="stat-ill t-red">
        <WifiOff size={52} aria-hidden="true" />
      </div>
      <h1>Tidak Ada Koneksi</h1>
      <p>
        {APP_NAME} membutuhkan koneksi internet untuk memuat data terbaru.
        Periksa koneksi Wi-Fi atau data seluler Anda.
      </p>
      {/* #28 Fix: info data cache */}
      <p className="stat-note">
        Data yang sudah dimuat sebelumnya masih bisa dilihat setelah koneksi kembali.
      </p>
      {/* #28 Fix: tombol reload (bukan redirect ke /) */}
      <button className="btn-primary" onClick={() => window.location.reload()}>
        <RefreshCw size={16} aria-hidden="true" />
        Coba Lagi
      </button>
    </div>
  );
}
