/**
 * tagihan.ts — Tipe data tagihan & snapshot kalkulasi
 */
import type { TagihanStatus, FirestoreTs } from './common';

export interface BlokSnapshot {
  batasAtas: number | null;
  harga: number;
  tipe?: 'per_m3' | 'flat'; // snapshot tipe blok saat entry
  subtotal: number;
}

export interface Tagihan {
  id?: string;
  nomorTagihan: string;
  memberId: string;
  memberNama: string;
  memberNomorSambungan: string;
  memberDusun: string;
  memberRT: string;
  bulan: number;
  tahun: number;
  /** 'meter' atau 'rata' (iuran rata, tanpa pembacaan meter). Kosong pada data lama. */
  jenisEntry?: 'meter' | 'rata';
  meterAwal: number;
  meterAkhir: number;
  pemakaian: number;
  hargaHistoryId: string;
  abonemenSnapshot: number;
  // Legacy 2-blok snapshot (tetap untuk backward compat)
  hargaBlok1Snapshot: number;
  batasBlokSnapshot: number;
  hargaBlok2Snapshot: number;
  // Multi-blok snapshot (jika ada)
  blokSnapshotList?: BlokSnapshot[];
  subtotalBlok1: number;
  subtotalBlok2: number;
  subtotalPemakaian: number;
  total: number;
  status: TagihanStatus;
  /** Timestamp Firestore saat tagihan dibayar, null jika belum lunas */
  tanggalBayar: FirestoreTs;
  /** Timestamp Firestore saat tagihan di-entry */
  tanggalEntry: FirestoreTs;
  entryOleh: string;
  catatan: string;
}

/**
 * Baris rekap satu pelanggan untuk satu bulan/tahun — hasil join antara
 * Tagihan mentah dan data Member (nama, dusun, rt, status lunas/menunggak).
 * Dibangun oleh buildRekapRows() di helpers.ts, dikonsumsi oleh RekapView
 * (tampilan tabel) dan lib/export.ts (PDF/Excel).
 */
export interface RekapRow {
  nama: string;
  nomorSambungan: string;
  dusun: string;
  rt: string;
  pemakaian: number;
  total: number;
  status: 'lunas' | 'belum';
  /** true jika belum bayar dan sudah lewat batas menunggak bulan itu (lihat isMenunggak di helpers.ts) */
  menunggak: boolean;
  bulan: number;
  tahun: number;
  /** true = pelanggan aktif yang belum punya dokumen tagihan bulan ini. */
  tanpaDokumen?: boolean;
  /** Fase periode tagihan bulan itu (diisi untuk baris tanpa dokumen). */
  fase?: 'belum-periode' | 'periode' | 'lewat-batas';
}
