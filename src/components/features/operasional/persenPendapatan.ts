// v1.8.0 Tahap 3 (poin 12) — fungsi murni untuk "% dari pendapatan bulan ini" di hero Operasional.
// Sengaja di features/operasional (bukan src/lib): db.ts mengimpor helpers.ts, dan SPEC §10 Tahap 3
// tidak mengizinkan menyentuh berkas terlarang.
import type { Tagihan } from "@/types";

/**
 * Pendapatan bulan aktif = jumlah `total` tagihan berstatus `lunas`.
 * Definisi yang sama dengan `totalTerkumpul` Dashboard dan `pendapatan` Grafik.
 */
export function hitungPendapatanLunas(tagihan: Pick<Tagihan, "status" | "total">[]): number {
  return tagihan.reduce((jumlah, t) => (t.status === "lunas" ? jumlah + (t.total || 0) : jumlah), 0);
}

/**
 * Persentase pengeluaran terhadap pendapatan, dibulatkan (`Math.round`).
 * `null` bila pendapatan ≤ 0 (tidak ada pembagi yang bermakna) → UI tidak menampilkan apa pun.
 * Nilai di atas 100 dikembalikan apa adanya.
 */
export function hitungPersenDariPendapatan(pengeluaran: number, pendapatan: number): number | null {
  if (!(pendapatan > 0)) return null;
  return Math.round((pengeluaran / pendapatan) * 100);
}
