"use client";
import { PESAN_TERKUNCI } from "@/lib/constants";
import { hariIniLokal } from "@/lib/helpers";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { saveOperasional, Timestamp } from "@/lib/db";
import { catatLogAman } from "@/components/features/settings/logAktivitas";
import { formatRp } from "@/lib/helpers";
import { handleFirebaseError } from "@/lib/firebase-errors";
import { operasionalSchema, OperasionalFormValues } from "@/schemas";
import { toast } from "@/lib/toast";
import ModalPortal from "@/components/ui/ModalPortal";
import Banner from "@/components/ui/Banner";

interface OperasionalFormProps {
  onClose: () => void;
}

export default function OperasionalForm({ onClose }: OperasionalFormProps) {
  const { firebaseUser, userRole, settings } = useAppStore();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<OperasionalFormValues>({
    resolver: zodResolver(operasionalSchema),
    defaultValues: {
      label: "",
      nominal: "",
      tanggal: hariIniLokal(), // tanggal menurut jam perangkat, bukan UTC
    },
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const watchedNominal = watch("nominal");

  function handleNominalChange(raw: string) {
    const digits = raw.replace(/\D/g, "");
    setValue("nominal", digits ? parseInt(digits).toLocaleString("id-ID") : "");
  }

  const onSubmit = async (data: OperasionalFormValues) => {
    const nominal = parseInt(data.nominal.replace(/\D/g, ""));
    if (isNaN(nominal) || nominal <= 0) {
      setError("nominal", { message: "Nominal harus berupa angka lebih dari 0" });
      return;
    }

    if (settings?.globalLock) { setError("nominal", { message: PESAN_TERKUNCI }); return; }

    try {
      const [tahunDate, bulanDate] = data.tanggal.split("-").map(Number);
      const tanggal = Timestamp.fromDate(new Date(data.tanggal));
      await saveOperasional({
        label: data.label.trim(),
        nominal,
        tanggal,
        bulan: bulanDate,
        tahun: tahunDate,
        // SAFE: AppShell memastikan firebaseUser tidak null sebelum render komponen ini
        dicatatOleh: firebaseUser!.email!,
      });
      void catatLogAman(
        "tambah_operasional",
        `Catat pengeluaran: ${data.label.trim()} — ${formatRp(nominal)}`,
        // SAFE: AppShell memastikan firebaseUser & userRole tidak null sebelum render komponen ini
        { email: firebaseUser!.email!, role: userRole!.role }
      );
      toast.success("Pengeluaran dicatat.");
      onClose();
    } catch (e) {
      console.error(e);
      setError("root", { message: handleFirebaseError(e) });
    }
  };

  return (
    <ModalPortal>
      {/* Form layar penuh (gaya prototipe: halaman dengan tombol kembali) */}
      <div className="form-page" role="dialog" aria-modal="true" aria-labelledby="ops-form-title">
        <div className="form-page-top">
          <button type="button" className="form-page-back" onClick={onClose} aria-label="Tutup form">
            <ArrowLeft size={22} aria-hidden="true" />
          </button>
          <h2 id="ops-form-title" className="form-page-title">Catat Pengeluaran</h2>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="form-page-form">
          <div className="form-page-body">
            <div className="form-page-inner">
              {/* Label */}
              <div className="fld">
                <label htmlFor="ops-label" className="fld-label">Keterangan / Label *</label>
                <input
                  id="ops-label"
                  className={`input-field${errors.label ? " bad" : ""}`}
                  placeholder="Contoh: Gaji petugas, Perbaikan pipa, dll"
                  {...register("label")}
                />
                {errors.label && <div className="field-err"><AlertCircle size={14} aria-hidden="true" />{errors.label.message}</div>}
              </div>

              {/* Nominal */}
              <div className="fld">
                <label htmlFor="ops-nominal" className="fld-label">Nominal (Rp) *</label>
                <div style={{ position: "relative" }}>
                  <span style={{
                    position: "absolute", left: 16, top: "50%", transform: "translateY(-50%)",
                    fontWeight: 700, color: "var(--color-txt3)", fontSize: "var(--fs-sm)",
                  }}>Rp</span>
                  <input
                    id="ops-nominal"
                    className={`input-field mono${errors.nominal ? " bad" : ""}`}
                    inputMode="numeric"
                    placeholder="0"
                    style={{ paddingLeft: 46 }}
                    value={watchedNominal}
                    onChange={(e) => handleNominalChange(e.target.value)}
                  />
                </div>
                {errors.nominal && <div className="field-err"><AlertCircle size={14} aria-hidden="true" />{errors.nominal.message}</div>}
              </div>

              {/* Tanggal */}
              <div className="fld">
                <label htmlFor="ops-tanggal" className="fld-label">Tanggal *</label>
                <input
                  id="ops-tanggal"
                  className={`input-field${errors.tanggal ? " bad" : ""}`}
                  type="date"
                  {...register("tanggal")}
                />
                {errors.tanggal && <div className="field-err"><AlertCircle size={14} aria-hidden="true" />{errors.tanggal.message}</div>}
              </div>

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
                {isSubmitting ? "Menyimpan…" : "Simpan"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </ModalPortal>
  );
}
