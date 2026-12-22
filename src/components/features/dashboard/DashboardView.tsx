"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, CalendarX, AlertTriangle, TrendingUp, ArrowRight, WifiOff, Gauge } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { getTotalOperasional } from "@/lib/db";
import { formatRp, formatM3, isMemberTerdaftarSaatPeriode, isMenunggak, getBulanTahunAktif, getFasePeriodeTagihan, getStatusTampil, type FasePeriode } from "@/lib/helpers";
import { MONTHS } from "@/lib/constants";
import type { Member } from "@/types";
import Avatar from "@/components/ui/Avatar";
import TierPill from "@/components/ui/TierPill";

// Subjudul ubin "Belum dientry" menurut fase periode tagihan bulan yang dilihat (SPEC v1.8.0 §5).
// Judul ubin dan ANGKA-nya tidak berubah (anggota aktif tanpa dokumen pada bulan itu).
const SUB_BELUM_DIENTRY: Record<FasePeriode, string> = {
  "belum-periode": "Belum masuk periode tagihan",
  periode: "Perlu dientry",
  "lewat-batas": "Menunggak · perlu dientry",
};

function OrbGauge({ pct }: { pct: number }) {
  // Lingkaran progres bergaya "orb" di kartu hero — padanan visual dari
  // DonutChart lama, dipakai di atas kartu biru bukan di kartu putih.
  const c = 2 * Math.PI * 44;
  return (
    <div style={{ position: "relative", width: 92, height: 92, flexShrink: 0, filter: "drop-shadow(0 10px 18px rgba(4,30,70,.35))" }}>
      <svg viewBox="0 0 100 100" style={{ width: "100%", height: "100%", transform: "rotate(-90deg)" }} aria-hidden="true">
        <circle cx="50" cy="50" r="44" fill="rgba(255,255,255,.08)" stroke="rgba(255,255,255,.28)" strokeWidth="3" />
        <circle cx="50" cy="50" r="44" fill="none" stroke="#fff" strokeWidth="3"
          strokeDasharray={`${(pct / 100) * c} ${c}`} strokeLinecap="round"
          style={{ transition: "stroke-dasharray 0.6s ease" }} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#fff" }}>
        <span className="mono" style={{ fontSize: 21, fontWeight: 700, lineHeight: 1.1 }}>{pct}%</span>
        <span style={{ fontSize: 10 }}>lunas</span>
      </div>
    </div>
  );
}

export default function DashboardView() {
  const router = useRouter();
  const { activeBulan, activeTahun, userRole, isOnline, members, tagihan } = useAppStore();
  const [totalOps, setTotalOps] = useState(0);

  useEffect(() => {
    getTotalOperasional(activeBulan, activeTahun).then(setTotalOps).catch(() => {});
  }, [activeBulan, activeTahun]);

  const lunas = tagihan.filter((t) => t.status === "lunas");
  const ditagih = tagihan.filter((t) => t.status === "belum"); // sudah di-entry, belum bayar
  const membersAktif = members.filter((m) => m.status === "aktif");
  // Pelanggan yang sudah terdaftar pada bulan/tahun yang sedang dibuka —
  // dipakai untuk statistik "Pelanggan Aktif" dan hint entry, supaya bulan
  // lampau (mis. April dengan 12 pelanggan) tidak menampilkan angka total
  // sistem saat ini (mis. 33) yang belum tentu relevan untuk bulan itu.
  const membersAktifBulanIni = membersAktif.filter((m) =>
    isMemberTerdaftarSaatPeriode(m, activeBulan, activeTahun)
  );
  const memberIdsDiinput = new Set(tagihan.map((t) => t.memberId));
  // "Belum dientry" hanya berlaku untuk member yang sudah terdaftar pada bulan
  // aktif ini — pelanggan yang baru daftar bulan depan tidak dihitung di sini.
  const membersBelumInput = membersAktif.filter(
    (m) => m.id && !memberIdsDiinput.has(m.id) && isMemberTerdaftarSaatPeriode(m, activeBulan, activeTahun)
  );
  // Total belum bayar = yang ditagih + yang belum dientry sama sekali
  const totalBelumCount = ditagih.length + membersBelumInput.length;
  const totalTerkumpul = lunas.reduce((s, t) => s + t.total, 0);
  const nominalDitagih = ditagih.reduce((s, t) => s + t.total, 0); // nominal real dari tagihan Ditagih
  const totalM3 = tagihan.reduce((s, t) => s + t.pemakaian, 0);
  const pendapatanBersih = totalTerkumpul - totalOps;
  const bulanLabel = `${MONTHS[activeBulan - 1]} ${activeTahun}`;
  const now = new Date();
  const isCurrentMonth = activeBulan === now.getMonth() + 1 && activeTahun === now.getFullYear();
  const totalPelangganBulanIni = lunas.length + totalBelumCount;
  const pctLunas = totalPelangganBulanIni > 0 ? Math.round((lunas.length / totalPelangganBulanIni) * 100) : 0;

  // Bulan sungguhan sekarang (independen dari bulan yang sedang DILIHAT) —
  // titik referensi isMenunggak(), sama seperti TagihanView (fix v1.4.2).
  const { bulan: bulanSekarang, tahun: tahunSekarang } = getBulanTahunAktif();

  // Apakah bulan yang sedang DILIHAT sudah lewat batas aman pembayaran, dilihat
  // dari hari ini. Rumus identik dengan TagihanView (allTagihan). Dipakai HANYA
  // untuk visibilitas: member yang belum dientry baru masuk daftar jika ini
  // true — kalau belum lewat batas, TagihanView tidak menampilkan mereka sama
  // sekali, jadi Dashboard pun tidak.
  const menunggakBulanIni = isMenunggak(activeBulan, activeTahun, bulanSekarang, tahunSekarang);

  // Fase periode tagihan bulan yang sedang DILIHAT (v1.8.0). Hanya untuk LABEL/subjudul —
  // angka kartu tidak berubah. fase === "lewat-batas" ⇔ menunggakBulanIni (invarian diuji).
  const fase = getFasePeriodeTagihan(activeBulan, activeTahun, bulanSekarang, tahunSekarang);
  // Pil baris daftar dari matriks status (getStatusTampil) — sumber yang sama dengan Tagihan/Entry.
  const statusBarisDitagih = getStatusTampil("belum", true, fase);
  const statusBarisBelumDientry = getStatusTampil("belum", false, fase);

  // "Perlu ditindaklanjuti" — tagihan nyata berstatus belum bayar ("Ditagih"/"Menunggak")
  // + member yang belum dientry — ikut daftar sejak fase 'periode' (keputusan pemilik 2026-10-14;
  // sama seperti TagihanView): fase 'periode' → "Perlu Dientry", 'lewat-batas' → Menunggak + penanda. LABEL tiap baris
  // berasal dari getStatusTampil() — sumber yang sama dengan TagihanCard — sehingga
  // pelanggan yang sama tidak pernah berlabel beda antara Dashboard dan
  // Tagihan. Tidak membangun objek Tagihan virtual penuh (itu tugas
  // TagihanView); cukup identitas + nominal untuk satu baris ringkas.
  type TodoItem =
    | { kind: "ditagih"; key: string; nama: string; no: string; rt: string; total: number }
    | { kind: "belum-dientry"; key: string; nama: string; no: string; rt: string; member: Member };

  const todoItems: TodoItem[] = [
    ...ditagih.map((t): TodoItem => ({
      kind: "ditagih",
      key: t.id || `${t.memberId}-${t.bulan}-${t.tahun}`,
      nama: t.memberNama,
      no: t.memberNomorSambungan,
      rt: t.memberRT,
      total: t.total,
    })),
    ...(fase !== "belum-periode" ? membersBelumInput : []).map((m): TodoItem => ({
      kind: "belum-dientry",
      key: m.id!,
      nama: m.nama,
      no: m.nomorSambungan,
      rt: m.rt,
      member: m,
    })),
  ].sort((a, b) => {
    // Urutan sama dengan TagihanView: yang belum dientry (Perlu Dientry / Menunggak) di atas,
    // lalu yang sudah dientry tapi belum bayar (Ditagih).
    const rank = (x: TodoItem) => (x.kind === "belum-dientry" ? 0 : 1);
    return rank(a) - rank(b);
  });
  const todoPreview = todoItems.slice(0, 4);

  // Tier berbasis tanggal: semua tagihan di sini satu bulan, jadi "lewat batas" berlaku untuk semuanya sekaligus.
  // Menunggak = belum tercatat bayar setelah lewat batas (sudah dientry maupun belum dientry); sebelum batas = Ditagih.
  const jumlahDitagihTier = menunggakBulanIni ? 0 : ditagih.length;
  const nominalDitagihTier = menunggakBulanIni ? 0 : nominalDitagih;
  const jumlahMenunggak = menunggakBulanIni ? ditagih.length + membersBelumInput.length : 0;
  // Ketuk baris → Tagihan; baris belum-dientry → Entry (kecuali viewer, yang tidak punya akses Entry).
  const goTodo = (item: TodoItem) =>
    router.push(item.kind === "belum-dientry" && userRole?.role !== "viewer" ? "/entry" : "/tagihan");

  return (
    <div className="col-12 animate-fade-in-up">
      {/* Offline banner */}
      {!isOnline && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 14px", borderRadius: 10, background: "rgba(146,64,14,0.1)", color: "var(--color-tunggakan)", fontSize: 13, fontWeight: 600 }}>
          <WifiOff size={16} /> Mode offline — data mungkin tidak terkini
        </div>
      )}

      {/* Hero — kartu ringkasan utama biru tua bergradasi */}
      <div className="card" style={{
        padding: "22px 22px 20px", color: "#fff", border: "none",
        background: "var(--gradient-hero)",
        boxShadow: "0 34px 64px -20px rgba(18,104,196,.55)",
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
          <div className="flex-min">
            <div style={{ fontSize: 12, color: "rgba(255,255,255,.8)" }}>Total Terkumpul — {bulanLabel}</div>
            <div className="mono" style={{ fontSize: 32, fontWeight: 700, letterSpacing: "-1px", margin: "4px 0 10px", lineHeight: 1.05 }}>
              {formatRp(totalTerkumpul)}
            </div>
            {totalOps > 0 ? (
              <span style={{ display: "inline-flex", fontSize: 12, fontWeight: 600, padding: "6px 11px", borderRadius: 99, background: "rgba(255,255,255,.16)", border: "1px solid rgba(255,255,255,.28)" }}>
                Bersih {formatRp(pendapatanBersih)} setelah operasional
              </span>
            ) : (
              <span style={{ display: "inline-flex", fontSize: 12, fontWeight: 600, padding: "6px 11px", borderRadius: 99, background: "rgba(255,255,255,.16)", border: "1px solid rgba(255,255,255,.28)" }}>
                {lunas.length} lunas · {totalBelumCount} belum bayar
              </span>
            )}
          </div>
          <OrbGauge pct={pctLunas} />
        </div>

        <div style={{ height: 9, borderRadius: 5, background: "rgba(255,255,255,.2)", margin: "18px 0 10px", overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${pctLunas}%`, borderRadius: 5, background: "linear-gradient(90deg,#5EEAD4,#D1FAE5)", transition: "width 0.6s ease" }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
          <span><b className="mono">{lunas.length}</b> dari {totalPelangganBulanIni} pelanggan lunas</span>
          <span>Sisa <b className="mono">{totalBelumCount}</b></span>
        </div>
      </div>

      {/* Grid tile statistik */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        {[
          {
            icon: <CheckCircle2 size={18} />, color: "var(--color-lunas)",
            label: "Lunas", value: lunas.length,
            sub: lunas.length > 0 ? formatRp(totalTerkumpul) : "Belum ada",
          },
          {
            icon: <Clock size={18} />, color: "var(--color-tunggakan)",
            label: "Ditagih", value: jumlahDitagihTier,
            sub: jumlahDitagihTier > 0 ? formatRp(nominalDitagihTier) : "Tidak ada",
          },
          {
            icon: <CalendarX size={18} />, color: "var(--color-belum)",
            label: "Menunggak", value: jumlahMenunggak,
            sub: jumlahMenunggak > 0 ? (nominalDitagih > 0 ? `${formatRp(nominalDitagih)} lewat batas` : "Lewat batas bayar") : "Tidak ada",
          },
          {
            icon: <AlertTriangle size={18} />, color: "var(--color-belum)",
            label: "Belum dientry", value: membersBelumInput.length,
            sub: membersBelumInput.length > 0 ? SUB_BELUM_DIENTRY[fase] : "Semua sudah",
          },
          {
            icon: <Gauge size={18} />, color: "var(--color-accent)", wide: true,
            label: "Pemakaian", value: `${formatM3(totalM3)}`,
            sub: tagihan.length > 0 ? `Rata-rata ${formatM3(Math.round(totalM3 / tagihan.length))}` : "Belum ada data",
          },
        ].map((item) => (
          <div
            key={item.label}
            className="card card-pad"
            style={{ "--c": item.color, ...(item.wide ? { gridColumn: "1 / -1", display: "flex", alignItems: "center", gap: 14 } : {}) } as React.CSSProperties}
          >
            <span style={{
              width: 38, height: 38, borderRadius: 14, display: "flex", alignItems: "center",
              justifyContent: "center", color: "#fff", marginBottom: item.wide ? 0 : 12, background: item.color, flexShrink: 0,
              boxShadow: `0 10px 18px -7px ${item.color}`,
            }}>
              {item.icon}
            </span>
            <div>
              <div style={{ fontSize: 12, color: "var(--color-txt3)" }}>{item.label}</div>
              <div className="mono" style={{ fontSize: 24, fontWeight: 700, marginTop: 2, letterSpacing: "-0.5px", color: "var(--color-txt)" }}>
                {item.value}
              </div>
              <div style={{ fontSize: 11, color: "var(--color-txt3)", marginTop: 2 }}>{item.sub}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Pelanggan aktif (admin) */}
      {userRole?.role === "admin" && (
        <div className="card row-8" style={{ padding: "14px 16px", alignItems: "center", justifyContent: "space-between" }}>
          <div className="flex-min">
            <div className="label-sm" style={{ marginTop: 0 }}>Pelanggan Aktif</div>
            <div className="mono" style={{ fontSize: 19, fontWeight: 800, color: "var(--color-txt)" }}>{membersAktifBulanIni.length} orang</div>
            <div className="label-sm">
              {tagihan.length > 0 ? `${tagihan.length} sudah diinput` : "Belum ada entry"}
              {membersAktif.length !== membersAktifBulanIni.length && ` · ${membersAktif.length} total saat ini`}
            </div>
          </div>
          <TrendingUp size={28} className="icon-muted" style={{ opacity: 0.5, flexShrink: 0 }} />
        </div>
      )}

      {/* Perlu ditindaklanjuti */}
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", margin: "0 2px 12px" }}>
          <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: "-0.3px", color: "var(--color-txt)" }}>Perlu ditindaklanjuti</span>
          {todoItems.length > 0 && (
            <button
              onClick={() => router.push("/tagihan")}
              style={{ background: "none", border: "none", cursor: "pointer", color: "var(--color-primary)", fontSize: 12, fontWeight: 700 }}
            >
              Lihat semua
            </button>
          )}
        </div>

        {todoPreview.length === 0 ? (
          <div className="card empty-state-lg">
            <p style={{ fontSize: 13, margin: 0 }}>Tidak ada tagihan yang perlu ditindaklanjuti untuk {bulanLabel}.</p>
          </div>
        ) : (
          <div className="card">
            {todoPreview.map((item, i) => (
              <div
                key={item.key}
                className="row-10"
                role="button"
                tabIndex={0}
                onClick={() => goTodo(item)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); goTodo(item); } }}
                style={{
                  alignItems: "center", padding: 14, cursor: "pointer",
                  borderTop: i > 0 ? "1px solid var(--color-border)" : undefined,
                }}
              >
                <Avatar name={item.nama} size={40} />
                <div className="flex-min">
                  <div style={{ fontWeight: 700, fontSize: 14, color: "var(--color-txt)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {item.nama}
                  </div>
                  <div className="label-sm" style={{ marginTop: 1 }}>No. {item.no} · RT {item.rt}</div>
                </div>
                <div style={{ display: "grid", gap: 4, justifyItems: "end", flexShrink: 0 }}>
                  {item.kind === "ditagih" ? (
                    <>
                      <b className="mono" style={{ fontSize: 13, color: "var(--color-txt)" }}>{formatRp(item.total)}</b>
                      <TierPill tier={statusBarisDitagih.tier} label={statusBarisDitagih.label} />
                    </>
                  ) : (
                    <>
                      {statusBarisBelumDientry.penanda && (
                        <span className="label-sm" style={{ marginTop: 0 }}>{statusBarisBelumDientry.penanda}</span>
                      )}
                      <TierPill tier={statusBarisBelumDientry.tier} label={statusBarisBelumDientry.label} />
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Shortcut entry */}
      {isCurrentMonth && (
        <button className="btn-primary" onClick={() => router.push("/entry")}>
          Entry / Catat Iuran Bulan Ini <ArrowRight size={17} />
        </button>
      )}

      {/* Hint entry jika ada member tapi belum ada tagihan bulan ini */}
      {tagihan.length === 0 && membersAktifBulanIni.length > 0 && isCurrentMonth && (
        <div style={{ textAlign: "center", color: "var(--color-txt3)" }}>
          <p style={{ fontSize: 13, margin: 0 }}>Belum ada iuran tercatat untuk {bulanLabel}</p>
        </div>
      )}
    </div>
  );
}
