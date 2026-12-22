"use client";
import { useState, useEffect, useSyncExternalStore } from "react";
import Image from "next/image";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signInWithEmailAndPassword, browserLocalPersistence, setPersistence } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useAppStore } from "@/store/useAppStore";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, KeyRound, LogIn, Mail, RefreshCw } from "lucide-react";
import { APP_NAME, APP_VERSION } from "@/lib/constants";
import Avatar from "@/components/ui/Avatar";
import { handleFirebaseError } from "@/lib/firebase-errors";
import { loginSchema, LoginFormValues } from "@/schemas";
import {
  AkunTersimpan,
  PESAN_LUPAKAN_AKUN,
  bacaAkunTersimpan,
  lupakanAkunTersimpan,
  simpanAkunTersimpan,
} from "@/components/features/auth/akunTersimpan";

// Penutup 1.8.0 (poin 11b): akun tersimpan TIDAK lagi dibaca saat render. Server tidak punya localStorage, jadi
// render server dan render hidrasi pertama memakai getServerSnapshot; setelah hidrasi React membaca localStorage
// (getSnapshot) — tanpa galat hidrasi. Dibaca SEKALI per kemunculan halaman, isi localStorage tidak diubah.
// v1.8.1 (P8): getServerSnapshot kini mengembalikan sentinel null = "belum dibaca" (bukan "tanpa akun"): selama itu
// halaman menampilkan PENAHAN berukuran kartu (tanpa kontrol), bukan form yang lalu berganti jadi kartu akun
// (kilatan; di ponsel lambat form sempat tampil dan bisa diketik sebelum JS aktif). Navigasi sisi-klien (tanpa
// hidrasi) langsung memakai getSnapshot, jadi langsung benar tanpa penahan.
const TANPA_AKUN_TERSIMPAN: AkunTersimpan = { email: null, pw: null };
const BELUM_DIBACA = null;

function buatSumberAkunTersimpan() {
  let cache: AkunTersimpan | null = null;
  const pendengar = new Set<() => void>();
  return {
    langgan: (beritahu: () => void) => {
      pendengar.add(beritahu);
      return () => {
        pendengar.delete(beritahu);
      };
    },
    ambil: (): AkunTersimpan | null => cache ?? (cache = bacaAkunTersimpan()),
    ambilServer: (): AkunTersimpan | null => BELUM_DIBACA,
    // v1.8.1 (P3a): "Lupakan akun ini" — hapus HANYA dua kunci akun tersimpan lalu beri tahu React supaya kartu
    // langsung berganti ke form kosong (tanpa memuat ulang). Sesi Firebase tidak disentuh.
    lupakan: () => {
      lupakanAkunTersimpan();
      cache = TANPA_AKUN_TERSIMPAN;
      pendengar.forEach((beritahu) => beritahu());
    },
  };
}

// v1.8.1 (P8): penahan berukuran kartu akun tersimpan — dipakai SAMPAI akun tersimpan dibaca. TANPA kontrol interaktif
// (tak ada yang bisa diketik sebelum JS aktif). Tinggi tiap blok = elemen aslinya di kartu akun tersimpan, DIUKUR di
// browser (judul 21, akun 70, tombol 56, dua tautan 44, jarak 14 dari .lgn-stack) supaya halaman tidak melompat saat
// kartu muncul; diverifikasi oleh skenario M8 (ukuran awal = akhir, 0 px selisih).
function PenahanKartu() {
  const blok = (tinggi: number, lebar: string, radius?: string) => ({
    height: tinggi, width: lebar, justifySelf: "center" as const, ...(radius ? { borderRadius: radius } : {}),
  });
  return (
    <div className="lgn-stack" role="status" aria-label="Memuat">
      <div className="skeleton" style={{ ...blok(21, "46%"), justifySelf: "start" }} />
      <div className="skeleton" style={blok(70, "100%", "18px")} />
      <div className="skeleton" style={blok(56, "100%")} />
      <div className="skeleton" style={blok(44, "34%")} />
      <div className="skeleton" style={blok(44, "42%")} />
    </div>
  );
}

// v1.8.1 (P3a): tautan "Lupakan akun ini" + konfirmasi INLINE di kartu (bukan showConfirm — halaman Login di luar AppShell).
// Keadaan "sedang konfirmasi" milik subkomponen ini, jadi ikut hilang bersama kartu akun tersimpan.
function TautanLupakan({ nonaktif, onLupakan }: { nonaktif: boolean; onLupakan: () => void }) {
  const [konfirmasi, setKonfirmasi] = useState(false);
  if (!konfirmasi) {
    return (
      <button type="button" className="lgn-link" disabled={nonaktif} onClick={() => setKonfirmasi(true)}>
        Lupakan akun ini
      </button>
    );
  }
  return (
    <div className="lgn-saved" role="alertdialog" aria-labelledby="lgn-lupakan-teks" style={{ display: "grid", gap: 12 }}>
      <p id="lgn-lupakan-teks" style={{ margin: 0, fontSize: "var(--fs-sm)", lineHeight: 1.5, color: "var(--color-txt2)" }}>
        {PESAN_LUPAKAN_AKUN}
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <button type="button" className="btn-secondary btn-sm" disabled={nonaktif} onClick={() => setKonfirmasi(false)}>
          Batal
        </button>
        <button type="button" className="btn-primary btn-danger btn-sm" disabled={nonaktif} onClick={onLupakan}>
          Lupakan
        </button>
      </div>
    </div>
  );
}

export default function LoginPage() {
  const { firebaseUser, authLoading } = useAppStore();
  const router = useRouter();

  const [sumberAkun] = useState(buatSumberAkunTersimpan);
  const saved = useSyncExternalStore(sumberAkun.langgan, sumberAkun.ambil, sumberAkun.ambilServer);
  const sudahDibaca = saved !== null;
  const savedEmail = saved?.email ?? null;
  const savedPw = saved?.pw ?? null;
  const [useGantiAkun, setGantiAkun] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [loginError, setLoginError] = useState("");
  // Poin 11a: jalur akun tersimpan tidak lewat handleSubmit RHF, jadi status prosesnya dipegang sendiri.
  const [savedSubmitting, setSavedSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const sedangProses = isSubmitting || savedSubmitting;

  // Paritas perilaku lama: nilai awal form = akun tersimpan (penting bila hanya email yang tersimpan).
  // Render hidrasi pertama memakai "tanpa akun", jadi isinya dipasang begitu akun tersimpan terbaca.
  useEffect(() => {
    if (saved?.email) setValue("email", saved.email);
    if (saved?.pw) setValue("password", saved.pw);
  }, [saved, setValue]);

  // Redirect if already logged in
  useEffect(() => {
    if (!authLoading && firebaseUser) router.replace("/dashboard");
  }, [authLoading, firebaseUser, router]);

  const hasSaved = !!savedEmail && !!savedPw && !useGantiAkun;

  const onSubmit = async (data: LoginFormValues) => {
    setLoginError("");
    try {
      await setPersistence(auth, browserLocalPersistence);
      await signInWithEmailAndPassword(auth, data.email.trim(), data.password);
      simpanAkunTersimpan(data.email.trim(), data.password);
      router.replace("/dashboard");
    } catch (err: unknown) {
      setLoginError(handleFirebaseError(err));
    }
  };

  const handleLoginWithSaved = async () => {
    setLoginError("");
    setSavedSubmitting(true);
    try {
      await setPersistence(auth, browserLocalPersistence);
      await signInWithEmailAndPassword(auth, savedEmail!, savedPw!);
      router.replace("/dashboard");
    } catch (err: unknown) {
      setLoginError(handleFirebaseError(err));
    } finally {
      setSavedSubmitting(false);
    }
  };

  const handleLupakan = () => {
    // Isian form tadinya terisi dari akun tersimpan → kosongkan; lalu hapus dua kunci dan beri tahu React (kartu → form).
    setValue("email", "");
    setValue("password", "");
    setLoginError("");
    sumberAkun.lupakan();
  };

  const handleGantiAkun = () => {
    setGantiAkun(true);
    setValue("email", "");
    setValue("password", "");
    setLoginError("");
  };

  return (
    <div className="lgn">
      <div className="lgn-in">
        {/* Logo */}
        <div className="lgn-brand">
          <div className="lgn-logo">
            <Image src="/icons/icon-192.png" alt={APP_NAME} width={84} height={84} priority />
          </div>
          <h1>{APP_NAME}</h1>
          <p>Manajemen Iuran Air Desa</p>
        </div>

        {/* Card */}
        <div className="card lgn-card" aria-busy={sudahDibaca ? undefined : true}>

          {/* MODE: akun tersimpan BELUM dibaca (render server + hidrasi pertama) → penahan berukuran kartu, tanpa kontrol */}
          {!sudahDibaca ? (
            <PenahanKartu />

          /* MODE: Ada credential tersimpan & belum ganti akun */
          ) : hasSaved ? (
            <div className="lgn-stack">
              <h2 className="lgn-h2" style={{ marginBottom: 0 }}>Selamat Datang</h2>

              {/* Akun tersimpan */}
              <div className="lgn-saved">
                <Avatar name={savedEmail!.split("@")[0]} size={44} />
                <div className="flex-min">
                  <b>{savedEmail}</b>
                  <small>Akun tersimpan</small>
                </div>
              </div>

              {loginError && (
                <div className="lgn-err" role="alert" style={{ color: "var(--color-belum)" }}>
                  <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>{loginError}</span>
                </div>
              )}

              <button className="btn-primary" style={{ height: 56 }}
                onClick={handleLoginWithSaved} disabled={sedangProses}>
                {sedangProses ? <><RefreshCw size={18} /> Memuat…</> : <><LogIn size={18} /> Masuk</>}
              </button>

              <button type="button" className="lgn-link" onClick={handleGantiAkun}>
                Ganti Akun
              </button>

              <TautanLupakan nonaktif={sedangProses} onLupakan={handleLupakan} />
            </div>

          ) : (
            /* MODE: Form manual (pertama kali / ganti akun) */
            <div>
              <h2 className="lgn-h2">
                {useGantiAkun ? "Ganti Akun" : "Masuk"}
              </h2>

              <form onSubmit={handleSubmit(onSubmit)} noValidate className="lgn-stack">
                <div>
                  <label htmlFor="login-email" className="lgn-lbl">Email</label>
                  <div className="lgn-ifl">
                    <Mail size={18} className="lgn-ico" aria-hidden="true" />
                    <input
                      id="login-email"
                      type="email"
                      className="input-field"
                      placeholder="nama@email.com"
                      autoComplete="email"
                      aria-invalid={errors.email ? true : undefined}
                      {...register("email")}
                    />
                  </div>
                  {errors.email && <p className="lgn-fe" style={{ color: "var(--color-belum)" }}><AlertCircle size={14} aria-hidden="true" />{errors.email.message}</p>}
                </div>

                <div>
                  <label htmlFor="login-password" className="lgn-lbl">Kata sandi</label>
                  <div className="lgn-ifl">
                    <KeyRound size={18} className="lgn-ico" aria-hidden="true" />
                    <input
                      id="login-password"
                      type={showPw ? "text" : "password"}
                      className="input-field"
                      placeholder="••••••••"
                      autoComplete="current-password"
                      aria-invalid={errors.password ? true : undefined}
                      style={{ paddingRight: 52 }}
                      {...register("password")}
                    />
                    <button type="button" className="lgn-eye" onClick={() => setShowPw(!showPw)}
                      aria-label={showPw ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}>
                      {showPw ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                    </button>
                  </div>
                  {errors.password && <p className="lgn-fe" style={{ color: "var(--color-belum)" }}><AlertCircle size={14} aria-hidden="true" />{errors.password.message}</p>}
                </div>

                {loginError && (
                  <div className="lgn-err" role="alert" style={{ color: "var(--color-belum)" }}>
                    <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>{loginError}</span>
                  </div>
                )}

                <button type="submit" className="btn-primary" style={{ height: 56, marginTop: 2 }} disabled={sedangProses}>
                  {sedangProses ? <><RefreshCw size={18} /> Memuat…</> : <><LogIn size={18} /> Masuk</>}
                </button>

                {useGantiAkun && savedEmail && (
                  <button type="button" className="lgn-link"
                    onClick={() => {
                      setGantiAkun(false);
                      setValue("email", savedEmail);
                      setValue("password", savedPw || "");
                      setLoginError("");
                    }}>
                    Batal
                  </button>
                )}
              </form>
            </div>
          )}
        </div>

        <p className="lgn-foot">{APP_NAME} · v{APP_VERSION}</p>
      </div>
    </div>
  );
}
