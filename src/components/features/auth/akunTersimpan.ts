// v1.8.1 Tahap 5 (P3c) — SATU-SATUNYA tempat yang tahu nama kunci "akun tersimpan" di localStorage.
// Dipakai halaman Login (baca, simpan, lupakan) dan alur Keluar bersama (lupakan). Tak ada kode lain
// yang boleh menulis literal kunci ini. Isi/nama kunci TIDAK berubah dari v1.8.0.

export const KUNCI_EMAIL_TERSIMPAN = "airku_saved_email";
export const KUNCI_SANDI_TERSIMPAN = "airku_saved_pw";

export interface AkunTersimpan {
  email: string | null;
  pw: string | null;
}

/** Isi kunci di perangkat ini; di server (tanpa window) = tanpa akun. TIDAK mengubah isi localStorage. */
export function bacaAkunTersimpan(): AkunTersimpan {
  if (typeof window === "undefined") return { email: null, pw: null };
  return {
    email: localStorage.getItem(KUNCI_EMAIL_TERSIMPAN),
    pw: localStorage.getItem(KUNCI_SANDI_TERSIMPAN),
  };
}

/** Ada akun yang bisa dipakai masuk satu ketukan (email DAN kata sandi tersimpan). */
export function adaAkunTersimpan(akun: AkunTersimpan = bacaAkunTersimpan()): boolean {
  return !!akun.email && !!akun.pw;
}

/** Disimpan setelah login lewat form berhasil — urutan dan nilai sama seperti sebelumnya (email, lalu kata sandi). */
export function simpanAkunTersimpan(email: string, pw: string): void {
  localStorage.setItem(KUNCI_EMAIL_TERSIMPAN, email);
  localStorage.setItem(KUNCI_SANDI_TERSIMPAN, pw);
}

/** "Lupakan": hapus HANYA dua kunci akun tersimpan. Sesi Firebase tidak disentuh (tanpa signIn/signOut). */
export function lupakanAkunTersimpan(): void {
  localStorage.removeItem(KUNCI_EMAIL_TERSIMPAN);
  localStorage.removeItem(KUNCI_SANDI_TERSIMPAN);
}

/** Peringatan yang sama dipakai konfirmasi di kartu Login dan kotak centang di dialog Keluar. */
export const PESAN_LUPAKAN_AKUN =
  "Hapus email dan kata sandi tersimpan dari perangkat ini? Pastikan Anda masih ingat kata sandinya.";
