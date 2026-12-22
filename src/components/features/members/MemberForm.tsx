"use client";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, AlertCircle, Plus, Trash2 } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { saveMember, updateMember, cekNomorSambunganTerpakai } from "@/lib/db";
import { catatLogAman } from "@/components/features/settings/logAktivitas";
import { Member, MemberStatus } from "@/types";
import { STATUS_LABEL } from "./MemberCard";
import { handleFirebaseError } from "@/lib/firebase-errors";
import { memberSchema, MemberFormValues } from "@/schemas";
import { toast } from "@/lib/toast";
import ModalPortal from "@/components/ui/ModalPortal";
import Banner from "@/components/ui/Banner";
import Segmented from "@/components/ui/Segmented";
import { generateNomorList, toDateInputValue, hariIniLokal } from "@/lib/helpers";
import { periksaPeriode, keTimestampPeriode, type PeriodeInput } from "./periodeNonaktif";
import { Timestamp } from "firebase/firestore";

interface MemberFormProps {
  editTarget: Member | null;
  onClose: () => void;
}

export default function MemberForm({ editTarget, onClose }: MemberFormProps) {
  const { settings, firebaseUser, userRole, members } = useAppStore();
  const nomorAkhir = settings.nomorSambunganAkhir ?? 100;

  // Set semua nomor yang sudah terpakai member lain
  const nomorTerpakai = useMemo(() => {
    const set = new Set<string>();
    members.forEach((m) => {
      if (m.id !== editTarget?.id) set.add(m.nomorSambungan);
    });
    return set;
  }, [members, editTarget]);

  // Generate daftar nomor + nomor milik editTarget sendiri jika di luar range
  const nomorList = useMemo(() => {
    const list = generateNomorList(nomorAkhir);
    // Jika editTarget punya nomor di luar range, tetap tambahkan
    if (editTarget?.nomorSambungan && !list.includes(editTarget.nomorSambungan)) {
      list.unshift(editTarget.nomorSambungan);
    }
    return list;
  }, [nomorAkhir, editTarget]);

  // Cek apakah semua nomor dalam range sudah habis (untuk tambah baru)
  const nomorHabis = useMemo(() => {
    if (editTarget) return false;
    return generateNomorList(nomorAkhir).every((n) => nomorTerpakai.has(n));
  }, [nomorAkhir, nomorTerpakai, editTarget]);

  // Default nomor: nomor pertama yang belum terpakai (untuk tambah baru)
  const defaultNomor = useMemo(() => {
    if (editTarget) return editTarget.nomorSambungan;
    return generateNomorList(nomorAkhir).find((n) => !nomorTerpakai.has(n)) ?? "";
  }, [nomorAkhir, nomorTerpakai, editTarget]);

  const dusunList = useMemo(() => settings.dusunList || [], [settings.dusunList]);

  // Masa nonaktif yang sudah berlalu — bisa ditambah/dihapus untuk membetulkan data lama.
  const periodeAwal = useMemo<PeriodeInput[]>(
    () => (editTarget?.periodeNonaktif ?? []).map((p) => ({ mulai: toDateInputValue(p.mulai), selesai: toDateInputValue(p.selesai) })),
    [editTarget]
  );
  const [periode, setPeriode] = useState<PeriodeInput[]>(periodeAwal);
  const ubahPeriode = (i: number, bagian: keyof PeriodeInput, nilai: string) =>
    setPeriode((daftar) => daftar.map((p, j) => (j === i ? { ...p, [bagian]: nilai } : p)));

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<MemberFormValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(memberSchema) as any,
    defaultValues: editTarget
      ? {
          nama: editTarget.nama,
          nomorSambungan: editTarget.nomorSambungan,
          alamat: editTarget.alamat,
          rt: editTarget.rt,
          dusun: editTarget.dusun,
          status: editTarget.status,
          meterAwalPertama: "",
          tanggalTerdaftar: toDateInputValue(editTarget.tanggalTerdaftar ?? editTarget.createdAt),
          tanggalNonaktif: toDateInputValue(editTarget.tanggalNonaktif),
          tanggalAktifKembali: "",
        }
      : {
          nama: "", nomorSambungan: defaultNomor, alamat: "KARANG SENGON", rt: "", dusun: "",
          status: "aktif", meterAwalPertama: "", tanggalTerdaftar: "", tanggalNonaktif: "", tanggalAktifKembali: "",
        },
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const watchedDusun = watch("dusun");
  const watchedStatus = watch("status");
  const watchedRt = watch("rt");

  const rtList = useMemo(() => {
    if (!watchedDusun) return [];
    return settings.rtPerDusun?.[watchedDusun] || [];
  }, [watchedDusun, settings.rtPerDusun]);

  // Reset RT jika dusun berubah dan RT lama tidak ada di daftar baru
  useEffect(() => {
    const rts = settings.rtPerDusun?.[watchedDusun] || [];
    if (watchedRt && !rts.includes(watchedRt)) {
      setValue("rt", "");
    }
  }, [watchedDusun, settings.rtPerDusun, watchedRt, setValue]);

  const onSubmit = async (data: MemberFormValues) => {
    // Validasi tambahan: meter awal saat tambah baru
    if (!editTarget) {
      const meterVal = parseInt(data.meterAwalPertama || "");
      if (isNaN(meterVal) || meterVal < 0) {
        setError("meterAwalPertama", { message: "Meter awal pertama wajib diisi (angka ≥ 0)" });
        return;
      }
    }

    try {
      if (settings.globalLock) {
        setError("root", { message: "Aplikasi sedang dikunci. Data tidak disimpan." });
        return;
      }
      // Validasi nomor terpakai: daftar di layar, lalu tanya server (bisa baru dipakai perangkat lain).
      const nomorBaru = data.nomorSambungan.trim();
      const nomorBerubah = nomorBaru !== editTarget?.nomorSambungan;
      if (nomorTerpakai.has(nomorBaru) || (nomorBerubah && (await cekNomorSambunganTerpakai(nomorBaru, editTarget?.id)))) {
        setError("nomorSambungan", {
          message: `Nomor sambungan "${data.nomorSambungan}" sudah digunakan pelanggan lain.`,
        });
        return;
      }

      if (editTarget) {
        const statusLama = editTarget.status;
        const statusBaru = data.status;
        const berhentiSekarang = statusLama === "aktif" && statusBaru !== "aktif";
        const aktifKembali = statusLama !== "aktif" && statusBaru === "aktif";
        // Status TIDAK berubah, tapi masih nonaktif/pindah — mis. admin cuma
        // mau mengoreksi tanggal nonaktif yang salah input sebelumnya (bukan
        // transisi status baru). Dibandingkan terhadap nilai yang sama-sama
        // dipakai untuk mengisi form saat dibuka (lihat defaultValues di atas:
        // toDateInputValue(editTarget.tanggalNonaktif)), supaya "tidak ada
        // perubahan" terdeteksi dengan benar meski keduanya kosong.
        const statusTetapNonaktif = !berhentiSekarang && !aktifKembali && statusBaru !== "aktif";
        const nilaiNonaktifTersimpan = toDateInputValue(editTarget.tanggalNonaktif);
        const koreksiTanggalNonaktif =
          statusTetapNonaktif &&
          data.tanggalNonaktif !== "" &&
          data.tanggalNonaktif !== nilaiNonaktifTersimpan;

        // Masa nonaktif yang akan disimpan: isi daftar, ditambah masa yang baru berakhir bila diaktifkan kembali.
        const daftarPeriode = [...periode];
        if (aktifKembali) {
          if (!data.tanggalNonaktif) {
            setError("tanggalNonaktif", { message: "Isi sejak kapan pelanggan ini nonaktif" });
            return;
          }
          daftarPeriode.push({ mulai: data.tanggalNonaktif, selesai: data.tanggalAktifKembali || hariIniLokal() });
        }
        const galatPeriode = periksaPeriode(daftarPeriode, data.tanggalTerdaftar);
        if (galatPeriode) {
          setError("root", { message: galatPeriode });
          return;
        }
        const periodeBerubah = JSON.stringify(daftarPeriode) !== JSON.stringify(periodeAwal);

        const updateData: Parameters<typeof updateMember>[1] = {
          // Lapisan kedua penjamin kapital — onChange di input sudah
          // meng-uppercase saat mengetik, tapi .toUpperCase() di sini
          // memastikan data yang BENAR-BENAR tersimpan ke Firestore selalu
          // kapital apa pun jalur nilainya masuk ke sini (mis. autofill).
          nama: data.nama.trim().toUpperCase(),
          nomorSambungan: data.nomorSambungan.trim(),
          alamat: data.alamat?.trim() ?? "",
          rt: data.rt ?? "",
          dusun: data.dusun,
          status: data.status,
          // Koreksi manual tanggal terdaftar — hanya dikirim jika diisi, agar
          // tidak menimpa nilai yang sudah ada dengan string kosong.
          ...(data.tanggalTerdaftar ? { tanggalTerdaftar: Timestamp.fromDate(new Date(data.tanggalTerdaftar)) } : {}),
          ...(periodeBerubah ? { periodeNonaktif: keTimestampPeriode(daftarPeriode) } : {}),
        };

        if (berhentiSekarang) {
          // Baru berhenti — catat tanggal nonaktif (manual jika diisi, else hari ini)
          updateData.tanggalNonaktif = Timestamp.fromDate(
            data.tanggalNonaktif ? new Date(data.tanggalNonaktif) : new Date()
          );
        } else if (aktifKembali) {
          // Reaktivasi — tanggal terdaftar TIDAK diubah, jadi tunggakan lama tetap ditagih;
          // bulan selama nonaktif dikecualikan lewat periodeNonaktif.
          updateData.tanggalNonaktif = null;
        } else if (koreksiTanggalNonaktif) {
          // Status tetap nonaktif/pindah, admin cuma mengoreksi tanggalnya —
          // FIX v1.4.1: sebelumnya cabang ini tidak ada sama sekali, jadi
          // koreksi tanggal nonaktif untuk pelanggan yang statusnya tidak
          // berubah tidak pernah terkirim ke Firestore (updateData tidak
          // pernah menyentuh field ini), meski toast sukses tetap muncul.
          updateData.tanggalNonaktif = Timestamp.fromDate(new Date(data.tanggalNonaktif));
        }

        await updateMember(editTarget.id!, updateData);
        void catatLogAman(
          "edit_member",
          `Edit pelanggan: ${data.nama.trim().toUpperCase()} (${data.nomorSambungan})` +
            (berhentiSekarang
              ? ` — dinonaktifkan`
              : aktifKembali
                ? ` — diaktifkan kembali`
                : koreksiTanggalNonaktif
                  ? ` — koreksi tanggal nonaktif`
                  : ""),
          // SAFE: AppShell memastikan firebaseUser tidak null sebelum render komponen ini
          { email: firebaseUser!.email!, role: userRole!.role }
        );
        toast.success("Data pelanggan diperbarui.");
      } else {
        const meterVal = parseInt(data.meterAwalPertama || "");
        await saveMember({
          nama: data.nama.trim().toUpperCase(),
          nomorSambungan: data.nomorSambungan.trim(),
          alamat: data.alamat?.trim() ?? "",
          rt: data.rt ?? "",
          dusun: data.dusun,
          status: data.status,
          meterAwalPertama: meterVal,
          // SAFE: AppShell memastikan firebaseUser tidak null sebelum render komponen ini
          createdBy: firebaseUser!.email!,
          tanggalTerdaftar: data.tanggalTerdaftar ? new Date(data.tanggalTerdaftar) : undefined,
        });
        void catatLogAman(
          "tambah_member",
          `Tambah pelanggan baru: ${data.nama.trim().toUpperCase()} (${data.nomorSambungan})`,
          // SAFE: AppShell memastikan firebaseUser tidak null sebelum render komponen ini
          { email: firebaseUser!.email!, role: userRole!.role }
        );
        toast.success("Pelanggan baru berhasil ditambahkan.");
      }
      onClose();
    } catch (e) {
      console.error(e);
      setError("root", { message: handleFirebaseError(e) });
    }
  };

  const STATUS_OPTIONS = (["aktif", "nonaktif", "pindah"] as MemberStatus[]).map((s) => ({ key: s, label: STATUS_LABEL[s] }));

  return (
    <ModalPortal>
      {/* Form layar penuh (gaya prototipe: halaman dengan tombol kembali) */}
      <div className="form-page" role="dialog" aria-modal="true" aria-labelledby="member-form-title">
        <div className="form-page-top">
          <button type="button" className="form-page-back" onClick={onClose} aria-label="Tutup form">
            <ArrowLeft size={22} aria-hidden="true" />
          </button>
          <h2 id="member-form-title" className="form-page-title">
            {editTarget ? "Edit Pelanggan" : "Tambah Pelanggan Baru"}
          </h2>
        </div>

        {/* #8 Fix: semua label form menggunakan <label htmlFor> bukan <div> */}
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="form-page-form">
          <div className="form-page-body">
            <div className="form-page-inner">

              {/* Nama — dipaksa huruf besar (kapital) baik saat mengetik maupun
                  saat tersimpan, supaya data pelanggan konsisten rapi. onChange
                  custom ini menimpa onChange bawaan dari register("nama") di
                  spread sebelumnya (urutan prop JSX: yang ditulis belakangan
                  menang) — sengaja, supaya kita bisa transformasi nilainya
                  sebelum diteruskan ke RHF. shouldValidate/shouldDirty dijaga
                  true supaya validasi & status form tetap berjalan normal. */}
              <div className="fld">
                <label htmlFor="member-nama" className="fld-label">Nama Lengkap *</label>
                <input id="member-nama" className={`input-field${errors.nama ? " bad" : ""}`} placeholder="Nama pelanggan"
                  {...register("nama")}
                  onChange={(e) => setValue("nama", e.target.value.toUpperCase(), { shouldValidate: true, shouldDirty: true })} />
                {errors.nama && <div className="field-err"><AlertCircle size={14} aria-hidden="true" />{errors.nama.message}</div>}
              </div>

              {/* Dusun + RT berdampingan */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                {/* Dusun */}
                <div className="fld" style={{ minWidth: 0 }}>
                  <label htmlFor="member-dusun" className="fld-label">Dusun *</label>
                  {dusunList.length > 0 ? (
                    <select id="member-dusun" className={`input-field${errors.dusun ? " bad" : ""}`} style={{ cursor: "pointer" }}
                      {...register("dusun")}
                      onChange={(e) => { setValue("dusun", e.target.value); setValue("rt", ""); }}>
                      <option value="">-- Pilih Dusun --</option>
                      {dusunList.map((d) => <option key={d} value={d}>{d}</option>)}
                    </select>
                  ) : (
                    <input id="member-dusun" className={`input-field${errors.dusun ? " bad" : ""}`} placeholder="Nama dusun"
                      {...register("dusun")} />
                  )}
                </div>

                {/* RT */}
                <div className="fld" style={{ minWidth: 0 }}>
                  <label htmlFor="member-rt" className="fld-label">RT</label>
                  <select id="member-rt" className="input-field" style={{ cursor: "pointer" }}
                    {...register("rt")}>
                    <option value="">-- Pilih RT --</option>
                    {rtList.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
              </div>
              {errors.dusun && <div className="field-err" style={{ marginTop: -6 }}><AlertCircle size={14} aria-hidden="true" />{errors.dusun.message}</div>}

              {/* Nomor Sambungan — dropdown */}
              <div className="fld">
                <label htmlFor="member-nomor" className="fld-label">Nomor Sambungan *</label>
                {nomorHabis ? (
                  <Banner tone="danger" icon={AlertCircle}>
                    Semua nomor 001–{String(nomorAkhir).padStart(3, "0")} sudah terpakai. Tambah alokasi di Pengaturan.
                  </Banner>
                ) : (
                  <select id="member-nomor" className={`input-field mono${errors.nomorSambungan ? " bad" : ""}`} style={{ cursor: "pointer" }}
                    {...register("nomorSambungan")}>
                    {nomorList.map((n) => {
                      const terpakai = nomorTerpakai.has(n);
                      const isSelf = n === editTarget?.nomorSambungan;
                      return (
                        <option key={n} value={n} disabled={terpakai && !isSelf}>
                          {n}{terpakai && !isSelf ? " (terpakai)" : ""}
                        </option>
                      );
                    })}
                  </select>
                )}
                {errors.nomorSambungan && <div className="field-err"><AlertCircle size={14} aria-hidden="true" />{errors.nomorSambungan.message}</div>}
              </div>

              {/* Alamat */}
              <div className="fld">
                <label htmlFor="member-alamat" className="fld-label">Alamat</label>
                <textarea id="member-alamat" className="input-field"
                  style={{ height: "auto", paddingTop: 14, paddingBottom: 14, resize: "none", minHeight: 80 }}
                  placeholder="Alamat lengkap"
                  rows={2}
                  {...register("alamat")} />
              </div>

              {/* Tanggal Terdaftar — opsional, default waktu submit jika kosong */}
              <div className="fld">
                <label htmlFor="member-tanggal-terdaftar" className="fld-label">
                  Tanggal Terdaftar {editTarget && <span style={{ fontWeight: 400, color: "var(--color-txt3)" }}>(kosongkan jika tidak ingin mengubah)</span>}
                </label>
                <input id="member-tanggal-terdaftar" type="date" className="input-field mono"
                  {...register("tanggalTerdaftar")} />
                <div className="label-sm">
                  {editTarget
                    ? "Menentukan sejak bulan apa pelanggan ini wajib ditagih. Ubah hanya jika data awal salah input."
                    : "Kosongkan untuk memakai tanggal hari ini. Isi manual jika pelanggan sudah lebih dulu berlangganan sebelum didata di aplikasi."}
                </div>
              </div>

              {/* Meter Awal (hanya saat tambah) */}
              {!editTarget && (
                <div className="fld">
                  <label htmlFor="member-meter-awal" className="fld-label">Meter Awal Pertama (m³) *</label>
                  <input id="member-meter-awal" className={`input-field mono${errors.meterAwalPertama ? " bad" : ""}`} inputMode="numeric"
                    placeholder="Angka meter saat pemasangan"
                    {...register("meterAwalPertama")} />
                  {errors.meterAwalPertama && (
                    <div className="field-err"><AlertCircle size={14} aria-hidden="true" />{errors.meterAwalPertama.message}</div>
                  )}
                  <div className="label-sm">
                    Digunakan sebagai meter awal bulan pertama entry.
                  </div>
                </div>
              )}

              {/* Status (hanya saat edit) */}
              {editTarget && (
                <div className="fld">
                  <span className="fld-label" id="member-status-label">Status</span>
                  <Segmented
                    options={STATUS_OPTIONS}
                    value={watchedStatus}
                    onChange={(s) => setValue("status", s)}
                    ariaLabel="Status pelanggan"
                  />
                  {watchedStatus === "aktif" && editTarget.status !== "aktif" && (
                    <>
                      <div className="hint-ok" style={{ alignItems: "flex-start" }}>
                        Tunggakan sebelum nonaktif tetap ditagih. Bulan di antara dua tanggal di bawah tidak ditagih.
                      </div>
                      <div className="fld" style={{ marginTop: 6 }}>
                        <label htmlFor="member-nonaktif-sejak" className="fld-label">Nonaktif sejak *</label>
                        <input id="member-nonaktif-sejak" type="date" className={`input-field mono${errors.tanggalNonaktif ? " bad" : ""}`}
                          {...register("tanggalNonaktif")} />
                        {errors.tanggalNonaktif && <div className="field-err"><AlertCircle size={14} aria-hidden="true" />{errors.tanggalNonaktif.message}</div>}
                      </div>
                      <div className="fld" style={{ marginTop: 6 }}>
                        <label htmlFor="member-aktif-kembali" className="fld-label">Aktif kembali sejak</label>
                        <input id="member-aktif-kembali" type="date" className="input-field mono" {...register("tanggalAktifKembali")} />
                        <div className="label-sm">Kosongkan untuk memakai tanggal hari ini.</div>
                      </div>
                    </>
                  )}
                  {watchedStatus !== "aktif" && (
                    <div className="fld" style={{ marginTop: 6 }}>
                      <label htmlFor="member-tanggal-nonaktif" className="fld-label">
                        Tanggal {STATUS_LABEL[watchedStatus]}
                      </label>
                      <input id="member-tanggal-nonaktif" type="date" className="input-field mono"
                        {...register("tanggalNonaktif")} />
                      <div className="label-sm">
                        {editTarget.status === watchedStatus
                          // Status TIDAK berubah — field ini pre-filled dari data
                          // tersimpan (lihat defaultValues). Mengosongkannya berarti
                          // "tidak ingin mengubah", bukan "pakai hari ini" — supaya
                          // penghapusan tidak sengaja tidak menimpa tanggal yang
                          // sudah benar dengan tanggal hari ini.
                          ? "Kosongkan jika tidak ingin mengubah tanggal yang sudah tersimpan. Isi untuk mengoreksi jika data awal salah input."
                          : "Kosongkan untuk memakai tanggal hari ini. Pelanggan tidak akan ditagih lagi mulai bulan setelah tanggal ini. Status ini tidak permanen — bisa diaktifkan kembali kapan saja."}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Riwayat masa nonaktif (saat edit) */}
              {editTarget && (
                <div className="fld">
                  <span className="fld-label">Riwayat masa nonaktif (tidak ditagih)</span>
                  {periode.map((p, i) => (
                    <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 8, alignItems: "center" }}>
                      <input type="date" className="input-field mono" aria-label={`Masa nonaktif ${i + 1} mulai`}
                        value={p.mulai} onChange={(e) => ubahPeriode(i, "mulai", e.target.value)} />
                      <input type="date" className="input-field mono" aria-label={`Masa nonaktif ${i + 1} selesai`}
                        value={p.selesai} onChange={(e) => ubahPeriode(i, "selesai", e.target.value)} />
                      <button type="button" className="btn-ghost" aria-label={`Hapus masa nonaktif ${i + 1}`}
                        onClick={() => setPeriode((d) => d.filter((_, j) => j !== i))}>
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                  <button type="button" className="btn-secondary btn-sm" onClick={() => setPeriode((d) => [...d, { mulai: "", selesai: "" }])}>
                    <Plus size={15} aria-hidden="true" /> Tambah masa nonaktif
                  </button>
                </div>
              )}

              {/* Root Error */}
              {errors.root && <Banner tone="danger">{errors.root.message}</Banner>}
            </div>
          </div>

          {/* Actions */}
          <div className="form-page-bar">
            <div>
              <button type="button" className="btn-secondary" style={{ flex: 1 }} onClick={onClose}>
                Batal
              </button>
              <button type="submit" className="btn-primary" style={{ flex: 2 }} disabled={isSubmitting}>
                {isSubmitting ? "Menyimpan…" : editTarget ? "Simpan Perubahan" : "Tambah Pelanggan"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </ModalPortal>
  );
}
