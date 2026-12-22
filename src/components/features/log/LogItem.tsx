"use client";
import { FileText } from "lucide-react";
import type { LucideProps } from "lucide-react";
import {
  UserPlus, UserMinus, Pencil, ClipboardList, CheckCircle2,
  Trash2, Banknote, Settings, Lock, Unlock,
  ClipboardCheck, Trash, RotateCcw,
} from "lucide-react";
import { Timestamp } from "firebase/firestore";
import { ActivityLog, FirestoreTs, Role } from "@/types";
import RolePill from "@/components/features/settings/RolePill";

// ── Icon map
const ICON_MAP: Record<string, React.FC<LucideProps>> = {
  UserPlus, UserMinus, Pencil, ClipboardList, CheckCircle2,
  Trash2, Banknote, Settings, Lock, Unlock, FileText,
  ClipboardCheck, Trash, RotateCcw,
};

function ActionIcon({ name }: { name: string }) {
  const Icon = ICON_MAP[name] ?? FileText;
  return <Icon size={16} aria-hidden="true" />;
}

// Warna aksi (ACTION_META.color) → tone chip ikon (kelas .set-chip.t-*). Hanya tampilan.
const TONE_BY_COLOR: Record<string, string> = {
  "var(--color-lunas)": " t-green",
  "var(--color-tunggakan)": " t-amber",
  "var(--color-belum)": " t-red",
  "var(--color-txt3)": " t-slate",
};

// ── Action metadata
// PENTING: setiap action string yang dikirim ke saveActivityLog() di manapun
// dalam kode HARUS punya entri di sini. Jika tidak, getActionMeta() akan
// fallback menampilkan nama action mentah (mis. "entry_tagihan") ke pengguna,
// yang terlihat tidak rapi dibanding label lain seperti "Edit Pelanggan".
// `usang`: aksi yang tidak lagi dihasilkan kode (entri log lama tetap tampil rapi, tetapi tidak ditawarkan di filter "Jenis Aksi").
export const ACTION_META: Record<string, { label: string; icon: string; color: string; usang?: boolean }> = {
  tambah_member: { label: "Tambah Pelanggan", icon: "UserPlus", color: "var(--color-lunas)" },
  edit_member: { label: "Edit Pelanggan", icon: "Pencil", color: "var(--color-primary)" },
  hapus_member: { label: "Hapus Pelanggan", icon: "UserMinus", color: "var(--color-belum)" },
  entry_meter: { label: "Entry Meter", icon: "ClipboardList", color: "var(--color-primary)" },
  lunas: { label: "Tandai Lunas", icon: "CheckCircle2", color: "var(--color-lunas)" },
  batal_lunas: { label: "Batal Lunas", icon: "RotateCcw", color: "var(--color-tunggakan)" },
  hapus_tagihan: { label: "Hapus Tagihan", icon: "Trash2", color: "var(--color-belum)" },
  tambah_operasional: { label: "Catat Pengeluaran", icon: "Banknote", color: "var(--color-tunggakan)" },
  hapus_operasional: { label: "Hapus Pengeluaran", icon: "Trash2", color: "var(--color-belum)" },
  update_harga: { label: "Update Tarif", icon: "Settings", color: "var(--color-primary)" },
  update_settings: { label: "Update Pengaturan", icon: "Settings", color: "var(--color-primary)" },
  global_lock: { label: "Global Lock", icon: "Lock", color: "var(--color-belum)" },
  global_unlock: { label: "Global Unlock", icon: "Unlock", color: "var(--color-lunas)" },
  entry_bayar: { label: "Entry Bayar", icon: "ClipboardCheck", color: "var(--color-lunas)" },
  hapus_entry: { label: "Hapus Entry", icon: "Trash2", color: "var(--color-belum)" },
  // ── Ditambahkan: action string ini sudah dipanggil di kode (EntryView,
  // TagihanView, TunggakanView, SettingsSections) tapi sebelumnya belum
  // terdaftar di sini, sehingga tampil mentah apa adanya di Log Aktivitas.
  entry_tagihan: { label: "Entry Tagihan (Ditagih)", icon: "ClipboardList", color: "var(--color-tunggakan)" },
  tandai_lunas: { label: "Tandai Lunas", icon: "CheckCircle2", color: "var(--color-lunas)" },
  LUNAS_TUNGGAKAN: { label: "Lunas Tunggakan", icon: "CheckCircle2", color: "var(--color-lunas)" },
  ubah_tarif: { label: "Ubah Tarif", icon: "Settings", color: "var(--color-primary)" },
  ubah_alokasi_nomor: { label: "Ubah Alokasi Nomor", icon: "Settings", color: "var(--color-primary)" },
  // ── v1.8.0 (poin 8): aksi Pengaturan/Backup yang kini dicatat ke Log Aktivitas.
  // v1.8.1 (P4): pengaturan "Mode tunggakan" dihapus. Entri LAMA (retensi 30 hari) tetap tampil benar; tak ada entri baru.
  ubah_mode_tunggakan: { label: "Ubah Mode Tunggakan", icon: "Settings", color: "var(--color-primary)", usang: true },
  ubah_dusun_rt: { label: "Ubah Dusun dan RT", icon: "Settings", color: "var(--color-primary)" },
  ubah_info_organisasi: { label: "Ubah Info Organisasi", icon: "Settings", color: "var(--color-primary)" },
  export_backup: { label: "Export Backup", icon: "FileText", color: "var(--color-primary)" },
  import_backup: { label: "Import Backup", icon: "RotateCcw", color: "var(--color-tunggakan)" },
  logout: { label: "Logout", icon: "Unlock", color: "var(--color-txt3)" },
  // ── Legacy (data log dari sebelum v1.3.0/Jun 2026, sebelum skema Status
  // 3 Tier — lihat README changelog). Kode saat ini TIDAK LAGI menghasilkan
  // action dengan nama ini, tapi entri log lama di Firestore masih memakainya,
  // jadi tetap perlu dipetakan supaya tampil rapi, bukan mentah. Kalau ada
  // nama action legacy lain yang masih tampil mentah di log lama, beri tahu
  // supaya bisa ditambahkan juga di sini.
  entry_iuran: { label: "Entry Bayar", icon: "ClipboardCheck", color: "var(--color-lunas)" },
  UPDATE_TAGIHAN_STATUS: { label: "Update Status Tagihan", icon: "CheckCircle2", color: "var(--color-lunas)" },
};

/** Aksi usang tidak ditawarkan lagi di dropdown "Jenis Aksi" (entri lamanya tetap tampil di daftar). */
export function isActionUsang(action: string): boolean {
  return !!ACTION_META[action]?.usang;
}

export function getActionMeta(action: string) {
  return ACTION_META[action] || { label: action, icon: "FileText", color: "var(--color-txt3)" };
}

export function formatTimestamp(ts: FirestoreTs): string {
  if (!ts) return "-";
  try {
    let date: Date;
    if (ts instanceof Date) {
      date = ts;
    } else if (ts instanceof Timestamp) {
      date = ts.toDate();
    } else if (typeof ts === "object" && ts !== null && "seconds" in ts) {
      date = new Timestamp((ts as { seconds: number }).seconds, 0).toDate();
    } else {
      return "-";
    }
    return date.toLocaleString("id-ID", {
      day: "2-digit", month: "short", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    });
  } catch {
    return "-";
  }
}

// ── Tanggal LOKAL (zona waktu perangkat = WIB bagi pengguna) dalam bentuk YYYY-MM-DD.
// v1.8.0 (poin 10): satu definisi dipakai filter tanggal (LogView) DAN pengelompokan per hari, supaya
// entri 00.00–06.59 WIB tidak jatuh ke hari UTC sebelumnya (sebelumnya memakai toISOString()).
export function formatTanggalLokal(d: Date): string {
  const dua = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`;
}

export function getDateString(ts: FirestoreTs): string {
  if (!ts) return "";
  try {
    let date: Date;
    if (ts instanceof Date) {
      date = ts;
    } else if (ts instanceof Timestamp) {
      date = ts.toDate();
    } else if (typeof ts === "object" && ts !== null && "seconds" in ts) {
      date = new Timestamp((ts as { seconds: number }).seconds, 0).toDate();
    } else {
      return "";
    }
    if (Number.isNaN(date.getTime())) return "";
    return formatTanggalLokal(date);
  } catch {
    return "";
  }
}

// ── Pengelompokan per hari (tampilan saja; tidak mengubah data/filter)
// Tanggal grup memakai zona waktu perangkat — sama dengan jam yang tampil di baris.
export function getLogDate(ts: FirestoreTs): Date | null {
  if (!ts) return null;
  try {
    if (ts instanceof Date) return ts;
    if (ts instanceof Timestamp) return ts.toDate();
    if (typeof ts === "object" && ts !== null && "seconds" in ts) {
      return new Timestamp((ts as { seconds: number }).seconds, 0).toDate();
    }
    return null;
  } catch {
    return null;
  }
}

export interface LogGroup {
  key: string;
  label: string;
  items: { log: ActivityLog; index: number }[];
}

const dayKey = formatTanggalLokal;

export function groupLogsByDay(logs: ActivityLog[], now: Date = new Date()): LogGroup[] {
  const todayKey = dayKey(now);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yesterdayKey = dayKey(yesterday);
  const groups = new Map<string, LogGroup>();
  logs.forEach((log, index) => {
    const d = getLogDate(log.ts);
    const key = d ? dayKey(d) : "tanpa-tanggal";
    let g = groups.get(key);
    if (!g) {
      const label = !d
        ? "Tanpa tanggal"
        : key === todayKey
          ? "Hari ini"
          : key === yesterdayKey
            ? "Kemarin"
            : d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
      g = { key, label, items: [] };
      groups.set(key, g);
    }
    g.items.push({ log, index });
  });
  return Array.from(groups.values());
}

// ── LogItem component
// `index` dipertahankan di props demi kompatibilitas pemanggil (tidak dipakai di tampilan).
interface LogItemProps {
  log: ActivityLog;
  index: number;
  currentUserEmail?: string;
}

export default function LogItem({ log, currentUserEmail }: LogItemProps) {
  const meta = getActionMeta(log.action);
  const isMe = log.user === currentUserEmail;
  const d = getLogDate(log.ts);
  const jam = d ? d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "-";

  return (
    <div className="log-row">
      <span
        className={`set-chip${TONE_BY_COLOR[meta.color] ?? ""}`}
        style={{ width: 34, height: 34, borderRadius: 12 }}
      >
        <ActionIcon name={meta.icon} />
      </span>
      <div className="flex-min">
        <div className="log-head">
          <b>{meta.label}</b>
          <span className="log-time" title={formatTimestamp(log.ts)}>{jam}</span>
        </div>
        <div className="log-det">{log.detail}</div>
        <div className="log-meta">
          <b className={isMe ? "me" : undefined}>
            {log.user?.split("@")[0]}{isMe ? " (kamu)" : ""}
          </b>
          <RolePill role={log.role as Role} />
        </div>
      </div>
    </div>
  );
}
