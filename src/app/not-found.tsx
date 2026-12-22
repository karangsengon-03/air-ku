import Link from "next/link";
import { MapPin } from "lucide-react";

/**
 * not-found.tsx — Halaman 404 kustom Air-Ku.
 * Tampil saat user mengakses URL yang tidak ada.
 * Bahasa Indonesia, ramah, konsisten dengan offline page.
 */
export default function NotFound() {
  return (
    <div className="stat-page">
      <div className="stat-ill">
        <MapPin size={52} aria-hidden="true" />
      </div>
      <h1>Halaman Tidak Ditemukan</h1>
      <p>
        Halaman yang Anda cari tidak tersedia atau sudah dipindahkan.
        Silakan kembali ke beranda.
      </p>
      <Link href="/" className="btn-primary">
        Kembali ke Beranda
      </Link>
    </div>
  );
}
