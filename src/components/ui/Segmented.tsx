import type { ReactNode } from "react";

export interface SegOption<K extends string> {
  key: K;
  label: string;
  icon?: ReactNode;
  /** Warna ikon saat aktif: lunas = hijau, tagihan = kuning. */
  tone?: "lunas" | "tagihan";
}

interface SegmentedProps<K extends string> {
  options: SegOption<K>[];
  value: K;
  onChange: (key: K) => void;
  ariaLabel?: string;
}

// Kontrol segmen 2–3 pilihan (gaya prototipe). Hanya tampilan: nilai & aturannya milik halaman pemakai.
export default function Segmented<K extends string>({ options, value, onChange, ariaLabel }: SegmentedProps<K>) {
  return (
    <div className="seg" role="group" aria-label={ariaLabel}>
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          className={o.key === value ? "on" : undefined}
          data-tone={o.tone}
          aria-pressed={o.key === value}
          onClick={() => onChange(o.key)}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}
