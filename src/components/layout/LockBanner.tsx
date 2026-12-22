"use client";
import { Lock } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";

export default function LockBanner() {
  const { settings } = useAppStore();
  if (!settings.globalLock) return null;
  return (
    <div className="lock-bar" role="status">
      <Lock size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
      <span>Aplikasi sedang dikunci. Tidak ada perubahan data yang diizinkan.</span>
    </div>
  );
}
