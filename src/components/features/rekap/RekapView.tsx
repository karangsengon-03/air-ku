"use client";

import { useEffect, useState, useCallback } from "react";
import { Droplets, Download, Share2, Printer, FileSpreadsheet, CalendarRange, X } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { getTagihanRekap, getTotalOperasional, getTagihanRekapRange, getAvailableRekapYears } from "@/lib/db";
import { formatRp, getBulanTahunAktif, buildRekapRows } from "@/lib/helpers";
import { downloadPdfRekap, downloadPdfRekapRange, downloadExcelRekap, buildWaKolektif, ExportScope } from "@/lib/export";
import { RekapRow } from "@/types";
import { MONTHS, EXPORT_KESELURUHAN_TAHUN_TERAKHIR } from "@/lib/constants";
import RekapTable from "./RekapTable";
import { toast } from "@/lib/toast";
import ModalPortal from "@/components/ui/ModalPortal";
import EmptyState from "@/components/ui/EmptyState";

export default function RekapView() {
  const { settings, activeBulan, activeTahun, userRole, firebaseUser, members, membersLoaded } = useAppStore();
  const isAdmin = userRole?.role === "admin";

  const [rows, setRows] = useState<RekapRow[]>([]);
  const [totalOps, setTotalOps] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filterDusun, setFilterDusun] = useState("__semua__");
  const [filterRT, setFilterRT] = useState("__semua__");
  const [pdfLoading, setPdfLoading] = useState(false);
  // ── Export multi-cakupan (v1.5.0): Bulan Ini / Tahunan / Keseluruhan ──────
  const [showExportPicker, setShowExportPicker] = useState(false);
  const [exportScopeKind, setExportScopeKind] = useState<"bulan" | "tahunan" | "keseluruhan">("bulan");
  const [exportTahunPilihan, setExportTahunPilihan] = useState<number | null>(null);
  const [availableYears, setAvailableYears] = useState<number[]>([]);
  const [availableYearsLoading, setAvailableYearsLoading] = useState(false);
  const [exportRangeLoading, setExportRangeLoading] = useState(false);
  // Fallback jika membersLoaded tak kunjung true (mis. koneksi bermasalah) —
  // supaya halaman tidak terjebak loading selamanya.
  const [forceProceed, setForceProceed] = useState(false);

  useEffect(() => {
    if (!firebaseUser || membersLoaded) return;
    const timer = setTimeout(() => setForceProceed(true), 8000);
    return () => {
      clearTimeout(timer);
      setForceProceed(false);
    };
  }, [membersLoaded, firebaseUser]);

  const fetchData = useCallback(async (signal?: AbortSignal) => {
    if (!firebaseUser) return;
    // Jangan gabung member+tagihan sebelum data member selesai dimuat — kalau
    // dipaksa jalan dengan members=[] (belum ter-load), rekap akan tampil
    // kosong/salah untuk sesaat sebelum data yang benar menimpanya.
    if (!membersLoaded && !forceProceed) return;
    setLoading(true);
    try {
      const [tagihan, ops] = await Promise.all([
        getTagihanRekap(activeBulan, activeTahun),
        getTotalOperasional(activeBulan, activeTahun),
      ]);
      if (signal?.aborted) return;

      // Bulan/tahun SUNGGUHAN sekarang — titik referensi untuk isMenunggak(),
      // independen dari activeBulan/activeTahun (bulan yang sedang DILIHAT di
      // Rekap, yang bisa saja bulan lampau). FIX v1.4.2: sebelumnya kedua
      // panggilan isMenunggak() di bawah salah memakai activeBulan sebagai
      // parameter "bulan sekarang" juga, sehingga melihat rekap bulan lampau
      // (mis. Juni saat sekarang Agustus) salah membandingkan tanggal hari
      // ini terhadap batas Juni, bukan mengenali Juni sebagai bulan lampau.
      const { bulan: bulanSekarang, tahun: tahunSekarang } = getBulanTahunAktif();

      // Join member+tagihan → RekapRow[] — logika diekstrak ke buildRekapRows
      // (helpers.ts) supaya bisa dipakai ulang oleh export multi-bulan
      // (Tahunan/Keseluruhan) tanpa duplikasi.
      const rows: RekapRow[] = buildRekapRows(
        tagihan, members, activeBulan, activeTahun, bulanSekarang, tahunSekarang
      );

      // Sort: lunas dulu, lalu belum, lalu menunggak — dalam tiap grup sort by nama
      rows.sort((a, b) => {
        const order = (r: RekapRow) => r.status === "lunas" ? 0 : r.menunggak ? 2 : 1;
        if (order(a) !== order(b)) return order(a) - order(b);
        return a.nama.localeCompare(b.nama, "id");
      });

      setRows(rows);
      setTotalOps(ops);
    } catch {
      if (signal?.aborted) return;
      toast.error("Gagal memuat data rekap.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [activeBulan, activeTahun, firebaseUser, members, membersLoaded, forceProceed]);

  // #20 Fix: AbortController cleanup untuk mencegah state update setelah unmount
  useEffect(() => {
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchData(controller.signal);
    return () => controller.abort();
  }, [fetchData]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setFilterDusun("__semua__"); setFilterRT("__semua__"); }, [activeBulan, activeTahun]);

  const dusunList = Array.from(new Set(rows.map((r) => r.dusun).filter(Boolean))).sort();
  const rtList = Array.from(new Set(
    rows.filter((r) => filterDusun === "__semua__" || r.dusun === filterDusun).map((r) => r.rt).filter(Boolean)
  )).sort();

  const filtered = rows.filter((r) => {
    if (filterDusun !== "__semua__" && r.dusun !== filterDusun) return false;
    if (filterRT !== "__semua__" && r.rt !== filterRT) return false;
    return true;
  });

  const jumlahLunas = filtered.filter((r) => r.status === "lunas").length;
  const jumlahMenunggak = filtered.filter((r) => r.menunggak).length;
  const jumlahDitagih = filtered.filter((r) => r.status === "belum" && !r.menunggak && !r.tanpaDokumen).length;
  const jumlahPerluDientry = filtered.filter((r) => r.tanpaDokumen && !r.menunggak && r.fase !== "belum-periode").length;
  const jumlahBelumPeriode = filtered.filter((r) => r.tanpaDokumen && !r.menunggak && r.fase === "belum-periode").length;
  const jumlahBelum = jumlahDitagih + jumlahMenunggak;
  const totalTerkumpul = filtered.filter((r) => r.status === "lunas").reduce((a, r) => a + r.total, 0);
  const totalTagihan = filtered.reduce((a, r) => a + r.total, 0);
  const totalM3 = filtered.reduce((a, r) => a + r.pemakaian, 0);
  const pendapatanBersih = totalTerkumpul - totalOps;
  const bulanLabel = `${MONTHS[activeBulan - 1]} ${activeTahun}`;

  const handleExportPdf = async () => {
    if (filtered.length === 0) { toast.info("Tidak ada data."); return; }
    setPdfLoading(true);
    try {
      await downloadPdfRekap(filtered, bulanLabel, settings, totalOps);
      toast.success("PDF berhasil diunduh.");
    } catch { toast.error("Gagal membuat PDF."); }
    finally { setPdfLoading(false); }
  };

  const handleShareWa = () => {
    const text = buildWaKolektif(filtered, bulanLabel, settings.namaOrganisasi);
    if (!text) { toast.info("Semua pelanggan sudah lunas!"); return; }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  };

  // Buka picker export cakupan (Bulan Ini/Tahunan/Keseluruhan) — muat daftar
  // tahun yang benar-benar punya data untuk pilihan Tahunan, hanya sekali
  // saat picker pertama dibuka (bukan tiap render).
  const handleOpenExportPicker = async () => {
    setShowExportPicker(true);
    if (availableYears.length > 0) return;
    setAvailableYearsLoading(true);
    try {
      const years = await getAvailableRekapYears();
      setAvailableYears(years);
      if (years.length > 0 && exportTahunPilihan === null) setExportTahunPilihan(years[0]);
    } catch {
      toast.error("Gagal memuat daftar tahun.");
    } finally {
      setAvailableYearsLoading(false);
    }
  };

  // Eksekusi export untuk cakupan Tahunan/Keseluruhan (multi-bulan). Cakupan
  // "bulan" (satu bulan aktif) tetap pakai handleExportPdf/downloadPdfRekap
  // yang sudah ada — fungsi ini khusus untuk rentang.
  const handleExportRange = async (format: "pdf" | "excel") => {
    let scope: ExportScope;
    if (exportScopeKind === "tahunan") {
      if (exportTahunPilihan === null) { toast.info("Pilih tahun terlebih dahulu."); return; }
      scope = { kind: "tahunan", tahun: exportTahunPilihan };
    } else {
      const tahunAkhir = getBulanTahunAktif().tahun;
      scope = { kind: "keseluruhan", tahunMulai: tahunAkhir - EXPORT_KESELURUHAN_TAHUN_TERAKHIR + 1, tahunAkhir };
    }

    setExportRangeLoading(true);
    try {
      const tahunMulai = scope.kind === "tahunan" ? scope.tahun : scope.tahunMulai;
      const tahunAkhirQuery = scope.kind === "tahunan" ? scope.tahun : scope.tahunAkhir;
      const tagihanRange = await getTagihanRekapRange(tahunMulai, tahunAkhirQuery);

      const { bulan: bulanSekarang, tahun: tahunSekarang } = getBulanTahunAktif();

      // Kelompokkan tagihanRange per "bulan-tahun" SEKALI di awal (bukan
      // filter() berulang di dalam loop bersarang di bawah) — untuk cakupan
      // Keseluruhan (bisa ribuan dokumen tagihan lintas 3 tahun × 32+ bulan),
      // ini mengubah kompleksitas dari O(bulan × total_tagihan) jadi
      // O(total_tagihan + bulan), penting seiring data terus bertambah.
      const tagihanPerBulan = new Map<string, typeof tagihanRange>();
      for (const t of tagihanRange) {
        const key = `${t.tahun}-${t.bulan}`;
        const arr = tagihanPerBulan.get(key);
        if (arr) arr.push(t); else tagihanPerBulan.set(key, [t]);
      }

      // Bangun RekapRow[] untuk SETIAP bulan dalam rentang (bukan cuma bulan
      // aktif), supaya member yang belum di-entry sama sekali untuk bulan
      // tertentu tetap muncul sebagai baris "belum bayar" — konsisten dengan
      // perilaku menu Rekap satu-bulan (lihat buildRekapRows di helpers.ts).
      const semuaRows: RekapRow[] = [];
      for (let tahun = tahunMulai; tahun <= tahunAkhirQuery; tahun++) {
        const bulanAkhirTahunIni = tahun === tahunSekarang ? bulanSekarang : 12;
        for (let bulan = 1; bulan <= bulanAkhirTahunIni; bulan++) {
          const tagihanBulanIni = tagihanPerBulan.get(`${tahun}-${bulan}`) ?? [];
          semuaRows.push(...buildRekapRows(tagihanBulanIni, members, bulan, tahun, bulanSekarang, tahunSekarang));
        }
      }

      if (semuaRows.length === 0) { toast.info("Tidak ada data untuk cakupan ini."); return; }

      if (format === "pdf") {
        await downloadPdfRekapRange(semuaRows, scope, settings);
      } else {
        await downloadExcelRekap(semuaRows, scope, settings);
      }
      toast.success(`${format === "pdf" ? "PDF" : "Excel"} berhasil diunduh.`);
      setShowExportPicker(false);
    } catch {
      toast.error(`Gagal membuat ${format === "pdf" ? "PDF" : "Excel"}.`);
    } finally {
      setExportRangeLoading(false);
    }
  };

  return (
    <div className="col-12 animate-fade-in-up">

      {/* Label periode (non-interaktif). v1.8.0 (poin 7): navigasi bulan HANYA lewat pemilih global di Header;
          pemilih rentang Export di bawah adalah fitur lain dan tetap ada. */}
      <div className="per-bar">
        <div className="per-label">
          <Droplets size={16} aria-hidden="true" /> {bulanLabel}
        </div>
      </div>

      {/* Filter Dusun / RT */}
      {dusunList.length > 0 && (
        <div style={{ display: "flex", gap: 10 }}>
          <select className="input-field" aria-label="Filter dusun" style={{ flex: 1, minWidth: 0 }}
            value={filterDusun} onChange={(e) => { setFilterDusun(e.target.value); setFilterRT("__semua__"); }}>
            <option value="__semua__">Semua Dusun</option>
            {dusunList.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          {filterDusun !== "__semua__" && rtList.length > 0 && (
            <select className="input-field" aria-label="Filter RT" style={{ flex: 1, minWidth: 0 }}
              value={filterRT} onChange={(e) => setFilterRT(e.target.value)}>
              <option value="__semua__">Semua RT</option>
              {rtList.map((r) => <option key={r} value={r}>RT {r}</option>)}
            </select>
          )}
        </div>
      )}

      {/* Aksi (admin only) */}
      {isAdmin && !loading && rows.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <button type="button" onClick={handleExportPdf} disabled={pdfLoading} className="btn-primary btn-sm">
            {pdfLoading
              ? <><div className="w-4 h-4 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "rgba(255,255,255,0.8)" }} /> Membuat PDF…</>
              : <><Download size={15} aria-hidden="true" /> Export PDF</>}
          </button>
          <button type="button" onClick={handleOpenExportPicker} className="btn-secondary btn-sm">
            <CalendarRange size={15} aria-hidden="true" /> Export Lainnya
          </button>
          <button type="button" onClick={handleShareWa} className="btn-secondary btn-sm">
            <Share2 size={15} aria-hidden="true" /> Kirim ke WA
          </button>
          {/* #4 Fix: tombol Cetak untuk @media print */}
          <button type="button" onClick={() => window.print()} className="btn-secondary btn-sm" aria-label="Cetak rekap">
            <Printer size={16} aria-hidden="true" /> Cetak
          </button>
        </div>
      )}

      {/* Export Picker — cakupan Bulan Ini / Tahunan / Keseluruhan, + format PDF/Excel.
          Lewat ModalPortal (FIX v1.6.1: lepas dari containing block #app-shell). Kini berupa bottom-sheet. */}
      {showExportPicker && (
        <ModalPortal>
          <div className="bottom-sheet" onClick={() => !exportRangeLoading && setShowExportPicker(false)}>
            <div className="bottom-sheet-content" role="dialog" aria-modal="true" aria-labelledby="export-rekap-title" onClick={(e) => e.stopPropagation()}>
              <div className="sheet-grab" aria-hidden="true" />
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "0 2px 12px" }}>
                <h3 id="export-rekap-title" style={{ margin: 0, fontSize: "var(--fs-lg)", fontWeight: 800, letterSpacing: "-0.4px", color: "var(--color-txt)" }}>Export Laporan Rekap</h3>
                <button type="button" onClick={() => setShowExportPicker(false)} className="btn-ghost" style={{ height: 36, width: 36, padding: 0 }} aria-label="Tutup">
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
              <div className="section-label">Cakupan</div>
              <div className="col-10" style={{ marginBottom: 16 }}>
                <button type="button" aria-label={`Bulan Ini (${bulanLabel})`} aria-pressed={exportScopeKind === "bulan"}
                  onClick={() => setExportScopeKind("bulan")} className={`opt${exportScopeKind === "bulan" ? " on" : ""}`}>
                  <span className="rd" aria-hidden="true" />
                  <span><b>Bulan Ini ({bulanLabel})</b><small>Hanya bulan yang sedang dilihat</small></span>
                </button>
                <button type="button" aria-label="Tahunan" aria-pressed={exportScopeKind === "tahunan"}
                  onClick={() => setExportScopeKind("tahunan")} className={`opt${exportScopeKind === "tahunan" ? " on" : ""}`}>
                  <span className="rd" aria-hidden="true" />
                  <span><b>Tahunan</b><small>Semua bulan pada tahun yang dipilih</small></span>
                </button>
                <button type="button" aria-label={`Keseluruhan (${getBulanTahunAktif().tahun - EXPORT_KESELURUHAN_TAHUN_TERAKHIR + 1}–${getBulanTahunAktif().tahun})`} aria-pressed={exportScopeKind === "keseluruhan"}
                  onClick={() => setExportScopeKind("keseluruhan")} className={`opt${exportScopeKind === "keseluruhan" ? " on" : ""}`}>
                  <span className="rd" aria-hidden="true" />
                  <span><b>Keseluruhan ({getBulanTahunAktif().tahun - EXPORT_KESELURUHAN_TAHUN_TERAKHIR + 1}–{getBulanTahunAktif().tahun})</b><small>Seluruh riwayat dalam rentang tahun ini</small></span>
                </button>
              </div>
              {exportScopeKind === "tahunan" && (
                <div style={{ marginBottom: 16 }}>
                  <div className="section-label">Pilih Tahun</div>
                  {availableYearsLoading ? (
                    <div className="label-sm">Memuat daftar tahun…</div>
                  ) : availableYears.length === 0 ? (
                    <div className="label-sm">Belum ada data tagihan tersimpan.</div>
                  ) : (
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {availableYears.map((y) => (
                        <button key={y} type="button" onClick={() => setExportTahunPilihan(y)}
                          className={`chip${exportTahunPilihan === y ? " on" : ""}`} aria-pressed={exportTahunPilihan === y}>{y}</button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {exportScopeKind === "bulan" ? (
                <div className="label-sm" style={{ lineHeight: 1.5 }}>
                  Gunakan tombol <strong>Export PDF</strong> di atas untuk laporan bulan aktif. Excel untuk satu bulan belum tersedia — pilih Tahunan atau Keseluruhan.
                </div>
              ) : (
                <>
                  <div className="section-label">Format</div>
                  <div style={{ display: "flex", gap: 10 }}>
                    <button type="button" onClick={() => handleExportRange("pdf")}
                      disabled={exportRangeLoading || (exportScopeKind === "tahunan" && exportTahunPilihan === null)}
                      className="btn-primary" style={{ flex: 1 }}>
                      {exportRangeLoading
                        ? <div className="w-4 h-4 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "rgba(255,255,255,0.8)" }} />
                        : <><Download size={16} aria-hidden="true" /> PDF</>}
                    </button>
                    <button type="button" onClick={() => handleExportRange("excel")}
                      disabled={exportRangeLoading || (exportScopeKind === "tahunan" && exportTahunPilihan === null)}
                      className="btn-secondary" style={{ flex: 1 }}>
                      {exportRangeLoading
                        ? <div className="w-4 h-4 rounded-full border-2 border-t-transparent animate-spin" />
                        : <><FileSpreadsheet size={16} aria-hidden="true" /> Excel</>}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex flex-col items-center gap-3 py-12">
          <div className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "var(--color-primary)" }} />
          <p style={{ color: "var(--color-txt3)", fontSize: "var(--fs-sm)" }}>Memuat rekap…</p>
        </div>
      )}

      {/* Empty */}
      {!loading && filtered.length === 0 && (
        <EmptyState
          icon={<Droplets size={34} />}
          title={rows.length === 0 ? `Belum ada tagihan untuk ${bulanLabel}.` : "Tidak ada data sesuai filter."}
        />
      )}

      {/* Summary + daftar */}
      {!loading && filtered.length > 0 && (
        <>
          <div className="card card-pad">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12 }}>
              <div>
                <div className="label-sm">Terkumpul</div>
                <div className="mono" style={{ fontSize: "var(--fs-2xl)", fontWeight: 700, letterSpacing: "-0.8px", color: "var(--color-primary-text)", marginTop: 2 }}>{formatRp(totalTerkumpul)}</div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div className="label-sm">Total Tagihan</div>
                <b className="mono" style={{ fontSize: "var(--fs-md)", color: "var(--color-txt2)" }}>{formatRp(totalTagihan)}</b>
              </div>
            </div>
            <div className="seg-bar" role="img" aria-label={`Lunas ${jumlahLunas}, Ditagih ${jumlahDitagih}, Menunggak ${jumlahMenunggak}`}>
              {jumlahLunas + jumlahDitagih + jumlahMenunggak === 0 && <i style={{ flex: 1, background: "var(--color-border)" }} />}
              {jumlahLunas > 0 && <i style={{ flex: jumlahLunas, background: "var(--color-lunas)" }} />}
              {jumlahDitagih > 0 && <i style={{ flex: jumlahDitagih, background: "var(--color-tunggakan)" }} />}
              {jumlahMenunggak > 0 && <i style={{ flex: jumlahMenunggak, background: "var(--color-belum)" }} />}
            </div>
            <div className="label-sm" style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
              <span>Lunas / Total: <b style={{ color: "var(--color-ok-text)" }}>{jumlahLunas} / {filtered.length}</b></span>
              <span>Ditagih: <b style={{ color: jumlahDitagih > 0 ? "var(--color-warn-text)" : "var(--color-txt3)" }}>{jumlahDitagih} pelanggan</b></span>
              <span>Menunggak: <b style={{ color: jumlahMenunggak > 0 ? "var(--color-belum)" : "var(--color-txt3)" }}>{jumlahMenunggak} pelanggan</b></span>
            </div>
            {totalOps > 0 && (
              <div style={{ borderTop: "1px solid var(--color-border)", marginTop: 12, paddingTop: 4 }}>
                <div className="kv"><span>Operasional</span><b className="mono" style={{ color: "var(--color-warn-text)" }}>{formatRp(totalOps)}</b></div>
                <div className="kv"><span>Pendapatan Bersih</span><b className="mono" style={{ color: pendapatanBersih >= 0 ? "var(--color-ok-text)" : "var(--color-belum)" }}>{formatRp(pendapatanBersih)}</b></div>
              </div>
            )}
          </div>
          <RekapTable
            rows={filtered}
            totalM3={totalM3}
            totalTerkumpul={totalTerkumpul}
            totalTagihan={totalTagihan}
            jumlahLunas={jumlahLunas}
            jumlahBelum={jumlahBelum}
            jumlahDitagih={jumlahDitagih}
            jumlahMenunggak={jumlahMenunggak}
          jumlahPerluDientry={jumlahPerluDientry}
          jumlahBelumPeriode={jumlahBelumPeriode}
          />
          <button type="button" onClick={() => fetchData()} className="btn-ghost">
            Perbarui Data
          </button>
        </>
      )}
    </div>
  );
}
