/**
 * tagihan.ts — aturan murni satu dokumen tagihan (tanpa Firebase, mudah diuji).
 * ID tetap, validasi nominal, meter terakhir, dan rincian biaya untuk struk/WA.
 */
import { formatM3, formatRp } from "@/lib/helpers";
import { MONTHS } from "@/lib/constants";
import type { Tagihan } from "@/types";

/**
 * ID dokumen tagihan: SATU pelanggan hanya boleh punya SATU dokumen per bulan.
 * Pola yang sama diperiksa di firestore.rules (idTagihan).
 */
export function buatIdTagihan(memberId: string, tahun: number, bulan: number): string {
  return `${memberId}_${tahun}_${bulan}`;
}

export const KODE_TAGIHAN_GANDA = "tagihan-ganda";
export const KODE_TAGIHAN_TIDAK_SAH = "tagihan-tidak-sah";

export function galatBerkode(code: string, pesan: string): Error & { code: string } {
  return Object.assign(new Error(pesan), { code });
}

/** Pesan galat jika data tagihan tidak boleh disimpan; null jika sah. */
export function periksaTagihan(
  d: Pick<Tagihan, "total" | "meterAwal" | "meterAkhir" | "pemakaian" | "subtotalPemakaian">
): string | null {
  const angka = [d.total, d.meterAwal, d.meterAkhir, d.pemakaian, d.subtotalPemakaian];
  if (angka.some((n) => typeof n !== "number" || !Number.isFinite(n))) return "Angka tagihan tidak lengkap.";
  if (angka.some((n) => n < 0)) return "Tagihan tidak boleh bernilai negatif.";
  if (d.meterAkhir < d.meterAwal) return "Meter sekarang tidak boleh kurang dari meter awal.";
  return null;
}

/** Dokumen iuran rata (tanpa pembacaan meter). Data lama tanpa `jenisEntry`: meter 0 → 0. */
export function adalahIuranRata(t: Pick<Tagihan, "jenisEntry" | "meterAwal" | "meterAkhir">): boolean {
  if (t.jenisEntry) return t.jenisEntry === "rata";
  return t.meterAwal === 0 && t.meterAkhir === 0;
}

export interface InfoMeter {
  /** Meter akhir pada pencatatan meter terakhir sebelum bulan yang dientry; null = belum pernah dicatat. */
  meter: number | null;
  /** Bulan/tahun pencatatan itu (0 bila `meter` null). */
  bulan: number;
  tahun: number;
  /** Jumlah bulan setelah pencatatan itu yang belum dientry sama sekali. */
  bulanKosong: number;
  /** Jumlah bulan setelah pencatatan itu yang dientry iuran rata (air bulan itu sudah dibayar). */
  bulanIuranRata: number;
}

const indeks = (bulan: number, tahun: number) => tahun * 12 + (bulan - 1);

/**
 * Cari pencatatan meter terakhir SEBELUM (bulan, tahun) dari semua tagihan milik satu pelanggan.
 * null = pelanggan belum punya tagihan apa pun sebelum bulan itu.
 */
export function cariMeterTerakhir(
  dokumen: Pick<Tagihan, "bulan" | "tahun" | "meterAwal" | "meterAkhir" | "jenisEntry">[],
  bulan: number,
  tahun: number
): InfoMeter | null {
  const target = indeks(bulan, tahun);
  const sebelum = dokumen.filter((d) => indeks(d.bulan, d.tahun) < target);
  const bacaan = sebelum.filter((d) => !adalahIuranRata(d));
  if (sebelum.length === 0) return null;
  if (bacaan.length === 0) {
    const rata = new Set(sebelum.map((d) => indeks(d.bulan, d.tahun)));
    return { meter: null, bulan: 0, tahun: 0, bulanKosong: 0, bulanIuranRata: rata.size };
  }
  const terakhir = bacaan.reduce((a, b) => {
    const ia = indeks(a.bulan, a.tahun);
    const ib = indeks(b.bulan, b.tahun);
    if (ib !== ia) return ib > ia ? b : a;
    return b.meterAkhir > a.meterAkhir ? b : a;
  });
  const sejak = indeks(terakhir.bulan, terakhir.tahun);
  const bulanRata = new Set(
    sebelum.filter((d) => adalahIuranRata(d) && indeks(d.bulan, d.tahun) > sejak).map((d) => indeks(d.bulan, d.tahun))
  );
  return {
    meter: terakhir.meterAkhir,
    bulan: terakhir.bulan,
    tahun: terakhir.tahun,
    bulanIuranRata: bulanRata.size,
    bulanKosong: Math.max(0, target - sejak - 1 - bulanRata.size),
  };
}

export function labelBulanMeter(info: Pick<InfoMeter, "bulan" | "tahun">): string {
  return `${MONTHS[info.bulan - 1]} ${info.tahun}`;
}

/** Nomor urut berikutnya dari nomor tagihan yang sudah ada (tidak mengulang nomor setelah ada yang dihapus). */
export function nomorUrutBerikutnya(nomorAda: (string | undefined)[]): number {
  let max = 0;
  for (const nomor of nomorAda) {
    const cocok = /^TAG-\d{4}-\d{2}-(\d+)/.exec(nomor ?? "");
    if (cocok) max = Math.max(max, Number(cocok[1]));
  }
  return Math.max(max, nomorAda.length) + 1;
}

export interface BarisRincian {
  label: string;
  nominal: number;
}

/**
 * Rincian biaya yang jumlahnya SAMA dengan total tagihan, dipakai struk PDF dan teks WA.
 * Iuran rata: satu baris. Meter: abonemen + setiap blok yang kena biaya (flat atau per m³).
 */
export function rincianTagihan(t: Tagihan): BarisRincian[] {
  if (adalahIuranRata(t) && t.subtotalPemakaian === t.total && !(t.blokSnapshotList?.length)) {
    return [{ label: "Iuran rata", nominal: t.total }];
  }

  const baris: BarisRincian[] = [{ label: "Abonemen", nominal: t.abonemenSnapshot }];
  const blok = t.blokSnapshotList ?? [];

  if (blok.length > 0) {
    let batasSebelumnya = 0;
    blok.forEach((b, i) => {
      const atas = b.batasAtas ?? Math.max(t.pemakaian, batasSebelumnya);
      const volume = Math.max(0, Math.min(t.pemakaian, atas) - batasSebelumnya);
      if (b.subtotal > 0) {
        const rentang = b.batasAtas !== null ? `s/d ${formatM3(b.batasAtas)}` : `di atas ${formatM3(batasSebelumnya)}`;
        baris.push({
          label:
            b.tipe === "flat"
              ? `Blok ${i + 1} tetap (${rentang})`
              : `Blok ${i + 1} (${formatM3(volume)} × ${formatRp(b.harga)})`,
          nominal: b.subtotal,
        });
      }
      if (b.batasAtas !== null) batasSebelumnya = b.batasAtas;
    });
    return baris;
  }

  // Data lama: hanya snapshot 2 blok.
  const duaBlok = t.pemakaian > t.batasBlokSnapshot;
  if (t.subtotalBlok1 > 0) {
    const volume = duaBlok ? t.batasBlokSnapshot : t.pemakaian;
    baris.push({ label: `Blok 1 (${formatM3(volume)} × ${formatRp(t.hargaBlok1Snapshot)})`, nominal: t.subtotalBlok1 });
  }
  if (duaBlok) {
    baris.push({
      label: `Blok 2 (${formatM3(t.pemakaian - t.batasBlokSnapshot)} × ${formatRp(t.hargaBlok2Snapshot)})`,
      nominal: t.subtotalBlok2,
    });
  }
  return baris;
}
