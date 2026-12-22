// src/components/features/tunggakan/jalankanLunasSemua.ts
// v1.8.0 Tahap 2 (SPEC §6 butir 4) — eksekusi "Tandai Semua Lunas" SETELAH satu dialog konfirmasi.
// Terpisah dari lunasSemua.ts (murni) karena modul ini memanggil Firestore lewat @/lib/db.

import { MONTHS } from "@/lib/constants";
import { updateTagihanStatus } from "@/lib/db";
import { catatLogAman } from "@/components/features/settings/logAktivitas";
import type { Tagihan } from "@/types";
import type { RencanaLunasSemua } from "./lunasSemua";

export interface HasilLunasSemua {
  status: "sukses" | "gagal" | "terkunci" | "kosong";
  /** Jumlah dokumen yang statusnya SUDAH menjadi lunas (dihitung setelah updateTagihanStatus berhasil). */
  berhasil: number;
  /** Jumlah dokumen nyata dalam rencana. */
  total: number;
  /** Dokumen tempat proses berhenti (hanya bila status === "gagal"). */
  gagalPada?: Tagihan;
}

export interface OpsiLunasSemua {
  /** Aplikasi terkunci atau peran tidak berhak → tidak ada panggilan ke db sama sekali. */
  terkunci: boolean;
  userEmail: string;
  userRole: string;
}

/**
 * Tandai lunas semua dokumen nyata dalam rencana, BERURUTAN dari terlama.
 * Per dokumen: updateTagihanStatus(id, "lunas") lalu satu log LUNAS_TUNGGAKAN dengan format detail
 * yang SAMA dengan penandaan tunggal. Bila status satu dokumen gagal diperbarui: BERHENTI —
 * dokumen berikutnya tidak disentuh — dan hasil memuat jumlah yang sudah lunas. (v1.8.1 P2: log yang
 * gagal atau tertunda TIDAK lagi menghentikan proses.)
 */
export async function jalankanLunasSemua(rencana: RencanaLunasSemua, opsi: OpsiLunasSemua): Promise<HasilLunasSemua> {
  const total = rencana.dokumen.length;
  if (opsi.terkunci) return { status: "terkunci", berhasil: 0, total };
  if (total === 0) return { status: "kosong", berhasil: 0, total };

  let berhasil = 0;
  for (const t of rencana.dokumen) {
    try {
      if (!t.id) throw new Error("Dokumen tanpa id");
      await updateTagihanStatus(t.id, "lunas");
      berhasil++;
      // v1.8.1 (P2): log TIDAK menahan atau menghentikan proses (tanpa await; galat ditelan catatLogAman).
      void catatLogAman(
        "LUNAS_TUNGGAKAN",
        `${t.memberNama} — ${MONTHS[t.bulan - 1]} ${t.tahun} (${t.nomorTagihan})`,
        { email: opsi.userEmail, role: opsi.userRole }
      );
    } catch {
      return { status: "gagal", berhasil, total, gagalPada: t };
    }
  }
  return { status: "sukses", berhasil, total };
}

/** Teks toast untuk hasil eksekusi (SPEC §6 butir 4). */
export function pesanHasilLunasSemua(hasil: HasilLunasSemua): { tipe: "sukses" | "galat"; teks: string } {
  switch (hasil.status) {
    case "sukses":
      return { tipe: "sukses", teks: `${hasil.berhasil} tagihan ditandai lunas.` };
    case "gagal": {
      const t = hasil.gagalPada;
      const bulanTahun = t ? `${MONTHS[t.bulan - 1]} ${t.tahun}` : "tagihan ini";
      return { tipe: "galat", teks: `Gagal pada ${bulanTahun}. ${hasil.berhasil} dari ${hasil.total} tagihan sudah lunas.` };
    }
    case "terkunci":
      return { tipe: "galat", teks: "Aplikasi terkunci. Hubungi admin." };
    case "kosong":
      return { tipe: "galat", teks: "Pelanggan ini belum di-entry. Gunakan menu Entry untuk mencatat pembayaran." };
  }
}
