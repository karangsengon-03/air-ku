import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { APP_NAME } from "@/lib/constants";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-plus-jakarta-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: APP_NAME,
  description: "Aplikasi iuran air bulanan desa",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, statusBarStyle: "default", title: APP_NAME },
};

export const viewport: Viewport = {
  themeColor: "#073571",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning className={plusJakartaSans.variable}>
      <head>
        {/* Pasang tema tersimpan sebelum layar digambar, agar login, offline, dan splash ikut tema gelap. */}
        <script dangerouslySetInnerHTML={{ __html: 'try{if(localStorage.getItem("airku-dark")==="1")document.documentElement.classList.add("dark")}catch(e){}' }} />
        {/* Semua ikon berasal dari satu gambar (public/icons). favicon.ico ditambahkan otomatis oleh Next dari src/app. */}
        <link rel="icon" href="/icons/icon-192.png" type="image/png" sizes="192x192" />
        <link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />
      </head>
      <body>{children}</body>
    </html>
  );
}
