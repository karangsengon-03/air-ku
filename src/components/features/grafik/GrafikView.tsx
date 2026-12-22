"use client";

// ─── Chart Colors ─────────────────────────────────────────────────────────────
// Recharts butuh hex literal (tidak bisa pakai CSS var).
// Didefinisikan sebagai konstanta agar mudah diubah jika tema berubah.
const CHART_BLUE = "#2F7BEA";       // biru seri utama (selaras prototipe)
const CHART_BLUE_LIGHT = "#1A7FE0"; // sama dengan --color-accent
const CHART_BROWN = "#F59E0B";      // sama dengan --color-tunggakan (amber)

import { useState } from "react";
import {
  TrendingUp, BarChart2, Droplets, ChevronLeft, ChevronRight, Trophy,
} from "lucide-react";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { useQuery } from "@tanstack/react-query";
import { useAppStore } from "@/store/useAppStore";
import { getTagihanByTahun, getOperasionalByTahun } from "@/lib/db";
import { MONTHS } from "@/lib/constants";
import { formatRp } from "@/lib/helpers";
import EmptyState from "@/components/ui/EmptyState";
import { TooltipRp, TooltipM3, SectionHeader, TopPelangganList, BarisAngka, formatAngkaSingkat } from "./GrafikCharts";

// ─── Types ────────────────────────────────────────────────────────────────────
interface BulanData {
  bulan: string;
  m3: number;
  pendapatan: number;
  operasional: number;
  bersih: number;
  jumlahLunas: number;
  jumlahTotal: number;
}
interface DusunData { dusun: string; m3: number; pelanggan: number; }
interface TopPelanggan { nama: string; nomorSambungan: string; pemakaian: number; }
interface GrafikResult { bulanData: BulanData[]; dusunData: DusunData[]; topPelanggan: TopPelanggan[]; }

// ─── Fetch + kalkulasi (di luar komponen agar bisa di-cache TanStack Query) ──
async function fetchGrafikData(tahun: number, activeBulan: number): Promise<GrafikResult> {
  const [tagihanRes, opsRes] = await Promise.allSettled([
    getTagihanByTahun(tahun),
    getOperasionalByTahun(tahun),
  ]);
  const tagihanData = tagihanRes.status === "fulfilled" ? tagihanRes.value : [];
  const opsData = opsRes.status === "fulfilled" ? opsRes.value : [];

  const bulanMap = new Map<number, BulanData>();
  for (let i = 1; i <= 12; i++) {
    bulanMap.set(i, { bulan: MONTHS[i - 1].slice(0, 3), m3: 0, pendapatan: 0, operasional: 0, bersih: 0, jumlahLunas: 0, jumlahTotal: 0 });
  }
  for (const t of tagihanData) {
    const d = bulanMap.get(t.bulan)!;
    d.m3 += t.pemakaian; d.jumlahTotal++;
    if (t.status === "lunas") { d.pendapatan += t.total; d.jumlahLunas++; }
  }
  for (const o of opsData) {
    const d = bulanMap.get(o.bulan);
    if (d) d.operasional += o.nominal;
  }
  for (const d of bulanMap.values()) d.bersih = d.pendapatan - d.operasional;

  const cutoff = tahun === new Date().getFullYear() ? new Date().getMonth() + 1 : 12;
  const bulanData = Array.from(bulanMap.values()).slice(0, cutoff);

  const tagihanBulanIni = tagihanData.filter((t) => t.bulan === activeBulan && t.tahun === tahun);
  const dusunMap = new Map<string, DusunData>();
  for (const t of tagihanBulanIni) {
    const key = t.memberDusun || "Tanpa Dusun";
    if (!dusunMap.has(key)) dusunMap.set(key, { dusun: key, m3: 0, pelanggan: 0 });
    const d = dusunMap.get(key)!;
    d.m3 += t.pemakaian; d.pelanggan++;
  }
  const dusunData = Array.from(dusunMap.values()).sort((a, b) => b.m3 - a.m3);

  const topPelanggan = tagihanBulanIni
    .map((t) => ({ nama: t.memberNama, nomorSambungan: t.memberNomorSambungan, pemakaian: t.pemakaian }))
    .sort((a, b) => b.pemakaian - a.pemakaian)
    .slice(0, 5);

  return { bulanData, dusunData, topPelanggan };
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function GrafikView() {
  const { activeTahun, activeBulan, firebaseUser } = useAppStore();
  const [selectedTahun, setSelectedTahun] = useState(activeTahun);
  const [semuaM3, setSemuaM3] = useState(false); // v1.8.2: tampilkan angka di semua titik (Tren Pemakaian)
  const [semuaRp, setSemuaRp] = useState(false); // v1.8.2: tampilkan angka di semua batang (Tren Pendapatan)

  const { data, isLoading, isError, refetch } = useQuery<GrafikResult>({
    queryKey: ["grafik", selectedTahun, activeBulan],
    queryFn: () => fetchGrafikData(selectedTahun, activeBulan),
    enabled: !!firebaseUser,
    // Data grafik boleh stale 2 menit — tidak perlu refetch tiap buka halaman
    staleTime: 2 * 60 * 1000,
  });

  if (isLoading) {
    return (
      <div className="flex flex-col items-center gap-3 py-16">
        <div className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "var(--color-primary)" }} />
        <p style={{ color: "var(--color-txt3)", fontSize: "var(--fs-sm)" }}>Memuat data grafik…</p>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex flex-col items-center gap-3 py-16">
        <BarChart2 size={36} style={{ color: "var(--color-txt2)" }} />
        <p style={{ color: "var(--color-belum)", fontSize: "var(--fs-sm)" }}>Gagal memuat data grafik.</p>
        <button type="button" className="btn-secondary btn-sm" style={{ width: "auto" }} onClick={() => refetch()}>Coba Lagi</button>
      </div>
    );
  }

  const { bulanData, dusunData, topPelanggan } = data;
  const noData = bulanData.every((d) => d.m3 === 0 && d.pendapatan === 0);
  // Total setahun (tampilan saja — dijumlahkan dari data bulanan yang sama)
  const totalTerkumpul = bulanData.reduce((a, d) => a + d.pendapatan, 0);
  const totalBersih = bulanData.reduce((a, d) => a + d.bersih, 0);

  return (
    <div className="col-12 animate-fade-in-up">

      {/* Navigasi Tahun */}
      <div className="per-bar">
        <button type="button" onClick={() => setSelectedTahun((y) => y - 1)} aria-label="Tahun sebelumnya" className="per-nav">
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <div className="per-label">
          <TrendingUp size={16} aria-hidden="true" /> Tren {selectedTahun}
        </div>
        <button type="button" onClick={() => setSelectedTahun((y) => y + 1)} aria-label="Tahun berikutnya" className="per-nav">
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>

      {noData ? (
        <EmptyState icon={<BarChart2 size={34} />} title={`Belum ada data untuk tahun ${selectedTahun}.`} />
      ) : (
        <>
          {/* Ringkasan setahun */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div className="card card-pad">
              <div className="label-sm">Terkumpul {selectedTahun}</div>
              <b className="mono" style={{ display: "block", fontSize: "var(--fs-md)", marginTop: 4, color: "var(--color-primary-text)" }}>{formatRp(totalTerkumpul)}</b>
            </div>
            <div className="card card-pad">
              <div className="label-sm">Bersih {selectedTahun}</div>
              <b className="mono" style={{ display: "block", fontSize: "var(--fs-md)", marginTop: 4, color: totalBersih >= 0 ? "var(--color-ok-text)" : "var(--color-belum)" }}>{formatRp(totalBersih)}</b>
            </div>
          </div>

          {/* Chart 1: Tren pemakaian m³ */}
          <div className="card card-pad">
            <SectionHeader icon={<Droplets size={16} />} title={`Tren Pemakaian Air ${selectedTahun}`} />
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={bulanData} margin={{ top: semuaM3 ? 18 : 4, right: semuaM3 ? 18 : 8, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="bulan" tick={{ fontSize: 13, fill: "var(--color-txt2)" }} />
                <YAxis tick={{ fontSize: 13, fill: "var(--color-txt2)" }} tickFormatter={(v) => `${v}m³`} width={42} />
                <Tooltip content={<TooltipM3 />} />
                <Line
                  type="monotone" dataKey="m3" name="Pemakaian" stroke={CHART_BLUE} strokeWidth={2.5}
                  dot={{ r: 3, fill: CHART_BLUE }} activeDot={{ r: 5 }}
                  label={semuaM3 ? { position: "top", fontSize: 11, fontWeight: 700, fill: CHART_BLUE } : false}
                  isAnimationActive={!semuaM3}
                />
              </LineChart>
            </ResponsiveContainer>
            <BarisAngka aktif={semuaM3} onToggle={() => setSemuaM3((v) => !v)} />
          </div>

          {/* Chart 2: Tren Pendapatan */}
          <div className="card card-pad">
            <SectionHeader icon={<BarChart2 size={16} />} title={`Tren Pendapatan ${selectedTahun}`} />
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={bulanData} margin={{ top: semuaRp ? 18 : 4, right: semuaRp ? 14 : 8, bottom: 0, left: 0 }} barSize={14}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="bulan" tick={{ fontSize: 13, fill: "var(--color-txt2)" }} />
                <YAxis
                  tick={{ fontSize: 13, fill: "var(--color-txt2)" }}
                  tickFormatter={(v) => v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}jt` : v >= 1000 ? `${(v / 1000).toFixed(0)}rb` : String(v)}
                  width={46}
                />
                <Tooltip content={<TooltipRp />} />
                <Legend wrapperStyle={{ fontSize: 14, paddingTop: 8 }} iconType="circle" iconSize={10}
                  formatter={(v) => <span style={{ color: "var(--color-txt2)" }}>{v}</span>} />
                <Bar
                  dataKey="pendapatan" name="Terkumpul" fill={CHART_BLUE} radius={[3, 3, 0, 0]}
                  label={semuaRp ? { position: "top", fontSize: 11, fontWeight: 700, fill: CHART_BLUE, formatter: (v: unknown) => formatAngkaSingkat(Number(v)) } : false}
                  isAnimationActive={!semuaRp}
                />
                {bulanData.some((d) => d.operasional > 0) && (
                  <Bar dataKey="operasional" name="Operasional" fill={CHART_BROWN} radius={[3, 3, 0, 0]} />
                )}
              </BarChart>
            </ResponsiveContainer>
            <BarisAngka aktif={semuaRp} onToggle={() => setSemuaRp((v) => !v)} />
          </div>

          {/* Chart 3: Per Dusun */}
          {dusunData.length > 1 && (
            <div className="card card-pad">
              <SectionHeader icon={<BarChart2 size={16} />} title={`Pemakaian per Dusun — ${MONTHS[activeBulan - 1]} ${selectedTahun}`} />
              <ResponsiveContainer width="100%" height={Math.max(160, dusunData.length * 44)}>
                <BarChart data={dusunData} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 8 }} barSize={18}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 13, fill: "var(--color-txt2)" }} tickFormatter={(v) => `${v}m³`} />
                  <YAxis dataKey="dusun" type="category" tick={{ fontSize: 13, fill: "var(--color-txt2)" }} width={80} />
                  <Tooltip content={<TooltipM3 />} />
                  <Bar dataKey="m3" name="Pemakaian" fill={CHART_BLUE_LIGHT} radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* List: Top 5 pemakaian */}
          {topPelanggan.length > 0 && (
            <div className="card card-pad">
              <SectionHeader icon={<Trophy size={16} />} title={`Top Pemakaian — ${MONTHS[activeBulan - 1]} ${selectedTahun}`} />
              <TopPelangganList data={topPelanggan} />
            </div>
          )}

          <button type="button" onClick={() => refetch()} className="btn-ghost">
            Perbarui Data
          </button>
        </>
      )}
    </div>
  );
}
