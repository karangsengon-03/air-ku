// Sapaan header yang berganti-ganti menurut jam, hari, tanggal penting, peran,
// periode tagihan, dan koneksi. Murni fungsi (waktu dan angka acak dikirim dari
// luar) supaya bisa diuji. Menambah kalimat: cukup tulis di daftar yang sesuai,
// pakai {n} di tempat ", Nama" harus muncul.
import { MONTHS } from "@/lib/constants";
import { getFasePeriodeTagihan } from "@/lib/helpers";
import type { Role } from "@/types/common";

export interface KonteksSapaan {
  sekarang: Date;
  nama?: string;
  peran?: Role;
  online: boolean;
  /** 0 ≤ acak < 1 — menentukan kalimat mana yang dipilih. */
  acak: number;
}

type Waktu = "pagi" | "siang" | "sore" | "malam" | "larut";

export function waktuSapaan(jam: number): Waktu {
  if (jam >= 4 && jam < 11) return "pagi";
  if (jam >= 11 && jam < 15) return "siang";
  if (jam >= 15 && jam < 18) return "sore";
  if (jam >= 18 && jam < 22) return "malam";
  return "larut";
}

const MENURUT_WAKTU: Record<Waktu, string[]> = {
  pagi: ["Selamat pagi{n}", "Pagi{n}, semoga harinya lancar", "Selamat pagi{n}. Sudah sarapan?", "Pagi yang cerah untuk memulai{n}"],
  siang: ["Selamat siang{n}", "Siang{n}, jangan lupa istirahat", "Selamat siang{n}. Sudah makan siang?", "Siang{n}, jangan lupa minum"],
  sore: ["Selamat sore{n}", "Sore{n}, semoga urusan hari ini lancar", "Sore{n}, waktunya rehat sejenak", "Selamat sore{n}. Bagaimana hari ini?"],
  malam: ["Selamat malam{n}", "Malam{n}, terima kasih untuk hari ini", "Selamat malam{n}. Selamat beristirahat", "Malam yang tenang{n}"],
  larut: ["Masih terjaga{n}?", "Selamat malam{n}. Jangan lupa istirahat", "Sudah larut{n}, jaga kesehatan"],
};

// Cocok kapan saja: tidak boleh menyebut pagi/siang/sore/malam.
const UMUM = ["Halo{n}, apa kabar?", "Senang bertemu lagi{n}", "Semoga sehat selalu{n}", "Semoga air selalu lancar{n}"];

// 0 = Minggu … 6 = Sabtu
const MENURUT_HARI: Record<number, string[]> = {
  0: ["Selamat hari Minggu{n}"],
  1: ["Awal pekan yang baik{n}", "Selamat hari Senin{n}, semangat!"],
  5: ["Jumat berkah{n}", "Selamat hari Jumat{n}"],
  6: ["Selamat akhir pekan{n}"],
};

// Hari nasional bertanggal tetap (bulan-tanggal).
const HARI_PENTING: Record<string, string> = {
  "1-1": "Tahun Baru",
  "4-21": "Hari Kartini",
  "5-1": "Hari Buruh",
  "5-2": "Hari Pendidikan Nasional",
  "6-1": "Hari Lahir Pancasila",
  "8-17": "Hari Kemerdekaan",
  "10-28": "Hari Sumpah Pemuda",
  "11-10": "Hari Pahlawan",
  "12-22": "Hari Ibu",
};

const PETUGAS = {
  "belum-periode": ["Semoga tugas hari ini ringan{n}"],
  periode: ["Waktunya menagih{n}, semangat!", "Periode tagihan berjalan{n}. Semoga lancar"],
  "lewat-batas": ["Akhir bulan{n}, yuk cek yang belum lunas", "Sedikit lagi tutup bulan{n}. Semangat!"],
};

const WARGA = {
  "belum-periode": ["Gunakan air secukupnya{n}", "Hemat air, hemat biaya{n}"],
  periode: ["Sudah masuk waktu iuran air{n}", "Jangan lupa iuran air bulan ini{n}"],
  "lewat-batas": ["Sudah bayar iuran air bulan ini{n}?", "Akhir bulan{n}, yuk cek iuran air"],
};

const TANPA_SINYAL = ["Sedang tanpa sinyal{n}. Data mungkin belum terbaru", "Koneksi terputus{n}. Coba cek sinyal sebentar"];

/** Nama panggilan: kata pertama, atau dua kata bila diawali "Pak", "Bu", "H.", dan sejenisnya. */
export function namaPanggilan(nama?: string): string {
  const kata = (nama ?? "").trim().split(/\s+/).filter(Boolean);
  if (kata.length > 1 && /^(pak|bu|bapak|ibu|mas|mbak|kang|cak|h\.?|hj\.?)$/i.test(kata[0])) return `${kata[0]} ${kata[1]}`;
  return kata[0] ?? "";
}

export function daftarSapaan({ sekarang, peran, online }: Omit<KonteksSapaan, "acak" | "nama">): string[] {
  if (!online) return TANPA_SINYAL;

  const tanggal = sekarang.getDate();
  const bulan = sekarang.getMonth() + 1;
  const tahun = sekarang.getFullYear();
  const waktu = waktuSapaan(sekarang.getHours());

  const penting = HARI_PENTING[`${bulan}-${tanggal}`];
  if (penting) return [`Selamat ${penting}{n}`, `${MENURUT_WAKTU[waktu][0]}. Selamat ${penting}!`];

  const fase = getFasePeriodeTagihan(bulan, tahun, bulan, tahun, tanggal);
  return [
    ...MENURUT_WAKTU[waktu],
    ...UMUM,
    ...(MENURUT_HARI[sekarang.getDay()] ?? []),
    ...(peran === "viewer" ? WARGA : PETUGAS)[fase],
    ...(tanggal <= 3 ? [`Selamat datang di bulan ${MONTHS[bulan - 1]}{n}`, "Bulan baru, semangat baru{n}"] : []),
  ];
}

export function buatSapaan(k: KonteksSapaan): string {
  const daftar = daftarSapaan(k);
  const kalimat = daftar[Math.min(daftar.length - 1, Math.floor(k.acak * daftar.length))];
  const panggilan = namaPanggilan(k.nama);
  return kalimat.replace("{n}", panggilan ? `, ${panggilan}` : "");
}
