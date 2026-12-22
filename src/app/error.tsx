"use client";
import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[AirKu Error]", error);
  }, [error]);

  return (
    <div className="stat-page" role="alert">
      <div className="stat-ill t-red">
        <AlertTriangle size={52} aria-hidden="true" />
      </div>
      <h1>Terjadi Kesalahan</h1>
      <p>{error.message || "Aplikasi mengalami error yang tidak terduga."}</p>
      <button className="btn-primary" onClick={reset}>
        <RefreshCw size={16} aria-hidden="true" />
        Coba Lagi
      </button>
    </div>
  );
}
