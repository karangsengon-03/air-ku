// Aturan isian "masa nonaktif" di form pelanggan (fungsi murni).
import { Timestamp } from "firebase/firestore";
import type { PeriodeNonaktif } from "@/types/member";

/** Nilai <input type="date">: "YYYY-MM-DD". */
export interface PeriodeInput {
  mulai: string;
  selesai: string;
}

/** Pesan galat, atau null bila semua masa nonaktif masuk akal. */
export function periksaPeriode(daftar: PeriodeInput[], tanggalTerdaftar: string): string | null {
  for (const [i, p] of daftar.entries()) {
    const nama = `Masa nonaktif ke-${i + 1}`;
    if (!p.mulai || !p.selesai) return `${nama}: isi kedua tanggal, atau hapus barisnya.`;
    if (p.selesai < p.mulai) return `${nama}: tanggal aktif kembali tidak boleh sebelum tanggal nonaktif.`;
    if (tanggalTerdaftar && p.mulai.slice(0, 7) < tanggalTerdaftar.slice(0, 7)) {
      return `${nama}: tanggal nonaktif tidak boleh sebelum tanggal terdaftar.`;
    }
  }
  return null;
}

export function keTimestampPeriode(daftar: PeriodeInput[]): PeriodeNonaktif[] {
  return daftar.map((p) => ({
    mulai: Timestamp.fromDate(new Date(p.mulai)),
    selesai: Timestamp.fromDate(new Date(p.selesai)),
  }));
}
