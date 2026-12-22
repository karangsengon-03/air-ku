interface ChipOption<K extends string> {
  key: K;
  label: string;
  count?: number;
}

interface FilterChipsProps<K extends string> {
  options: ChipOption<K>[];
  value: K;
  onChange: (key: K) => void;
  ariaLabel?: string;
}

// Baris chip filter (gaya prototipe). Hanya tampilan: state filter dan aturan
// penyaringan tetap milik halaman pemakai.
export default function FilterChips<K extends string>({ options, value, onChange, ariaLabel }: FilterChipsProps<K>) {
  return (
    <div className="chips" role="group" aria-label={ariaLabel}>
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          className={`chip${o.key === value ? " on" : ""}`}
          aria-pressed={o.key === value}
          onClick={() => onChange(o.key)}
        >
          {o.label}
          {o.count !== undefined && <span className="mono chip-count">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}
