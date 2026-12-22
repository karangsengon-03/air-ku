// v1.8.0 Tahap 3 (poin 8) — penyusun teks Log Aktivitas untuk aksi Pengaturan/Backup + pencatat yang aman.
// Fungsi penyusun bersifat murni (diuji). DILARANG memasukkan isi backup, email, atau kata sandi ke teks log.
import { saveActivityLog } from "@/lib/db";

export type AksiDusunRT =
  | { jenis: "tambah-dusun"; dusun: string }
  | { jenis: "ubah-dusun"; dari: string; ke: string }
  | { jenis: "hapus-dusun"; dusun: string; jumlahRT: number }
  | { jenis: "tambah-rt"; dusun: string; rt: string }
  | { jenis: "hapus-rt"; dusun: string; rt: string };

// Nilai dusun/RT adalah teks bebas (mis. "Dusun Krajan", "RT 01", "001"): tidak ditambah awalan kata.
export function detailDusunRT(aksi: AksiDusunRT): string {
  switch (aksi.jenis) {
    case "tambah-dusun": return `Tambah dusun: ${aksi.dusun}`;
    case "ubah-dusun": return `Ubah nama dusun: ${aksi.dari} → ${aksi.ke}`;
    case "hapus-dusun": return `Hapus dusun: ${aksi.dusun}${aksi.jumlahRT > 0 ? ` (beserta ${aksi.jumlahRT} RT)` : ""}`;
    case "tambah-rt": return `Tambah RT: ${aksi.rt} (dusun: ${aksi.dusun})`;
    case "hapus-rt": return `Hapus RT: ${aksi.rt} (dusun: ${aksi.dusun})`;
  }
}

export interface InfoOrganisasiNilai { namaOrganisasi: string; desa: string; kecamatan: string }

const LABEL_INFO_ORGANISASI: { key: keyof InfoOrganisasiNilai; label: string }[] = [
  { key: "namaOrganisasi", label: "Nama Organisasi" },
  { key: "desa", label: "Desa" },
  { key: "kecamatan", label: "Kecamatan" },
];

/** Label field yang nilainya berbeda (urutan tetap). Hanya NAMA field — isinya tidak pernah disalin. */
export function bandingInfoOrganisasi(sebelum: InfoOrganisasiNilai, sesudah: InfoOrganisasiNilai): string[] {
  return LABEL_INFO_ORGANISASI.filter((f) => (sebelum[f.key] ?? "") !== (sesudah[f.key] ?? "")).map((f) => f.label);
}

export function detailInfoOrganisasi(fieldBerubah: string[]): string {
  return `Info organisasi diubah: ${fieldBerubah.join(", ")}`;
}

export interface RingkasanBackup {
  pelanggan: number; tagihan: number; pengeluaran: number; riwayatTarif: number; log: number;
}

/** Hanya JUMLAH dokumen per koleksi; koleksi yang tidak ada di berkas dihitung 0. */
export function ringkasBackup(data: {
  members?: unknown[]; tagihan?: unknown[]; operasional?: unknown[]; hargaHistory?: unknown[]; activityLog?: unknown[];
}): RingkasanBackup {
  const n = (a: unknown[] | undefined) => (Array.isArray(a) ? a.length : 0);
  return {
    pelanggan: n(data.members), tagihan: n(data.tagihan), pengeluaran: n(data.operasional),
    riwayatTarif: n(data.hargaHistory), log: n(data.activityLog),
  };
}

export function detailBackup(jenis: "export" | "import", r: RingkasanBackup): string {
  const total = r.pelanggan + r.tagihan + r.pengeluaran + r.riwayatTarif + r.log;
  const awal = jenis === "export" ? "Export backup" : "Import backup";
  return `${awal}: ${total} dokumen (pelanggan ${r.pelanggan}, tagihan ${r.tagihan}, pengeluaran ${r.pengeluaran}, riwayat tarif ${r.riwayatTarif}, log ${r.log})`;
}

/**
 * Mencatat log TANPA pernah menggagalkan aksi utama: galat ditelan (dicatat ke konsol) dan mengembalikan false.
 * Pemanggil memakai `void catatLogAman(...)` sehingga UI tidak menunggu tulis log.
 */
export async function catatLogAman(
  action: string,
  detail: string,
  userRole: { email?: string; role?: string } | null | undefined
): Promise<boolean> {
  try {
    await saveActivityLog(action, detail, userRole?.email || "", userRole?.role || "");
    return true;
  } catch (err) {
    console.error("[AirKu] Gagal mencatat log aktivitas:", action, err);
    return false;
  }
}
