// v1.8.1 Tahap 5 (P2) — urutan Keluar yang TIDAK bisa diblokir oleh log aktivitas.
// Aturan akses Firestore butuh pengguna masih masuk saat log ditulis, jadi log harus mendahului signOut;
// tetapi log yang gagal atau menggantung (mis. offline: tulis tertunda tak pernah selesai) tidak boleh
// menahan pengguna di dalam aplikasi. Modul ini murni (dependensi disuntikkan) agar bisa diuji dengan timer palsu.

/** Batas tunggu log sebelum signOut tetap dijalankan (DEFAULT E3). */
export const BATAS_WAKTU_LOG_KELUAR_MS = 1500;

/**
 * Menunggu `log` selesai, gagal, ATAU batas waktu habis — mana yang lebih dulu. Tidak pernah melempar;
 * pewaktu selalu dibersihkan.
 */
export async function tungguLogDenganBatas(
  log: PromiseLike<unknown>,
  batasMs: number = BATAS_WAKTU_LOG_KELUAR_MS
): Promise<"selesai" | "batas-waktu"> {
  let pewaktu: ReturnType<typeof setTimeout> | undefined;
  const habis = new Promise<"batas-waktu">((selesai) => {
    pewaktu = setTimeout(() => selesai("batas-waktu"), batasMs);
  });
  const selesaiAtauGagal = Promise.resolve(log).then(
    () => "selesai" as const,
    () => "selesai" as const
  );
  try {
    return await Promise.race([selesaiAtauGagal, habis]);
  } finally {
    if (pewaktu !== undefined) clearTimeout(pewaktu);
  }
}

export interface OpsiKeluar {
  /** Menulis log "logout"; kembalikan undefined bila tidak ada yang perlu dicatat. */
  catatLog: () => PromiseLike<unknown> | undefined;
  signOut: () => PromiseLike<unknown>;
  batasMs?: number;
}

/**
 * Log (paling lama `batasMs`) lalu signOut. signOut SELALU dipanggil — juga bila log menolak, melempar
 * serentak, atau menggantung. Galat signOut sendiri diteruskan ke pemanggil.
 */
export async function jalankanKeluar({ catatLog, signOut, batasMs = BATAS_WAKTU_LOG_KELUAR_MS }: OpsiKeluar): Promise<void> {
  try {
    const log = catatLog();
    if (log) await tungguLogDenganBatas(log, batasMs);
  } catch {
    // log tidak boleh menghalangi keluar
  }
  await signOut();
}
