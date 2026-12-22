"use client";
import { PESAN_TERKUNCI } from "@/lib/constants";
import { useState, useEffect } from "react";
import { Plus, Trash2, Edit2, History, Zap, Gauge } from "lucide-react";
import { toast } from "@/lib/toast";
import { formatRp, formatTanggal } from "@/lib/helpers";
import { updateSettings, saveHargaHistory, getHargaHistoryList } from "@/lib/db";
import { catatLogAman } from "@/components/features/settings/logAktivitas";
import { AppSettings, HargaHistory, UserRole, BlokTarif, TipeBlok, ModeTarif, ModePembayaran } from "@/types";
import Segmented from "@/components/ui/Segmented";
import EmptyState from "@/components/ui/EmptyState";
import ModalPortal from "@/components/ui/ModalPortal";
import SettingsSection from "./SettingsSection";

interface TarifSectionProps {
  settings: AppSettings;
  userRole: UserRole | null;
  showConfirm: (title: string, message: string, onConfirm: () => void, danger?: boolean) => void;
}

interface BlokEdit {
  batasAtas: string;
  harga: string;
  tipe: TipeBlok;
}

// Teks pilihan mode pembayaran entry (sama seperti zip) — dipakai tampilan ringkas dan form ubah.
const MODE_PEMBAYARAN_OPTS: { val: ModePembayaran; label: string; desc: string }[] = [
  { val: "per_member", label: "Per Member", desc: "Admin pilih Langsung Lunas atau Catat Tagihan tiap entry" },
  { val: "global_lunas", label: "Global — Langsung Lunas", desc: "Semua entry otomatis langsung Lunas" },
  { val: "global_tagihan", label: "Global — Catat Tagihan", desc: "Semua entry otomatis Ditagih, tandai lunas terpisah" },
];

export default function TarifSection({ settings, userRole, showConfirm }: TarifSectionProps) {
  const [editing, setEditing] = useState(false);
  const [abonemen, setAbonemen] = useState(String(settings.abonemen));
  const [catatan, setCatatan] = useState("");
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState<HargaHistory[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [modeTarif, setModeTarif] = useState<ModeTarif>(settings.modeTarif ?? "per_pelanggan");
  const [modeTarifGlobal, setModeTarifGlobal] = useState<"meter" | "rata">(settings.modeTarifGlobal ?? "meter");
  const [modePembayaran, setModePembayaran] = useState<ModePembayaran>(settings.modePembayaran ?? "per_member");

  const initBlok = (): BlokEdit[] => {
    const src = settings.blokTarif && settings.blokTarif.length > 0
      ? settings.blokTarif
      : [
          { batasAtas: settings.batasBlok, harga: settings.hargaBlok1, tipe: "per_m3" as TipeBlok },
          { batasAtas: null, harga: settings.hargaBlok2, tipe: "per_m3" as TipeBlok },
        ];
    return src.map((b) => ({
      batasAtas: b.batasAtas !== null ? String(b.batasAtas) : "",
      harga: String(b.harga),
      tipe: b.tipe ?? "per_m3",
    }));
  };

  const [bloks, setBloks] = useState<BlokEdit[]>(initBlok);

  useEffect(() => {
    if (!editing) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAbonemen(String(settings.abonemen));
      setBloks(initBlok());
      setModeTarif(settings.modeTarif ?? "per_pelanggan");
      setModeTarifGlobal(settings.modeTarifGlobal ?? "meter");
      setModePembayaran(settings.modePembayaran ?? "per_member");
    }
  }, [settings, editing]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateBlok = (idx: number, field: keyof BlokEdit, val: string) => {
    setBloks((prev) => prev.map((b, i) => i === idx ? { ...b, [field]: val } : b));
  };

  const tambahBlok = () => {
    setBloks((prev) => {
      const copy = [...prev];
      const prevBatas = copy.length >= 2 ? (parseInt(copy[copy.length - 2].batasAtas) || 0) : 0;
      if (!copy[copy.length - 1].batasAtas) {
        copy[copy.length - 1] = { ...copy[copy.length - 1], batasAtas: String(prevBatas + 10) };
      }
      copy.push({ batasAtas: "", harga: "", tipe: "per_m3" });
      return copy;
    });
  };

  const hapusBlok = (idx: number) => {
    setBloks((prev) => {
      if (prev.length <= 2) { toast.error("Minimal 2 blok tarif"); return prev; }
      const copy = prev.filter((_, i) => i !== idx);
      copy[copy.length - 1] = { ...copy[copy.length - 1], batasAtas: "" };
      return copy;
    });
  };

  const handleSave = () => {
    if (settings.globalLock) { toast.error(PESAN_TERKUNCI); return; }
    const a = parseInt(abonemen) || 0;
    if (a < 0) { toast.error("Abonemen tidak boleh negatif"); return; }
    for (let i = 0; i < bloks.length; i++) {
      const h = parseInt(bloks[i].harga) || 0;
      if (h <= 0) { toast.error(`Harga blok ${i + 1} harus lebih dari 0`); return; }
      if (i < bloks.length - 1) {
        const batas = parseInt(bloks[i].batasAtas) || 0;
        if (batas <= 0) { toast.error(`Batas atas blok ${i + 1} harus diisi`); return; }
        if (i > 0) {
          const prevBatas = parseInt(bloks[i - 1].batasAtas) || 0;
          if (batas <= prevBatas) { toast.error(`Batas blok ${i + 1} harus lebih besar dari blok ${i}`); return; }
        }
      }
    }
    const blokTarif: BlokTarif[] = bloks.map((b, i) => ({
      batasAtas: i === bloks.length - 1 ? null : (parseInt(b.batasAtas) || 0),
      harga: parseInt(b.harga) || 0,
      tipe: b.tipe,
    }));
    const h1 = blokTarif[0].harga;
    const batas = (blokTarif[0].batasAtas as number) || 10;
    const h2 = blokTarif[1]?.harga || 0;

    showConfirm("Simpan Tarif Baru",
      "Perubahan tarif TIDAK mempengaruhi tagihan lama. Tagihan baru akan menggunakan tarif ini.",
      async () => {
        setSaving(true);
        try {
          await updateSettings({
            abonemen: a, hargaBlok1: h1, batasBlok: batas, hargaBlok2: h2, blokTarif,
            modeTarif, modeTarifGlobal, modePembayaran,
          });
          await saveHargaHistory({
            abonemen: a, hargaBlok1: h1, batasBlok: batas, hargaBlok2: h2, blokTarif,
            catatan: catatan.trim() || `Perubahan tarif (${blokTarif.length} blok)`,
            diubahOleh: userRole?.email || "", tanggal: null,
          });
          const logDetail = blokTarif.map((b, i) => {
            const label = b.tipe === "flat" ? `Flat ${formatRp(b.harga)}` : `${formatRp(b.harga)}/m³`;
            return `blok${i + 1}=${label}${b.batasAtas !== null ? `(s/d ${b.batasAtas}m³)` : "(∞)"}`;
          }).join(", ");
          void catatLogAman("ubah_tarif",
            `Tarif diubah: abonemen=${formatRp(a)}, ${logDetail}, mode=${modeTarif}`,
            userRole);
          toast.success(`Tarif ${blokTarif.length} blok berhasil disimpan`);
          setEditing(false); setCatatan("");
        } catch { toast.error("Gagal menyimpan tarif"); }
        finally { setSaving(false); }
      }
    );
  };

  const loadHistory = async () => {
    if (showHistory) { setShowHistory(false); return; }
    setLoadingHistory(true);
    try { const list = await getHargaHistoryList(); setHistory(list); setShowHistory(true); }
    catch { toast.error("Gagal memuat riwayat tarif"); }
    finally { setLoadingHistory(false); }
  };

  const displayBlok = settings.blokTarif && settings.blokTarif.length > 0
    ? settings.blokTarif
    : [
        { batasAtas: settings.batasBlok, harga: settings.hargaBlok1, tipe: "per_m3" as TipeBlok },
        { batasAtas: null, harga: settings.hargaBlok2, tipe: "per_m3" as TipeBlok },
      ];

  const modeAktif = settings.modePembayaran ?? "per_member";
  const modeAktifOpt = MODE_PEMBAYARAN_OPTS.find((m) => m.val === modeAktif) ?? MODE_PEMBAYARAN_OPTS[0];

  return (
    <SettingsSection title="Tarif dan blok">
      {editing ? (
        <>
          <div className="card card-pad">
            <div className="fld">
              <label className="fld-label" htmlFor="tarif-abonemen">Abonemen (Rp/bulan)</label>
              <input id="tarif-abonemen" className="input-field mono" inputMode="numeric" value={abonemen}
                onChange={(e) => setAbonemen(e.target.value.replace(/\D/g, ""))} />
            </div>
          </div>

          {/* Blok Tarif */}
          <div className="mem-top">
            <div className="set-grp" style={{ padding: 0 }}>Blok Pemakaian</div>
            <button type="button" className="chip chip-tool" onClick={tambahBlok}>
              <Plus size={14} aria-hidden="true" /> Tambah Blok
            </button>
          </div>
          {bloks.map((blok, idx) => {
            const isLast = idx === bloks.length - 1;
            const prevBatas = idx > 0 ? (parseInt(bloks[idx - 1].batasAtas) || 0) : 0;
            return (
              <div key={idx} className="card card-pad col-12">
                <div className="mem-top">
                  <b style={{ fontSize: "var(--fs-md)", fontWeight: 800, color: "var(--color-txt)" }}>Blok {idx + 1}</b>
                  {idx >= 2 && (
                    <button type="button" className="ib-44 danger" aria-label={`Hapus blok ${idx + 1}`} onClick={() => hapusBlok(idx)}>
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  )}
                </div>

                {/* Range */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div className="fld">
                    <span className="fld-label">Dari (m³)</span>
                    <div className="input-field mono set-readonly">{idx === 0 ? "0" : String(prevBatas)}</div>
                  </div>
                  <div className="fld">
                    {isLast ? (
                      <>
                        <span className="fld-label">Sampai (∞)</span>
                        <div className="input-field mono set-readonly">∞</div>
                      </>
                    ) : (
                      <>
                        <label className="fld-label" htmlFor={`tarif-batas-${idx}`}>Sampai (m³)</label>
                        <input id={`tarif-batas-${idx}`} className="input-field mono" inputMode="numeric"
                          value={blok.batasAtas}
                          onChange={(e) => updateBlok(idx, "batasAtas", e.target.value.replace(/\D/g, ""))}
                          placeholder="cth: 10" />
                      </>
                    )}
                  </div>
                </div>

                {/* Tipe tarif toggle */}
                <div className="fld">
                  <span className="fld-label">Tipe Tarif</span>
                  <Segmented<TipeBlok>
                    ariaLabel={`Tipe tarif blok ${idx + 1}`}
                    value={blok.tipe}
                    onChange={(t) => updateBlok(idx, "tipe", t)}
                    options={[
                      { key: "per_m3", label: "Per m³", icon: <Gauge size={14} aria-hidden="true" /> },
                      { key: "flat", label: "Flat/Tetap", icon: <Zap size={14} aria-hidden="true" /> },
                    ]}
                  />
                </div>

                {/* Harga */}
                <div className="fld">
                  <label className="fld-label" htmlFor={`tarif-harga-${idx}`}>
                    {blok.tipe === "flat" ? "Harga Flat (Rp/bulan)" : "Harga (Rp/m³)"}
                  </label>
                  <input id={`tarif-harga-${idx}`} className="input-field mono" inputMode="numeric" value={blok.harga}
                    onChange={(e) => updateBlok(idx, "harga", e.target.value.replace(/\D/g, ""))}
                    placeholder={blok.tipe === "flat" ? "cth: 25000" : "cth: 3000"} />
                </div>
              </div>
            );
          })}

          {/* Mode Tarif Entry */}
          <div className="card card-pad col-12">
            <div className="fld">
              <span className="fld-label">Mode Entry Tarif</span>
              <Segmented<ModeTarif>
                ariaLabel="Mode entry tarif"
                value={modeTarif}
                onChange={setModeTarif}
                options={[
                  { key: "per_pelanggan", label: "Per Pelanggan" },
                  { key: "global", label: "Global per Bulan" },
                ]}
              />
              <p style={{ margin: 0, fontSize: "var(--fs-sm)", color: "var(--color-txt2)", lineHeight: 1.5 }}>
                {modeTarif === "per_pelanggan"
                  ? "Admin/penagih pilih mode Iuran Rata atau Meter Air per pelanggan saat entry."
                  : "Semua entry bulan ini mengikuti mode yang dipilih di bawah."}
              </p>
            </div>

            {/* Mode global (hanya tampil jika mode = global) */}
            {modeTarif === "global" && (
              <div className="fld">
                <span className="fld-label">Mode Global Bulan Ini</span>
                <Segmented<"rata" | "meter">
                  ariaLabel="Mode global bulan ini"
                  value={modeTarifGlobal}
                  onChange={setModeTarifGlobal}
                  options={[
                    { key: "rata", label: "Iuran Rata", icon: <Zap size={14} aria-hidden="true" /> },
                    { key: "meter", label: "Meter Air", icon: <Gauge size={14} aria-hidden="true" /> },
                  ]}
                />
              </div>
            )}
          </div>

          {/* Mode Pembayaran */}
          <div className="set-grp">Mode Pembayaran Entry</div>
          <div className="col-10" role="group" aria-label="Mode pembayaran entry">
            {MODE_PEMBAYARAN_OPTS.map((m) => {
              const on = modePembayaran === m.val;
              return (
                <button key={m.val} type="button" className={`opt${on ? " on" : ""}`} aria-pressed={on} onClick={() => setModePembayaran(m.val)}>
                  <span className="rd" aria-hidden="true" />
                  <span style={{ flex: 1, minWidth: 0 }}><b>{m.label}</b><small>{m.desc}</small></span>
                </button>
              );
            })}
          </div>

          <div className="card card-pad">
            <div className="fld">
              <label className="fld-label" htmlFor="tarif-catatan">Catatan Perubahan (opsional)</label>
              <input id="tarif-catatan" className="input-field" placeholder="cth: penyesuaian tarif 2026" value={catatan} onChange={(e) => setCatatan(e.target.value)} />
            </div>
          </div>

          <div className="entry-bar">
            <button className="btn-secondary" style={{ flex: 1, height: 56 }} onClick={() => setEditing(false)} disabled={saving}>Batal</button>
            <button className="btn-primary" style={{ flex: 2 }} onClick={handleSave} disabled={saving}>
              {saving ? "Menyimpan..." : "Simpan Tarif"}
            </button>
          </div>
        </>
      ) : (
        <>
          {/* Tarif aktif */}
          <div className="card hero-set">
            <div style={{ fontSize: "var(--fs-xs)", color: "#fff" }}>Abonemen/bulan</div>
            <div className="mono" style={{ fontSize: "var(--fs-2xl)", fontWeight: 700, letterSpacing: "-.8px", margin: "4px 0 12px", lineHeight: 1.05 }}>
              {formatRp(settings.abonemen)}
            </div>
            <span className="hero-pill">Tarif Aktif · {displayBlok.length} Blok</span>
          </div>

          <div className="card">
            {displayBlok.map((blok, idx) => {
              const prevBatas = idx > 0 ? (displayBlok[idx - 1].batasAtas as number) : 0;
              const rangeLabel = blok.batasAtas !== null ? `${prevBatas}–${blok.batasAtas} m³` : `> ${prevBatas} m³`;
              const tipe = blok.tipe ?? "per_m3";
              return (
                <div key={idx} className="list-row set-static">
                  <span className="set-txt">
                    <b>
                      Blok {idx + 1}{" "}
                      <span className={`set-tag${tipe === "flat" ? " flat" : ""}`} style={{ marginLeft: 4 }}>{tipe === "flat" ? "Flat" : "Per m³"}</span>
                    </b>
                    <small>{rangeLabel}</small>
                  </span>
                  <b className="mono" style={{ fontSize: "var(--fs-sm)", fontWeight: 700, color: "var(--color-txt)" }}>
                    {formatRp(blok.harga)}{tipe === "flat" ? "/bulan" : "/m³"}
                  </b>
                </div>
              );
            })}
          </div>

          {/* Mode tarif display */}
          <div className="set-grp">Mode Entry</div>
          <div className="card">
            <div className="list-row set-static">
              <span className="set-txt">
                <b>
                  {settings.modeTarif === "global"
                    ? `Global (${settings.modeTarifGlobal === "meter" ? "Meter Air" : "Iuran Rata"})`
                    : "Per Pelanggan"}
                </b>
                <small>
                  {settings.modeTarif === "global"
                    ? "Semua entry mengikuti mode global ini."
                    : "Admin/penagih pilih mode Iuran Rata atau Meter Air per pelanggan saat entry."}
                </small>
              </span>
            </div>
          </div>

          <div className="set-grp">Mode Pembayaran Entry</div>
          <div className="card">
            <div className="list-row set-static">
              <span className="set-txt"><b>{modeAktifOpt.label}</b><small>{modeAktifOpt.desc}</small></span>
            </div>
          </div>

          <div className="row-10">
            <button className="btn-secondary" style={{ flex: 1 }} onClick={loadHistory} disabled={loadingHistory} aria-label="Lihat riwayat perubahan tarif">
              <History size={16} aria-hidden="true" />
              {loadingHistory ? "Memuat..." : "Riwayat"}
            </button>
            <button className="btn-primary" style={{ flex: 1 }} onClick={() => setEditing(true)}>
              <Edit2 size={16} aria-hidden="true" /> Ubah Tarif
            </button>
          </div>
        </>
      )}

      {/* Riwayat perubahan tarif (bottom-sheet) */}
      {showHistory && (
        <ModalPortal>
          <div className="bottom-sheet" onClick={() => setShowHistory(false)}>
            <div className="bottom-sheet-content" role="dialog" aria-modal="true" aria-labelledby="tarif-riwayat-title" onClick={(e) => e.stopPropagation()}>
              <div className="sheet-grab" aria-hidden="true" />
              <h3 id="tarif-riwayat-title" style={{ margin: "0 2px 12px", fontSize: "var(--fs-lg)", fontWeight: 800, letterSpacing: "-0.4px", color: "var(--color-txt)" }}>
                Riwayat Perubahan Tarif
              </h3>
              {history.length === 0 ? (
                <div className="card">
                  <EmptyState icon={<History size={24} aria-hidden="true" />} title="Belum ada riwayat perubahan." />
                </div>
              ) : (
                <div className="card" style={{ overflow: "hidden" }}>
                  {history.map((h, i) => (
                    <div key={h.id || i} className="tg-row">
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginBottom: 4 }}>
                        <span style={{ fontSize: "var(--fs-sm)", fontWeight: 700, color: "var(--color-txt)" }}>{formatTanggal(h.tanggal)}</span>
                        <span style={{ fontSize: "var(--fs-sm)", color: "var(--color-txt2)", textAlign: "right", overflowWrap: "anywhere" }}>{h.diubahOleh}</span>
                      </div>
                      {h.blokTarif && h.blokTarif.length > 0 ? (
                        h.blokTarif.map((b, bi) => {
                          const prevB = bi > 0 ? h.blokTarif![bi - 1].batasAtas : 0;
                          const tipe = b.tipe ?? "per_m3";
                          return (
                            <div key={bi} className="mono" style={{ fontSize: "var(--fs-sm)", color: "var(--color-txt2)" }}>
                              Blok {bi + 1} [{tipe === "flat" ? "Flat" : "Per m³"}]: {formatRp(b.harga)}{tipe === "flat" ? "/bln" : "/m³"} {b.batasAtas !== null ? `(${prevB}–${b.batasAtas}m³)` : `(>${prevB}m³)`}
                            </div>
                          );
                        })
                      ) : (
                        <>
                          <div className="mono" style={{ fontSize: "var(--fs-sm)", color: "var(--color-txt)" }}>Abonemen: {formatRp(h.abonemen)} · Blok1: {formatRp(h.hargaBlok1)}/m³</div>
                          <div className="mono" style={{ fontSize: "var(--fs-sm)", color: "var(--color-txt2)" }}>Batas: {h.batasBlok}m³ · Blok2: {formatRp(h.hargaBlok2)}/m³</div>
                        </>
                      )}
                      {h.catatan && <div style={{ fontSize: "var(--fs-sm)", color: "var(--color-txt2)", marginTop: 4, fontStyle: "italic" }}>{h.catatan}</div>}
                    </div>
                  ))}
                </div>
              )}
              <button type="button" className="btn-primary" style={{ marginTop: 16 }} onClick={() => setShowHistory(false)}>Tutup</button>
            </div>
          </div>
        </ModalPortal>
      )}
    </SettingsSection>
  );
}
