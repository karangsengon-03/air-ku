// src/components/features/tunggakan/lunasSemua.ts
// v1.8.0 Tahap 2 (SPEC §6) — rencana "Tandai Semua Lunas" untuk satu pelanggan.
// FUNGSI MURNI: tanpa Firebase/db/store, agar mudah diuji dan aman diimpor kartu (UI).
// Eksekusinya ada di jalankanLunasSemua.ts.

import { MONTHS } from "@/lib/constants";
import { formatRp } from "@/lib/helpers";
import type { Tagihan } from "@/types";

export const JUDUL_LUNAS_SEMUA = "Tandai Lunas Semua Tagihan";

/**
 * Tagihan turunan UI (bulan tanpa dokumen di Firestore). Dokumen nyata TIDAK PERNAH
 * bercatatan 'belum-dientry' maupun ber-id 'virtual-…'; tagihan turunan selalu keduanya.
 */
export function isTagihanVirtual(t: { id?: string; catatan?: string }): boolean {
  return t.catatan === "belum-dientry" || (t.id?.startsWith("virtual-") ?? false);
}

export interface RencanaLunasSemua {
  /** Dokumen NYATA saja, terurut dari bulan TERLAMA ke terbaru. */
  dokumen: Tagihan[];
  /** Label "Bulan Tahun" bulan tanpa dokumen (tidak ikut dilunasi), terlama → terbaru. */
  bulanTanpaDokumen: string[];
  /** Jumlah nominal dokumen nyata (bulan tanpa dokumen bernominal Rp 0 dan tidak menambah). */
  total: number;
  judul: string;
  /** Pesan dialog konfirmasi (multibaris), format persis SPEC §6 butir 3. */
  pesan: string;
}

const urutTerlama = (a: Tagihan, b: Tagihan) => a.tahun - b.tahun || a.bulan - b.bulan;
const labelBulan = (t: Pick<Tagihan, "bulan" | "tahun">) => `${MONTHS[t.bulan - 1]} ${t.tahun}`;

/** Susun rencana "Tandai Semua Lunas" dari satu grup tunggakan pelanggan. Tidak mengubah masukan. */
export function susunRencanaLunasSemua(group: { memberNama: string; tagihan: Tagihan[] }): RencanaLunasSemua {
  const dokumen = group.tagihan.filter((t) => !isTagihanVirtual(t)).sort(urutTerlama);
  const bulanTanpaDokumen = group.tagihan.filter(isTagihanVirtual).sort(urutTerlama).map(labelBulan);
  const total = dokumen.reduce((jumlah, t) => jumlah + t.total, 0);

  const baris = [
    `Pelanggan: ${group.memberNama}`,
    ...dokumen.map((t) => `${labelBulan(t)} — ${formatRp(t.total)}`),
    `Total: ${formatRp(total)}`,
  ];
  let pesan = baris.join("\n");
  if (bulanTanpaDokumen.length > 0) {
    pesan += `\n\nTidak ikut dilunasi (belum dientry, nominal belum ada): ${bulanTanpaDokumen.join(", ")}.`;
  }

  return { dokumen, bulanTanpaDokumen, total, judul: JUDUL_LUNAS_SEMUA, pesan };
}
