"use client";
import { useEffect } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAppStore } from "@/store/useAppStore";
import { AppSettings, defaultSettings } from "@/types";

export function useSettings() {
  const { setSettings, setGalatData } = useAppStore();

  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, "settings", "main"),
      { includeMetadataChanges: true },
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const gabungan = { ...defaultSettings, ...data } as AppSettings;
          // Dokumen lama tanpa blokTarif memakai hargaBlok1/2 miliknya, bukan blok bawaan aplikasi.
          if (!data.blokTarif) delete gabungan.blokTarif;
          setSettings(gabungan);
          setGalatData("pengaturan", false);
        } else if (!snap.metadata.fromCache) {
          // Server memastikan dokumen belum dibuat (proyek baru) — pakai default.
          setSettings(defaultSettings);
          setGalatData("pengaturan", false);
        }
      },
      (error) => {
        // Jangan diam-diam memakai tarif bawaan: tagihan bisa salah hitung. Entry ditahan sampai termuat.
        console.warn("useSettings error:", error.code, error.message);
        setGalatData("pengaturan", true);
      }
    );
    return () => unsub();
  }, [setSettings, setGalatData]);
}
