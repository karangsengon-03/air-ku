import { Search, X } from "lucide-react";

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

// Kolom pencarian pill (gaya prototipe) dengan tombol hapus. Input tetap
// terkontrol oleh halaman pemakai; komponen ini tidak menyaring apa pun.
export default function SearchField({ value, onChange, placeholder }: SearchFieldProps) {
  return (
    <label className="search-field">
      <Search size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
      {value && (
        <button type="button" className="search-clear" onClick={() => onChange("")} aria-label="Hapus pencarian">
          <X size={16} />
        </button>
      )}
    </label>
  );
}
