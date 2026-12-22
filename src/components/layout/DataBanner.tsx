"use client";
import { useAppStore } from "@/store/useAppStore";
import Banner from "@/components/ui/Banner";

const NAMA = { pengaturan: "pengaturan tarif", pelanggan: "daftar pelanggan", tagihan: "tagihan bulan ini" } as const;

/** Peringatan bila data gagal dimuat — supaya daftar kosong tidak disangka "memang belum ada". */
export default function DataBanner() {
  const galatData = useAppStore((s) => s.galatData);
  const gagal = (Object.keys(NAMA) as (keyof typeof NAMA)[]).filter((k) => galatData?.[k]);
  if (gagal.length === 0) return null;
  return (
    <Banner tone="warn">
      Gagal memuat {gagal.map((k) => NAMA[k]).join(", ")}. Periksa koneksi lalu muat ulang aplikasi.
    </Banner>
  );
}
