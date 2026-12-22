"use client";
import { useState, useCallback, useRef } from "react";
import { ChevronLeft, RefreshCw, Zap, Gauge, CreditCard, FileText } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { toast } from "@/lib/toast";
import { getLastMeter, saveTagihan, getLatestHargaHistoryId, deleteTagihan, updateTagihanStatus } from "@/lib/db";
import { catatLogAman } from "@/components/features/settings/logAktivitas";
import { hitungTagihan, formatRp, isMemberTerdaftarSaatPeriode, getBulanTahunAktif, getStatusTagihan, getFasePeriodeTagihan, getStatusTampil } from "@/lib/helpers";
import { MONTHS } from "@/lib/constants";
import { Member, Tagihan } from "@/types";
import MemberSelector from "./MemberSelector";
import QuickPayForm from "./QuickPayForm";
import MeterForm from "./MeterForm";
import EntrySuccess from "./EntrySuccess";
import EntryAlreadyPaid from "./EntryAlreadyPaid";
import Segmented, { type SegOption } from "@/components/ui/Segmented";
import Banner from "@/components/ui/Banner";
import Avatar from "@/components/ui/Avatar";
import EmptyState from "@/components/ui/EmptyState";

type EntryMode = "meter" | "quickpay";
type StatusEntry = "lunas" | "belum"; // lunas = langsung lunas, belum = catat tagihan dulu
type SavedResult = {
  nama: string; total: number; status: StatusEntry; isRata: boolean;
  meterAwal: number; meterAkhir: number; pemakaian: number;
};

const MODE_OPTIONS: SegOption<EntryMode>[] = [
  { key: "quickpay", label: "Iuran Rata", icon: <Zap size={15} /> },
  { key: "meter", label: "Meter Air", icon: <Gauge size={15} /> },
];
const STATUS_OPTIONS: SegOption<StatusEntry>[] = [
  { key: "lunas", label: "Langsung Lunas", icon: <CreditCard size={15} />, tone: "lunas" },
  { key: "belum", label: "Catat Tagihan", icon: <FileText size={15} />, tone: "tagihan" },
];

export default function EntryView() {
  const { settings, activeBulan, activeTahun, userRole, showConfirm, members, tagihan } = useAppStore();
  const isAdmin = userRole?.role === "admin";
  const isLocked = settings.globalLock;
  const modePembayaran = settings.modePembayaran ?? "per_member";

  // StatusEntry: ikuti mode global jika bukan per_member
  const defaultStatus: StatusEntry =
    modePembayaran === "global_tagihan" ? "belum" : "lunas";
  const [statusEntry, setStatusEntry] = useState<StatusEntry>(defaultStatus);
  const statusIsLocked = modePembayaran !== "per_member"; // jika global, toggle disembunyikan

  // Mode awal entry: ikuti setting global jika mode = "global", else bebas pilih
  const defaultMode: EntryMode = settings.modeTarif === "global"
    ? (settings.modeTarifGlobal === "rata" ? "quickpay" : "meter")
    : "quickpay";

  const [entryMode, setEntryMode] = useState<EntryMode>(defaultMode);
  const modeIsLocked = settings.modeTarif === "global"; // jika global, toggle disembunyikan
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [search, setSearch] = useState("");
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);

  const [meterAwal, setMeterAwal] = useState<number | "">("");
  const [meterAkhir, setMeterAkhir] = useState<number | "">("");
  const [meterAwalAuto, setMeterAwalAuto] = useState(false);
  const [loadingMeter, setLoadingMeter] = useState(false);
  const [lastMeterVal, setLastMeterVal] = useState<number | null>(null); // hanya untuk petunjuk di MeterForm
  const [qpPreset, setQpPreset] = useState<number | null>(null);
  const [qpManual, setQpManual] = useState("");
  const [catatan, setCatatan] = useState("");
  const [sudahAda, setSudahAda] = useState<Tagihan | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedResult, setSavedResult] = useState<SavedResult | null>(null);

  const meterAkhirRef = useRef<HTMLInputElement>(null);
  const qpManualRef = useRef<HTMLInputElement>(null);

  // Hanya pelanggan yang sudah terdaftar pada bulan/tahun aktif yang boleh
  // dientry — mencegah entry tercatat untuk bulan sebelum pelanggan terdaftar.
  const membersAktif = members.filter(
    (m) => m.status === "aktif" && isMemberTerdaftarSaatPeriode(m, activeBulan, activeTahun)
  );
  const membersBelumTerdaftar = members.filter(
    (m) => m.status === "aktif" && !isMemberTerdaftarSaatPeriode(m, activeBulan, activeTahun)
  ).length;

  const qpNominal = (() => {
    if (qpPreset !== null) return qpPreset * 1000;
    if (qpManual !== "") return (parseInt(qpManual.replace(/\D/g, "")) || 0) * 1000;
    return 0;
  })();

  const qpIsZero = qpPreset === 0 || (qpManual !== "" && parseInt(qpManual.replace(/\D/g, "")) === 0);
  const qpValid = qpPreset !== null || qpManual !== "";

  const meterAwalNum = typeof meterAwal === "number" ? meterAwal : 0;
  const meterAkhirNum = typeof meterAkhir === "number" ? meterAkhir : 0;
  const meterValid = typeof meterAwal === "number" && typeof meterAkhir === "number" && meterAkhir >= meterAwal;
  const kalkulasi = meterValid ? hitungTagihan(meterAwalNum, meterAkhirNum, settings) : null;

  const bulanLabel = `${MONTHS[activeBulan - 1]} ${activeTahun}`;

  const handleSelectMember = useCallback(async (member: Member) => {
    // Lapis pertahanan kedua — meski MemberSelector sudah difilter, cek ulang
    // di sini supaya tidak ada jalur lain yang bisa memilih member yang belum
    // terdaftar pada bulan aktif ini.
    if (!isMemberTerdaftarSaatPeriode(member, activeBulan, activeTahun)) {
      toast.error(`${member.nama} belum terdaftar pada ${bulanLabel}.`);
      return;
    }
    setSelectedMember(member);
    setMeterAwal(""); setMeterAkhir(""); setCatatan("");
    setMeterAwalAuto(false); setSudahAda(null); setSavedResult(null);
    setLastMeterVal(null);
    setQpPreset(null); setQpManual("");
    setStatusEntry(modePembayaran === "global_tagihan" ? "belum" : "lunas"); // reset ke default tiap pilih member baru

    const existing = tagihan.find((t) => t.memberId === member.id);
    setSudahAda(existing ?? null);
    setStep(2);

    if (existing) return;

    if (entryMode === "meter") {
      setLoadingMeter(true);
      try {
        const lastMeter = member.id ? await getLastMeter(member.id, activeBulan, activeTahun) : null;
        setLastMeterVal(lastMeter);
        if (lastMeter !== null) { setMeterAwal(lastMeter); setMeterAwalAuto(true); }
        else { setMeterAwal(member.meterAwalPertama ?? ""); setMeterAwalAuto(false); }
      } finally {
        setLoadingMeter(false);
        setTimeout(() => meterAkhirRef.current?.focus(), 100);
      }
    } else {
      setTimeout(() => qpManualRef.current?.focus(), 100);
    }
  }, [activeBulan, activeTahun, entryMode, tagihan, modePembayaran, bulanLabel]);

  const handleSimpan = useCallback(async () => {
    if (!selectedMember?.id) return;
    // Lapis pertahanan terakhir sebelum data tersimpan permanen ke Firestore —
    // pastikan pelanggan sudah terdaftar pada bulan aktif ini.
    if (!isMemberTerdaftarSaatPeriode(selectedMember, activeBulan, activeTahun)) {
      toast.error(`${selectedMember.nama} belum terdaftar pada ${bulanLabel}. Entry dibatalkan.`);
      return;
    }
    const isQp = entryMode === "quickpay";
    const totalFinal = isQp ? qpNominal : (kalkulasi?.total ?? 0);
    if (isQp && !qpValid) { toast.error("Pilih nominal atau ketik 0 untuk pelanggan baru"); return; }
    if (!isQp && !meterValid) return;
    if (isLocked) { toast.error("Aplikasi sedang dikunci"); return; }

    // Hanya admin yang bisa catat tagihan (belum bayar)
    const statusFinal: "lunas" | "belum" = (!isAdmin && statusEntry === "belum") ? "lunas" : statusEntry;

    const nominalLabel = isQp
      ? (qpIsZero ? "Rp 0 (pelanggan baru)" : formatRp(totalFinal))
      : formatRp(totalFinal);

    const konfirmasiJudul = statusFinal === "lunas"
      ? "Konfirmasi — Langsung Lunas"
      : "Konfirmasi — Catat Tagihan";

    // Label status dokumen yang akan tercatat mengikuti matriks (sebelum batas = DITAGIH, lewat batas = MENUNGGAK).
    const { bulan: bulanKini, tahun: tahunKini } = getBulanTahunAktif();
    const statusCatat = getStatusTampil("belum", true, getFasePeriodeTagihan(activeBulan, activeTahun, bulanKini, tahunKini)).label.toUpperCase();

    const konfirmasiPesan = statusFinal === "lunas"
      ? `Catat pembayaran LUNAS:\n\nPelanggan: ${selectedMember.nama}\nTotal: ${nominalLabel}\nBulan: ${bulanLabel}\n\nTagihan akan disimpan dengan status LUNAS.`
      : `Catat tagihan BELUM BAYAR:\n\nPelanggan: ${selectedMember.nama}\nTotal: ${nominalLabel}\nBulan: ${bulanLabel}\n\nStatus: ${statusCatat} — tandai lunas saat warga membayar.`;

    const hargaHistoryId = await getLatestHargaHistoryId() ?? "default";
    showConfirm(konfirmasiJudul, konfirmasiPesan,
      async () => {
        setSaving(true);
        try {
          await saveTagihan({
            memberId: selectedMember.id!, memberNama: selectedMember.nama,
            memberNomorSambungan: selectedMember.nomorSambungan,
            memberDusun: selectedMember.dusun, memberRT: selectedMember.rt,
            bulan: activeBulan, tahun: activeTahun,
            meterAwal: isQp ? 0 : meterAwalNum, meterAkhir: isQp ? 0 : meterAkhirNum,
            pemakaian: isQp ? 0 : (kalkulasi?.pemakaian ?? 0),
            hargaHistoryId,
            abonemenSnapshot: settings.abonemen, hargaBlok1Snapshot: settings.hargaBlok1,
            batasBlokSnapshot: settings.batasBlok, hargaBlok2Snapshot: settings.hargaBlok2,
            blokSnapshotList: isQp ? [] : (kalkulasi?.blokDetail ?? []),
            subtotalBlok1: isQp ? 0 : (kalkulasi?.subtotalBlok1 ?? 0),
            subtotalBlok2: isQp ? 0 : (kalkulasi?.subtotalBlok2 ?? 0),
            subtotalPemakaian: isQp ? totalFinal : (kalkulasi?.subtotalPemakaian ?? 0),
            total: totalFinal,
            status: statusFinal,
            tanggalBayar: statusFinal === "lunas" ? new Date() : null,
            entryOleh: userRole?.email ?? "",
            catatan: catatan + (isQp ? " [iuran rata]" : "") + (qpIsZero ? " [pelanggan baru]" : ""),
          });
          void catatLogAman(
            statusFinal === "lunas" ? "entry_bayar" : "entry_tagihan",
            `${isQp ? "Iuran rata" : "Meter"} ${selectedMember.nama} — ${bulanLabel} — ${nominalLabel} [${statusFinal === "lunas" ? "LUNAS" : "DITAGIH"}]`,
            userRole);
          toast.success(`${selectedMember.nama} — ${statusFinal === "lunas" ? "Entry lunas berhasil!" : "Tagihan berhasil dicatat!"}`);
          setSavedResult({
            nama: selectedMember.nama, total: totalFinal, status: statusFinal, isRata: isQp,
            meterAwal: meterAwalNum, meterAkhir: meterAkhirNum, pemakaian: kalkulasi?.pemakaian ?? 0,
          });
          setStep(3);
        } catch (err) {
          console.error(err); toast.error("Gagal menyimpan. Coba lagi.");
        } finally { setSaving(false); }
      });
  }, [selectedMember, entryMode, qpNominal, qpValid, qpIsZero, meterValid, kalkulasi,
    meterAwalNum, meterAkhirNum, activeBulan, activeTahun, bulanLabel, settings, catatan,
    userRole, showConfirm, isLocked, statusEntry, isAdmin]);

  const handleHapus = useCallback(async (t: Tagihan) => {
    if (!isAdmin || isLocked) return;
    // Setelah entry dihapus pelanggan kembali TANPA dokumen — labelnya mengikuti matriks status (fase sekarang).
    const { bulan: bulanKini, tahun: tahunKini } = getBulanTahunAktif();
    const sesudahHapus = getStatusTampil("belum", false, getFasePeriodeTagihan(activeBulan, activeTahun, bulanKini, tahunKini));
    const statusSesudahHapus = sesudahHapus.penanda ? `${sesudahHapus.label} (${sesudahHapus.penanda})` : sesudahHapus.label;
    showConfirm("Hapus Entry Bayar?",
      `Hapus entry ${t.memberNama} — ${formatRp(t.total)}?\nStatus akan kembali ke ${statusSesudahHapus}.\nAksi ini tidak bisa dibatalkan.`,
      async () => {
        try {
          await deleteTagihan(t.id!);
          void catatLogAman("hapus_entry",
            `Hapus entry: ${t.memberNama} — ${bulanLabel}`,
            userRole);
          toast.success(`Entry dihapus — status kembali ${statusSesudahHapus}`);
          setSudahAda(null); setStep(1); setSelectedMember(null); setSearch("");
        } catch { toast.error("Gagal menghapus"); }
      }, true);
  }, [isAdmin, isLocked, showConfirm, bulanLabel, userRole, activeBulan, activeTahun]);

  const handleTandaiLunasEntry = useCallback(async (t: Tagihan) => {
    if (!isAdmin || isLocked) return;
    showConfirm(
      "Tandai Lunas",
      `Konfirmasi pembayaran:\n\nPelanggan: ${t.memberNama}\nTagihan: ${formatRp(t.total)}\nBulan: ${bulanLabel}\n\nWarga sudah membayar?`,
      async () => {
        try {
          await updateTagihanStatus(t.id!, "lunas");
          void catatLogAman("tandai_lunas",
            `${t.memberNama} — ${bulanLabel} (${t.nomorTagihan || "manual"})`,
            userRole);
          toast.success(`${t.memberNama} — Tandai lunas berhasil!`);
          setSudahAda({ ...t, status: "lunas" });
        } catch { toast.error("Gagal memperbarui status."); }
      }
    );
  }, [isAdmin, isLocked, showConfirm, bulanLabel, userRole]);

  const handleReset = () => {
    setStep(1); setSelectedMember(null); setSearch("");
    setMeterAwal(""); setMeterAkhir(""); setCatatan("");
    setSudahAda(null); setSavedResult(null); setQpPreset(null); setQpManual("");
    setLastMeterVal(null);
  };


  // Hanya untuk tampilan bar simpan; handleSimpan tetap menghitung totalFinal sendiri.
  const totalTampil = entryMode === "quickpay" ? qpNominal : (kalkulasi?.total ?? 0);
  // Fase periode tagihan bulan yang dibuka (v1.8.0) — SUMBER TUNGGAL status di halaman Entry (hanya label;
  // tidak memblokir apa pun: entry/bayar lebih awal sebelum periode tetap boleh).
  const { bulan: bulanSekarang, tahun: tahunSekarang } = getBulanTahunAktif();
  const fasePeriode = getFasePeriodeTagihan(activeBulan, activeTahun, bulanSekarang, tahunSekarang);
  // "Menunggak" = fase lewat-batas — ekuivalen isMenunggak(); invarian diuji (helpers.test.ts, T2).
  // Dipakai EntryAlreadyPaid & EntrySuccess agar label dokumen yang sudah ada tak menyimpang dari matriks.
  const menunggakBulanIni = fasePeriode === "lewat-batas";

  return (
    <div className="col-12 animate-fade-in-up">

      {/* Cara kerja — hanya di langkah pilih pelanggan */}
      {step === 1 && (
        <Banner tone="info">
          <strong>Cara kerja:</strong> Pilih pelanggan → Input nominal → Simpan. Entry bayar otomatis tercatat <strong>Lunas</strong>.
          Pelanggan yang belum dientry berstatus <strong>Perlu Dientry</strong> (nominal Rp 0) sampai Anda mengentry-nya.
        </Banner>
      )}

      {/* Mode entry — toggle hanya tampil jika mode per_pelanggan, selain itu info mode global */}
      {modeIsLocked ? (
        <Banner tone="info" icon={entryMode === "quickpay" ? Zap : Gauge}>
          Mode Global: <strong>{entryMode === "quickpay" ? "Iuran Rata" : "Meter Air"}</strong>{" "}
          <span style={{ opacity: 0.75 }}>(diatur di Pengaturan)</span>
        </Banner>
      ) : (
        <Segmented
          options={MODE_OPTIONS}
          value={entryMode}
          onChange={(k) => { setEntryMode(k); handleReset(); }}
          ariaLabel="Mode entry"
        />
      )}

      {/* Indikator langkah */}
      <div className="steps" role="img" aria-label={`Langkah ${step} dari 3`}>
        <i className="on" />
        <i className={step >= 2 ? "on" : undefined} />
        <i className={step >= 3 ? "on" : undefined} />
      </div>

      {/* STEP 1: Pilih Pelanggan */}
      {step === 1 && (
        <>
          {membersBelumTerdaftar > 0 && (
            <Banner tone="warn">
              {membersBelumTerdaftar} pelanggan belum terdaftar pada {bulanLabel}, tidak ditampilkan di sini.
            </Banner>
          )}
          <MemberSelector
            search={search}
            onSearchChange={setSearch}
            members={membersAktif}
            tagihan={tagihan}
            bulanLabel={bulanLabel}
            fase={fasePeriode}
            onSelect={handleSelectMember}
          />
        </>
      )}

      {/* STEP 2: Input */}
      {step === 2 && selectedMember && (
        <div className="col-12">
          {/* Info pelanggan terpilih */}
          <div className="card" style={{ padding: 14 }}>
            <div className="row-10" style={{ alignItems: "center" }}>
              <Avatar name={selectedMember.nama} size={44} />
              <div className="flex-min">
                <div style={{ fontWeight: 700, fontSize: 15, color: "var(--color-txt)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {selectedMember.nama}
                </div>
                <div className="label-sm" style={{ marginTop: 1 }}>
                  No. {selectedMember.nomorSambungan} · {selectedMember.dusun} RT {selectedMember.rt}
                </div>
              </div>
              <button
                className="btn-ghost"
                style={{ color: "var(--color-primary-text)", fontWeight: 700, flexShrink: 0 }}
                onClick={() => { setStep(1); setSelectedMember(null); setSudahAda(null); }}
              >
                <ChevronLeft size={15} /> Ganti
              </button>
            </div>
          </div>

          {/* #16b: Sudah ada entry → sub-komponen */}
          {sudahAda ? (
            <EntryAlreadyPaid
              sudahAda={sudahAda}
              isAdmin={isAdmin}
              menunggak={menunggakBulanIni}
              onHapus={handleHapus}
              onTandaiLunas={handleTandaiLunasEntry}
              onReset={handleReset}
            />
          ) : loadingMeter ? (
            <div className="card">
              <EmptyState icon={<RefreshCw size={30} className="spin-icon" />} title="Mengambil data meter..." />
            </div>
          ) : (
            <>
              {entryMode === "quickpay" && (
                <QuickPayForm
                  bulanLabel={bulanLabel}
                  qpPreset={qpPreset}
                  qpManual={qpManual}
                  qpNominal={qpNominal}
                  qpValid={qpValid}
                  qpIsZero={qpIsZero}
                  qpManualRef={qpManualRef}
                  onPresetChange={(v) => { setQpPreset(v); setQpManual(""); }}
                  onManualChange={(v) => { setQpManual(v); setQpPreset(null); }}
                />
              )}

              {entryMode === "meter" && (
                <MeterForm
                  bulanLabel={bulanLabel}
                  meterAwal={meterAwal}
                  meterAkhir={meterAkhir}
                  meterAwalAuto={meterAwalAuto}
                  lastMeter={lastMeterVal}
                  kalkulasi={kalkulasi}
                  settings={settings}
                  meterAkhirRef={meterAkhirRef}
                  onMeterAwalChange={(v) => { setMeterAwal(v); setMeterAwalAuto(false); }}
                  onMeterAkhirChange={setMeterAkhir}
                  onUseLastMeter={() => { if (lastMeterVal !== null) { setMeterAwal(lastMeterVal); setMeterAwalAuto(true); } }}
                />
              )}

              {/* Catatan */}
              <label className="fld">
                <span>Catatan (opsional)</span>
                <textarea className="input-field" rows={2}
                  placeholder="cth: bayar tunai, lewat transfer, dll" value={catatan}
                  onChange={(e) => setCatatan(e.target.value)} />
              </label>

              {/* Status Entry — per member (admin only) atau info global */}
              {statusIsLocked ? (
                <Banner tone="info">
                  {modePembayaran === "global_lunas" ? "Mode Global: semua entry langsung Lunas" : "Mode Global: semua entry dicatat sebagai Ditagih"}{" "}
                  <span style={{ opacity: 0.75 }}>(ubah di Pengaturan)</span>
                </Banner>
              ) : isAdmin ? (
                <div className="fld">
                  <span className="fld-label">Status pembayaran</span>
                  <Segmented
                    options={STATUS_OPTIONS}
                    value={statusEntry}
                    onChange={setStatusEntry}
                    ariaLabel="Status pembayaran"
                  />
                  <p className="label-sm" style={{ margin: 0, lineHeight: 1.5 }}>
                    {statusEntry === "lunas"
                      ? "Warga sudah membayar — tagihan langsung tercatat Lunas."
                      : "Tagihan dicatat dulu — tandai Lunas saat warga membayar."}
                  </p>
                </div>
              ) : (
                <p className="label-sm" style={{ margin: 0, lineHeight: 1.5 }}>
                  Entry oleh penagih otomatis tercatat <strong>Lunas</strong>.
                </p>
              )}

              {/* Bar simpan: total + tombol Simpan */}
              <div className="entry-bar">
                <div>
                  <small>Total</small>
                  <span className="total mono">{formatRp(totalTampil)}</span>
                </div>
                <button
                  className={`btn-primary${statusEntry === "belum" ? " btn-warn" : ""}`}
                  disabled={saving || (entryMode === "quickpay" ? !qpValid : !meterValid) || isLocked}
                  onClick={handleSimpan}
                >
                  {saving ? (
                    <><RefreshCw size={16} className="spin-icon" /> Menyimpan...</>
                  ) : (
                    <>
                      {statusEntry === "lunas" ? <CreditCard size={18} /> : <FileText size={18} />}
                      <span className="cta-label">
                        <span className="cta-main">Simpan</span>
                        <span className="cta-sub">{statusEntry === "lunas" ? "Langsung Lunas" : "Catat Tagihan"}</span>
                      </span>
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* STEP 3: Sukses → #16b sub-komponen */}
      {step === 3 && savedResult && (
        <EntrySuccess
          nama={savedResult.nama}
          bulanLabel={bulanLabel}
          total={savedResult.total}
          tier={getStatusTagihan(savedResult.status, menunggakBulanIni)}
          isRata={savedResult.isRata}
          meterAwal={savedResult.meterAwal}
          meterAkhir={savedResult.meterAkhir}
          pemakaian={savedResult.pemakaian}
          onReset={handleReset}
        />
      )}
    </div>
  );
}
