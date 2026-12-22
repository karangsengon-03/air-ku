"use client";
import { useEffect } from "react";
import { listenMembers, listenTagihan } from "@/lib/db";
import { useAppStore } from "@/store/useAppStore";

/**
 * Global data provider — dipasang SEKALI di AppShell.
 * Members: listen semua, simpan ke store.
 * Tagihan: listen bulan aktif, re-subscribe saat bulan/tahun berubah.
 * Semua view baca dari store → tidak ada delay/loading per-halaman.
 */
export function useData() {
  const { activeBulan, activeTahun, setMembers, resetMembers, setTagihan, mulaiMuatTagihan, setGalatData, firebaseUser } = useAppStore();

  // Members — subscribe sekali saat login, unsubscribe saat logout
  useEffect(() => {
    if (!firebaseUser) return;
    const unsub = listenMembers(
      (data) => { setMembers(data); setGalatData("pelanggan", false); },
      () => setGalatData("pelanggan", true)
    );
    return () => {
      unsub();
      // Reset membersLoaded juga — supaya sesi login berikutnya (ganti akun
      // tanpa refresh browser) tidak keliru menganggap data member masih valid
      // sebelum listener baru benar-benar menerima data.
      resetMembers();
    };
  }, [firebaseUser, setMembers, resetMembers, setGalatData]);

  // Tagihan — re-subscribe saat bulan/tahun aktif berubah
  useEffect(() => {
    if (!firebaseUser) return;
    // Reset dulu ke kosong supaya UI tidak tampilkan data bulan lama
    mulaiMuatTagihan();
    setGalatData("tagihan", false);
    const unsub = listenTagihan(
      activeBulan,
      activeTahun,
      (data) => { setTagihan(data); setGalatData("tagihan", false); },
      // Gagal ≠ kosong: daftar tetap "belum dimuat" supaya tidak ada entry ganda.
      () => setGalatData("tagihan", true)
    );
    return () => unsub();
  }, [firebaseUser, activeBulan, activeTahun, setTagihan, mulaiMuatTagihan, setGalatData]);
}
