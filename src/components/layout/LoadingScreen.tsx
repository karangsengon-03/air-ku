"use client";
import Image from "next/image";
import { APP_NAME } from "@/lib/constants";

export default function LoadingScreen() {
  return (
    <div className="splash">
      <div className="splash-logo">
        <Image src="/icons/icon-192.png" alt={APP_NAME} width={96} height={96} priority />
      </div>
      <b>{APP_NAME}</b>
      <small>Memuat…</small>
    </div>
  );
}
