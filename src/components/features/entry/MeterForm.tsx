"use client";
import { AlertCircle, CheckCircle2, Droplets } from "lucide-react";
import { formatRp, formatM3 } from "@/lib/helpers";
import { AppSettings } from "@/types";
import { labelBulanMeter, type InfoMeter } from "@/lib/tagihan";

interface KalkulasiResult {
  pemakaian: number;
  total: number;
  subtotalBlok1: number;
  subtotalBlok2: number;
  subtotalPemakaian: number;
  blokDetail: Array<{ batasAtas: number | null; subtotal: number }>;
}

interface MeterFormProps {
  bulanLabel: string;
  meterAwal: number | "";
  meterAkhir: number | "";
  meterAwalAuto: boolean;
  /** Pencatatan meter terakhir (null = belum pernah ditagih). Hanya untuk petunjuk; tidak mengubah perhitungan. */
  infoMeter: InfoMeter | null;
  kalkulasi: KalkulasiResult | null;
  settings: AppSettings;
  meterAkhirRef: React.RefObject<HTMLInputElement | null>;
  onMeterAwalChange: (v: number | "") => void;
  onMeterAkhirChange: (v: number | "") => void;
  onUseLastMeter: () => void;
}

export default function MeterForm({
  bulanLabel, meterAwal, meterAkhir, meterAwalAuto, infoMeter, kalkulasi, settings,
  meterAkhirRef, onMeterAwalChange, onMeterAkhirChange, onUseLastMeter,
}: MeterFormProps) {
  // Kondisi sama persis dengan versi sebelumnya
  const akhirKurang = typeof meterAkhir === "number" && typeof meterAwal === "number" && meterAkhir < meterAwal;

  return (
    <>
      <div className="card" style={{ padding: 16, display: "grid", gap: 14 }}>
        <div className="ttl">Meter Air — {bulanLabel}</div>

        {/* Meter Awal — tetap bisa diisi/diubah; tag "Otomatis" bila terisi dari bulan lalu */}
        <div className="fld">
          <label className="fld-label" htmlFor="meter-awal">
            Meter awal (m³)
            {meterAwalAuto && <span className="tag-ok">Otomatis</span>}
          </label>
          <input
            id="meter-awal"
            className="input-field input-num mono"
            type="number"
            min={0}
            inputMode="numeric"
            placeholder="0"
            value={meterAwal}
            onChange={(e) => onMeterAwalChange(e.target.value === "" ? "" : Number(e.target.value))}
          />
          {typeof meterAwal === "number" && meterAwal < 0 && (
            <span className="field-err"><AlertCircle size={14} /> Meter tidak boleh negatif</span>
          )}
          {infoMeter && infoMeter.bulanIuranRata > 0 ? (
            <span className="hint-warn">
              <span>
                {infoMeter.meter === null
                  ? "Bulan sebelumnya iuran rata, belum ada angka meter."
                  : `Meter terakhir ${infoMeter.meter} (${labelBulanMeter(infoMeter)}), sesudahnya ${infoMeter.bulanIuranRata} bulan iuran rata.`}{" "}
                Isi sesuai meteran agar air yang sudah dibayar tidak tertagih lagi.
              </span>
              {infoMeter.meter !== null && meterAwal !== infoMeter.meter && (
                <button type="button" className="pill-btn" onClick={onUseLastMeter}>Pakai {infoMeter.meter}</button>
              )}
            </span>
          ) : infoMeter && infoMeter.meter !== null && (
            meterAwal !== infoMeter.meter ? (
              <span className="hint-warn">
                <span>Berbeda dari meter terakhir {infoMeter.meter} ({labelBulanMeter(infoMeter)})</span>
                <button type="button" className="pill-btn" onClick={onUseLastMeter}>Pakai {infoMeter.meter}</button>
              </span>
            ) : infoMeter.bulanKosong > 0 ? (
              <span className="hint-warn">
                <span>
                  Meter terakhir dari {labelBulanMeter(infoMeter)}. {infoMeter.bulanKosong} bulan sesudahnya belum dientry,
                  jadi pemakaian ini mencakup bulan-bulan itu.
                </span>
              </span>
            ) : (
              <span className="hint-ok">
                <CheckCircle2 size={14} aria-hidden="true" /> Sama dengan meter akhir bulan lalu ({infoMeter.meter})
              </span>
            )
          )}
        </div>

        {/* Meter Sekarang */}
        <div className="fld">
          <label className="fld-label" htmlFor="meter-akhir">Meter sekarang (m³)</label>
          <input
            id="meter-akhir"
            ref={meterAkhirRef}
            className={`input-field input-num mono${akhirKurang ? " bad" : ""}`}
            type="number"
            min={0}
            inputMode="numeric"
            placeholder="Angka di meteran"
            value={meterAkhir}
            onChange={(e) => onMeterAkhirChange(e.target.value === "" ? "" : Number(e.target.value))}
          />
          {akhirKurang && (
            <span className="field-err">
              <AlertCircle size={14} /> Tidak boleh kurang dari meter awal
            </span>
          )}
        </div>
      </div>

      {/* Preview Tagihan */}
      {kalkulasi ? (
        <div className="card" style={{ padding: "16px 18px" }}>
          <b className="pv-title">Preview Tagihan</b>
          <div className="kv"><span>Pemakaian</span><b className="mono">{formatM3(kalkulasi.pemakaian)}</b></div>
          <div className="kv"><span>Abonemen</span><b className="mono">{formatRp(settings.abonemen)}</b></div>
          {kalkulasi.blokDetail.map((blok, idx) => blok.subtotal > 0 && (
            <div key={idx} className="kv">
              <span>
                Blok {idx + 1}
                {blok.batasAtas !== null
                  ? ` (≤${blok.batasAtas}m³)`
                  : ` (>${(kalkulasi.blokDetail[idx - 1]?.batasAtas ?? 0)}m³)`}
              </span>
              <b className="mono">{formatRp(blok.subtotal)}</b>
            </div>
          ))}
          <div className="kv tot"><span>Total</span><b className="mono">{formatRp(kalkulasi.total)}</b></div>
        </div>
      ) : (
        <div className="card pv-empty">
          <Droplets size={24} aria-hidden="true" />
          <b>Preview Tagihan</b>
          <small>Isi meter awal dan meter sekarang untuk melihat rincian.</small>
        </div>
      )}
    </>
  );
}
