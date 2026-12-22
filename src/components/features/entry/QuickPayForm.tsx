"use client";
import { formatRp } from "@/lib/helpers";
import { QUICKPAY_PRESETS } from "@/lib/constants";

interface QuickPayFormProps {
  bulanLabel: string;
  qpPreset: number | null;
  qpManual: string;
  qpNominal: number;
  qpValid: boolean;
  qpIsZero: boolean;
  qpManualRef: React.RefObject<HTMLInputElement | null>;
  onPresetChange: (v: number | null) => void;
  onManualChange: (v: string) => void;
}

export default function QuickPayForm({
  bulanLabel, qpPreset, qpManual, qpNominal, qpValid, qpIsZero,
  qpManualRef, onPresetChange, onManualChange,
}: QuickPayFormProps) {
  return (
    <div className="card" style={{ padding: 16, display: "grid", gap: 14 }}>
      <div>
        <div className="ttl">Iuran Rata — {bulanLabel}</div>
        <p className="label-sm" style={{ margin: "4px 0 0", lineHeight: 1.5 }}>
          Ketik <strong>0</strong> untuk pelanggan baru yang belum bayar di bulan ini
        </p>
      </div>

      <div>
        <span className="fld-label">Pilih nominal (ribu Rp)</span>
        <div className="pz" style={{ marginTop: 8 }}>
          {/* Preset 0 */}
          <button
            type="button"
            className={qpPreset === 0 ? "on zero" : undefined}
            aria-pressed={qpPreset === 0}
            onClick={() => onPresetChange(0 === qpPreset ? null : 0)}
          >
            0
          </button>
          {QUICKPAY_PRESETS.map((v) => (
            <button
              key={v}
              type="button"
              className={qpPreset === v ? "on" : undefined}
              aria-pressed={qpPreset === v}
              onClick={() => onPresetChange(v === qpPreset ? null : v)}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      <label className="fld">
        <span>Atau ketik manual (×1.000)</span>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input
            ref={qpManualRef}
            className="input-field input-num mono"
            inputMode="numeric"
            placeholder="25 = Rp 25.000 | 0 = pelanggan baru"
            value={qpManual}
            onChange={(e) => onManualChange(e.target.value.replace(/\D/g, ""))}
            style={{ flex: 1, minWidth: 0 }}
          />
          <span className="label-sm" style={{ margin: 0, whiteSpace: "nowrap" }}>× 1.000</span>
        </div>
      </label>

      {qpValid && (
        <div className="kv tot" style={{ margin: 0 }}>
          <span>Total Pembayaran</span>
          <b className="mono" style={qpIsZero ? { color: "var(--color-lunas)" } : undefined}>
            {qpIsZero ? "Rp 0 (Baru)" : formatRp(qpNominal)}
          </b>
        </div>
      )}
    </div>
  );
}
