"use client";
import { PESAN_TERKUNCI } from "@/lib/constants";
import { useMemo, useState } from "react";
import { Droplets } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { toast } from "@/lib/toast";
import { isMenunggak, isMemberTerdaftarSaatPeriode, formatRp, getBulanTahunAktif, getFasePeriodeTagihan, getBatasMenunggakTanggal } from "@/lib/helpers";
import { updateTagihanStatus } from "@/lib/db";
import { catatLogAman } from "@/components/features/settings/logAktivitas";
import { downloadPdfTagihan, shareTagihan } from "@/lib/export";
import { MONTHS, TANGGAL_MULAI_PERIODE_TAGIHAN } from "@/lib/constants";
import { Tagihan } from "@/types";
import TagihanCard from "./TagihanCard";
import SearchField from "@/components/ui/SearchField";
import FilterChips from "@/components/ui/FilterChips";
import Banner from "@/components/ui/Banner";
import EmptyState from "@/components/ui/EmptyState";

type FilterStatus = "semua" | "lunas" | "belum";

// Tagihan virtual = baris turunan UI untuk pelanggan tanpa dokumen tagihan (catatan "belum-dientry").
const isTagihanVirtual = (t: Tagihan) =>
  !!(t as Tagihan & { _virtual?: boolean })._virtual || t.catatan === "belum-dientry";

export default function TagihanView() {
  const { tagihan, activeBulan, activeTahun, settings, members, userRole, showConfirm, tagihanDimuat } = useAppStore();
  // Menandai lunas: admin dan penagih sama.
  const isStaff = userRole?.role === "admin" || userRole?.role === "penagih";
  const [filter, setFilter] = useState<FilterStatus>("semua");
  const [search, setSearch] = useState("");

  // Bulan/tahun SUNGGUHAN sekarang — titik referensi untuk isMenunggak() di
  // seluruh komponen ini, independen dari activeBulan/activeTahun (bulan yang
  // sedang DILIHAT, yang bisa saja bulan lampau).
  const { bulan: bulanSekarang, tahun: tahunSekarang } = getBulanTahunAktif();

  // Fase periode tagihan bulan yang sedang DILIHAT, dari sudut pandang hari ini (v1.8.0):
  // belum-periode (sebelum TANGGAL_MULAI_PERIODE_TAGIHAN) · periode · lewat-batas (= Menunggak; bulan lampau selalu).
  // Sama seperti sebelumnya, pembanding "bulan aktif" adalah bulan SUNGGUHAN sekarang (fix v1.4.2).
  const fasePeriode = getFasePeriodeTagihan(activeBulan, activeTahun, bulanSekarang, tahunSekarang);

  // Gabungkan tagihan yang ada + virtual entries untuk member belum di-entry
  const allTagihan = useMemo(() => {
    const membersAktif = members.filter((m) => m.status === "aktif");
    const tagihanIds = new Set(tagihan.map((t) => t.memberId));
    // Fase bulan yang dilihat — ekspresi yang sama dengan `fasePeriode` di atas, dihitung di
    // dalam memo supaya dependensi memo tetap bulanSekarang/tahunSekarang (pola baseline).
    const faseBulanIni = getFasePeriodeTagihan(activeBulan, activeTahun, bulanSekarang, tahunSekarang);
    // Virtual entries dibuat bila fase periode bulan yang dilihat BUKAN 'belum-periode'
    // (v1.8.0; sebelumnya hanya saat lewat batas). Tanggal 1–19 tidak ada baris virtual
    // (kurangi noise). Pelanggan tanpa dokumen: fase 'periode' → "Perlu Dientry",
    // fase 'lewat-batas' → "Menunggak" + penanda (lihat getStatusTampil di helpers.ts).
    // Pembanding fase tetap bulan SUNGGUHAN sekarang, bukan bulan yang dilihat (fix v1.4.2:
    // membandingkan bulan dengan dirinya sendiri membuat bulan lampau tak pernah menunggak).
    // Selama daftar tagihan belum termuat, jangan anggap semua orang "belum dientry".
    const virtual: Tagihan[] = faseBulanIni !== "belum-periode" && tagihanDimuat !== false
      ? membersAktif
          .filter((m) => m.id && !tagihanIds.has(m.id))
          // Jangan tampilkan sebagai "belum dientry" jika member belum terdaftar
          // pada bulan/tahun yang sedang dibuka (mis. lihat bulan sebelum dia daftar)
          .filter((m) => isMemberTerdaftarSaatPeriode(m, activeBulan, activeTahun))
          .map((m) => ({
            id: `virtual-${m.id}`,
            memberId: m.id!,
            memberNama: m.nama,
            memberNomorSambungan: m.nomorSambungan,
            memberDusun: m.dusun ?? "",
            memberRT: m.rt ?? "",
            bulan: activeBulan,
            tahun: activeTahun,
            meterAwal: 0, meterAkhir: 0, pemakaian: 0,
            subtotalBlok1: 0, subtotalBlok2: 0, subtotalPemakaian: 0,
            total: 0,
            hargaHistoryId: "",
            abonemenSnapshot: settings.abonemen,
            hargaBlok1Snapshot: settings.hargaBlok1,
            batasBlokSnapshot: settings.batasBlok,
            hargaBlok2Snapshot: settings.hargaBlok2,
            blokTarifSnapshot: settings.blokTarif ?? [],
            abonemen: settings.abonemen,
            status: "belum" as const,
            blokSnapshot: [],
            tanggal: null, tanggalBayar: null, tanggalEntry: null,
            entryOleh: "", dibayarOleh: "", diinputOleh: "",
            nomorTagihan: "",
            catatan: "belum-dientry",
            _virtual: true,
          }))
      : [];

    // Gabung: tagihan nyata + virtual, sort: lunas → ditagih → menunggak → nama
    const combined = [...tagihan, ...virtual];
    combined.sort((a, b) => {
      const aVirtual = (a as Tagihan & { _virtual?: boolean })._virtual || a.catatan === "belum-dientry";
      const bVirtual = (b as Tagihan & { _virtual?: boolean })._virtual || b.catatan === "belum-dientry";
      const order = (t: Tagihan, isV: boolean) =>
        t.status === "lunas" ? 0 : isV ? 2 : 1;
      if (order(a, aVirtual) !== order(b, bVirtual)) return order(a, aVirtual) - order(b, bVirtual);
      return a.memberNama.localeCompare(b.memberNama, "id");
    });
    return combined;
  }, [tagihan, members, activeBulan, activeTahun, settings, bulanSekarang, tahunSekarang, tagihanDimuat]);

  const filtered = allTagihan.filter((t) => {
    if (filter !== "semua" && t.status !== filter) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        t.memberNama.toLowerCase().includes(q) ||
        t.memberNomorSambungan.toLowerCase().includes(q) ||
        (t.memberDusun || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  // Denominator "Lunas: X/Y" hanya menghitung member yang sudah terdaftar pada
  // bulan/tahun ini — pelanggan yang baru daftar bulan depan tidak ikut dihitung.
  const membersAktif = members.filter(
    (m) => m.status === "aktif" && isMemberTerdaftarSaatPeriode(m, activeBulan, activeTahun)
  );
  const jumlahLunas = allTagihan.filter((t) => t.status === "lunas").length;
  // FIX v1.4.2: activeBulan/activeTahun di sini adalah bulan yang SEDANG
  // DILIHAT (bisa bulan lampau), bukan bulan sekarang sungguhan. Sebelumnya
  // isMenunggak(t.bulan, t.tahun, activeBulan, activeTahun) dipanggil dengan
  // activeBulan sebagai parameter "bulan aktif" — untuk tagihan bulan Juli
  // yang t.bulan-nya JUGA Juli (karena activeBulan=Juli), fungsi ini salah
  // jatuh ke cabang "bulan sama" (isMenunggak di helpers.ts), yang cuma
  // membandingkan TANGGAL-HARI-INI-SUNGGUHAN terhadap batas Juli. Kalau hari
  // ini sudah Agustus, tanggal-hari-ini (mis. 2) hampir pasti < batas Juli
  // (30) — sehingga tagihan Juli yang sudah dientry tapi belum bayar SELALU
  // dianggap Ditagih, tidak pernah Menunggak, padahal Juli sudah lama lewat.
  // Perbaikan: gunakan bulanSekarang/tahunSekarang (bulan sungguhan sekarang,
  // dari getBulanTahunAktif() di scope komponen) sebagai parameter ketiga/
  // keempat — persis makna asli isMenunggak, dan konsisten dengan RekapView.
  // v1.8.0: baris virtual (tanpa dokumen) TIDAK ikut "Ditagih" — pada fase 'periode' mereka dihitung
  // terpisah sebagai "Perlu Dientry"; pada fase 'lewat-batas' mereka ikut Menunggak (seperti sebelumnya).
  const jumlahDitagih = allTagihan.filter(
    (t) => t.status === "belum" && !isTagihanVirtual(t) && !isMenunggak(t.bulan, t.tahun, bulanSekarang, tahunSekarang)
  ).length;
  const jumlahMenunggak = allTagihan.filter(
    (t) => t.status === "belum" && isMenunggak(t.bulan, t.tahun, bulanSekarang, tahunSekarang)
  ).length;

  // Penghitung kecil "Perlu Dientry N": pelanggan tanpa dokumen pada fase 'periode' (tampil hanya bila N > 0).
  const jumlahPerluDientry = fasePeriode === "periode" ? allTagihan.filter(isTagihanVirtual).length : 0;
  // Batas Menunggak bulan yang dilihat (dinamis) — bahan teks banner; tanpa angka hardcode.
  const batasMenunggak = getBatasMenunggakTanggal(activeBulan, activeTahun);

  const handleShare = async (t: Tagihan) => {
    try { await shareTagihan(t, settings); }
    catch { toast.error("Gagal share tagihan"); }
  };

  const handleDownload = async (t: Tagihan) => {
    try { await downloadPdfTagihan(t, settings); }
    catch { toast.error("Gagal download PDF"); }
  };

  const handleTandaiLunas = (t: Tagihan) => {
    if (settings.globalLock) { toast.error(PESAN_TERKUNCI); return; }
    showConfirm(
      "Tandai Lunas",
      `Konfirmasi pembayaran:\n\nPelanggan: ${t.memberNama}\nTagihan: ${formatRp(t.total)}\nBulan: ${MONTHS[t.bulan - 1]} ${t.tahun}\n\nWarga sudah membayar?`,
      async () => {
        try {
          await updateTagihanStatus(t.id!, "lunas");
          void catatLogAman(
            "tandai_lunas",
            `${t.memberNama} — ${MONTHS[t.bulan - 1]} ${t.tahun} (${t.nomorTagihan || "manual"})`,
            userRole
          );
          toast.success(`${t.memberNama} — Tandai lunas berhasil!`);
        } catch { toast.error("Gagal memperbarui status."); }
      }
    );
  };

  const bulanLabel = `${MONTHS[activeBulan - 1]} ${activeTahun}`;

  // Hitungan pada chip — turunan dari allTagihan yang sama dengan daftar; murni tampilan.
  const jumlahBelum = allTagihan.filter((t) => t.status === "belum").length;
  const filterOptions: { key: FilterStatus; label: string; count: number }[] = [
    { key: "semua", label: "Semua", count: allTagihan.length },
    { key: "belum", label: "Belum", count: jumlahBelum },
    { key: "lunas", label: "Lunas", count: jumlahLunas },
  ];

  return (
    <div className="col-12 animate-fade-in-up">
      {/* Ringkasan */}
      <div className="card" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", padding: "14px 0" }}>
        {[
          { label: "Lunas", value: `${jumlahLunas}/${membersAktif.length}`, color: "var(--color-lunas)" },
          { label: "Ditagih", value: String(jumlahDitagih), color: "var(--color-tunggakan)" },
          { label: "Menunggak", value: String(jumlahMenunggak), color: "var(--color-belum)" },
        ].map((s, i) => (
          <div key={s.label} style={{ padding: "0 14px", borderLeft: i > 0 ? "1px solid var(--color-border)" : "none" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "var(--fs-sm)", color: "var(--color-txt3)" }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: s.color, flexShrink: 0 }} />
              {s.label}
            </div>
            <div className="mono" style={{ fontSize: "var(--fs-xl)", fontWeight: 700, letterSpacing: "-0.5px", marginTop: 4, color: "var(--color-txt)" }}>
              {s.value}
            </div>
          </div>
        ))}
        {jumlahPerluDientry > 0 && (
          <div style={{
            gridColumn: "1 / -1", display: "flex", alignItems: "center", gap: 6,
            margin: "12px 14px 0", paddingTop: 10, borderTop: "1px solid var(--color-border)",
            fontSize: "var(--fs-sm)", color: "var(--color-txt3)",
          }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--color-tunggakan)", flexShrink: 0 }} />
            Perlu Dientry
            <b className="mono" style={{ color: "var(--color-txt)" }}>{jumlahPerluDientry}</b>
          </div>
        )}
      </div>

      {/* Pencarian */}
      <SearchField value={search} onChange={setSearch} placeholder="Cari nama, nomor, dusun…" />

      {/* Filter */}
      <FilterChips options={filterOptions} value={filter} onChange={setFilter} ariaLabel="Filter status tagihan" />

      {/* Info jumlah */}
      {(search || filter !== "semua") && (
        <p className="label-sm" style={{ margin: 0 }}>
          {filtered.length} dari {allTagihan.length} tagihan
        </p>
      )}

      {/* Hint */}
      <Banner tone="info">
        Catat pembayaran lewat menu <strong>Entry</strong>. Periode tagihan tanggal {`${TANGGAL_MULAI_PERIODE_TAGIHAN}–${batasMenunggak - 1}`}; tagihan yang belum tercatat bayar menjadi <strong>Menunggak</strong> mulai tanggal {batasMenunggak}. Pelanggan yang belum dientry berstatus <strong>Perlu Dientry</strong>.
      </Banner>

      {/* Daftar */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Droplets size={34} />}
          title={tagihanDimuat === false ? "Memuat tagihan…" : allTagihan.length === 0 ? `Belum ada tagihan untuk ${bulanLabel}.` : "Tidak ada yang sesuai filter."}
        />
      ) : (
        <div className="col-12">
          {filtered.map((t) => (
            <TagihanCard
              key={t.id}
              tagihan={t}
              fase={getFasePeriodeTagihan(t.bulan, t.tahun, bulanSekarang, tahunSekarang)}
              onShare={t.id?.startsWith("virtual-") ? undefined : handleShare}
              onDownload={t.id?.startsWith("virtual-") ? undefined : handleDownload}
              onTandaiLunas={isStaff && !t.id?.startsWith("virtual-") ? handleTandaiLunas : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
