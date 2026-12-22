"use client";
import { AlertCircle, CheckCircle2, Droplets } from "lucide-react";
import { formatRp, formatM3 } from "@/lib/helpers";
import { AppSettings } from "@/types";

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
  /** Meter akhir bulan lalu (null = belum ada riwayat). Hanya untuk petunjuk; tidak mengubah perhitungan. */
  lastMeter: number | null;
  kalkulasi: KalkulasiResult | null;
  settings: AppSettings;
  meterAkhirRef: React.RefObject<HTMLInputElement | null>;
  onMeterAwalChange: (v: number | "") => void;
  onMeterAkhirChange: (v: number | "") => void;
  onUseLastMeter: () => void;
}

export default function MeterForm({
  bulanLabel, meterAwal, meterAkhir, meterAwalAuto, lastMeter, kalkulasi, settings,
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
            inputMode="numeric"
            placeholder="0"
            value={meterAwal}
            onChange={(e) => onMeterAwalChange(e.target.value === "" ? "" : Number(e.target.value))}
          />
          {lastMeter !== null && (
            meterAwal === lastMeter ? (
              <span className="hint-ok">
                <CheckCircle2 size={14} aria-hidden="true" /> Sama dengan meter akhir bulan lalu ({lastMeter})
              </span>
            ) : (
              <span className="hint-warn">
                <span>Berbeda dari meter akhir bulan lalu ({lastMeter})</span>
                <button type="button" className="pill-btn" onClick={onUseLastMeter}>Pakai {lastMeter}</button>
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
