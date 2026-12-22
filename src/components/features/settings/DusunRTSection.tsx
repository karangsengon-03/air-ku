"use client";
import { PESAN_TERKUNCI } from "@/lib/constants";
import React from "react";
import { MapPin, Plus, Edit2, Trash2, ChevronDown, ChevronUp, X } from "lucide-react";
import { updateSettings } from "@/lib/db";
import { AppSettings } from "@/types";
import { useAppStore } from "@/store/useAppStore";
import SettingsSection from "./SettingsSection";
import { catatLogAman, detailDusunRT, type AksiDusunRT } from "./logAktivitas";
import { toast } from "@/lib/toast";
import ModalPortal from "@/components/ui/ModalPortal";
import EmptyState from "@/components/ui/EmptyState";

// ── ModalInput (bottom-sheet; logika simpan/batal sama seperti modal lama)
function ModalInput({
  title, placeholder, initialValue = "", onSave, onClose,
}: {
  title: string; placeholder: string; initialValue?: string;
  onSave: (val: string) => void; onClose: () => void;
}) {
  const [val, setVal] = React.useState(initialValue);
  const handleSave = () => { const t = val.trim(); if (!t) return; onSave(t); };
  return (
    <ModalPortal>
      <div className="bottom-sheet" onClick={onClose}>
        <div
          className="bottom-sheet-content"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dusun-modal-title"
          onClick={(e) => e.stopPropagation()}
          style={{ display: "flex", flexDirection: "column", gap: 16 }}
        >
          <div className="sheet-grab" aria-hidden="true" style={{ marginBottom: 0 }} />
          <h3 id="dusun-modal-title" style={{ margin: "0 2px", fontSize: "var(--fs-lg)", fontWeight: 800, letterSpacing: "-0.4px", color: "var(--color-txt)" }}>{title}</h3>
          <input
            className="input-field" type="text" inputMode="text" autoComplete="off" aria-label={title}
            placeholder={placeholder} value={val} onChange={(e) => setVal(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") handleSave(); if (e.key === "Escape") onClose(); }}
            autoFocus style={{ fontSize: "var(--fs-md)" }}
          />
          <div className="row-10">
            <button className="btn-secondary" style={{ flex: 1 }} onClick={onClose}>Batal</button>
            <button className="btn-primary" style={{ flex: 2 }} onClick={handleSave} disabled={!val.trim()}>Simpan</button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

interface DusunRTSectionProps {
  settings: AppSettings;
  showConfirm: (title: string, message: string, onConfirm: () => void, danger?: boolean) => void;
}

export default function DusunRTSection({ settings, showConfirm }: DusunRTSectionProps) {
  const { userRole } = useAppStore();
  const [modal, setModal] = React.useState<{
    type: "tambah-dusun" | "edit-dusun" | "tambah-rt" | null;
    dusun?: string; initialValue?: string;
  }>({ type: null });
  const [expandedDusun, setExpandedDusun] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const dusunList = settings.dusunList || [];
  const rtPerDusun = settings.rtPerDusun || {};

  // Mengembalikan true bila tersimpan (dipakai agar log HANYA dicatat untuk perubahan yang berhasil).
  const save = async (data: Partial<typeof settings>): Promise<boolean> => {
    if (settings.globalLock) { toast.error(PESAN_TERKUNCI); return false; }
    setSaving(true);
    try { await updateSettings(data); toast.success("Tersimpan"); return true; }
    catch { toast.error("Gagal menyimpan"); return false; }
    finally { setSaving(false); }
  };

  // v1.8.0 poin 8: catat ke Log Aktivitas (kegagalan log tidak menggagalkan perubahan dusun/RT).
  const catat = (aksi: AksiDusunRT) => { void catatLogAman("ubah_dusun_rt", detailDusunRT(aksi), userRole); };

  const closeModal = () => setModal({ type: null });

  const tambahDusun = async (name: string) => {
    if (dusunList.includes(name)) { toast.error("Nama dusun sudah ada"); return; }
    if (await save({ dusunList: [...dusunList, name].sort(), rtPerDusun: { ...rtPerDusun, [name]: [] } })) {
      catat({ jenis: "tambah-dusun", dusun: name });
    }
    closeModal();
  };

  const editDusun = async (oldName: string, newName: string) => {
    if (newName === oldName) { closeModal(); return; }
    if (dusunList.includes(newName)) { toast.error("Nama dusun sudah ada"); return; }
    const newList = dusunList.map((d) => d === oldName ? newName : d).sort();
    const newRtPerDusun = { ...rtPerDusun };
    newRtPerDusun[newName] = newRtPerDusun[oldName] || [];
    delete newRtPerDusun[oldName];
    if (await save({ dusunList: newList, rtPerDusun: newRtPerDusun })) {
      catat({ jenis: "ubah-dusun", dari: oldName, ke: newName });
    }
    if (expandedDusun === oldName) setExpandedDusun(newName);
    closeModal();
  };

  const hapusDusun = (name: string) => {
    showConfirm("Hapus Dusun",
      `Hapus dusun "${name}" beserta semua RT-nya? Data pelanggan tidak terhapus.`,
      async () => {
        const newRtPerDusun = { ...rtPerDusun };
        delete newRtPerDusun[name];
        if (await save({ dusunList: dusunList.filter((d) => d !== name), rtPerDusun: newRtPerDusun })) {
          catat({ jenis: "hapus-dusun", dusun: name, jumlahRT: (rtPerDusun[name] || []).length });
        }
        if (expandedDusun === name) setExpandedDusun(null);
      }, true);
  };

  const tambahRT = async (dusun: string, rt: string) => {
    const current = rtPerDusun[dusun] || [];
    if (current.includes(rt)) { toast.error("RT sudah ada"); return; }
    const newList = [...current, rt].sort((a, b) => a.localeCompare(b, "id", { numeric: true }));
    if (await save({ rtPerDusun: { ...rtPerDusun, [dusun]: newList } })) {
      catat({ jenis: "tambah-rt", dusun, rt });
    }
    closeModal();
  };

  const hapusRT = (dusun: string, rt: string) => {
    showConfirm("Hapus RT", `Hapus ${rt} dari Dusun ${dusun}? Data pelanggan tidak terhapus.`, async () => {
      const newList = (rtPerDusun[dusun] || []).filter((r) => r !== rt);
      if (await save({ rtPerDusun: { ...rtPerDusun, [dusun]: newList } })) {
        catat({ jenis: "hapus-rt", dusun, rt });
      }
    }, true);
  };

  return (
    <>
      {modal.type === "tambah-dusun" && (
        <ModalInput title="Tambah Dusun Baru" placeholder="cth: Dusun Krajan, Dusun Timur..." onSave={tambahDusun} onClose={closeModal} />
      )}
      {modal.type === "edit-dusun" && modal.dusun && (
        <ModalInput title="Edit Nama Dusun" placeholder="Nama dusun baru..." initialValue={modal.initialValue || ""}
          onSave={(val) => editDusun(modal.dusun!, val)} onClose={closeModal} />
      )}
      {modal.type === "tambah-rt" && modal.dusun && (
        <ModalInput title={`Tambah RT — ${modal.dusun}`} placeholder="cth: 001, 002, RT 01..."
          onSave={(val) => tambahRT(modal.dusun!, val)} onClose={closeModal} />
      )}

      <SettingsSection title="Dusun dan RT">
        <button className="btn-primary" onClick={() => setModal({ type: "tambah-dusun" })} disabled={saving}>
          <Plus size={18} aria-hidden="true" /> Tambah Dusun Baru
        </button>

        {dusunList.length === 0 ? (
          <div className="card">
            <EmptyState icon={<MapPin size={24} aria-hidden="true" />} title="Belum ada dusun." description="Klik tombol di atas untuk menambah." />
          </div>
        ) : dusunList.map((dusun) => {
          const rtList = rtPerDusun[dusun] || [];
          const terbuka = expandedDusun === dusun;
          return (
            <div key={dusun} className="card" style={{ overflow: "hidden" }}>
              <div className="list-row set-static">
                <button
                  type="button"
                  className="set-expand"
                  aria-expanded={terbuka}
                  aria-label={`Dusun ${dusun}, ${rtList.length} RT`}
                  onClick={() => setExpandedDusun(terbuka ? null : dusun)}
                >
                  <span className="set-chip t-green"><MapPin size={17} aria-hidden="true" /></span>
                  <span className="set-txt"><b>{dusun}</b><small>{rtList.length} RT</small></span>
                  {terbuka
                    ? <ChevronUp size={16} className="set-chev" aria-hidden="true" />
                    : <ChevronDown size={16} className="set-chev" aria-hidden="true" />}
                </button>
                <button type="button" className="ib-44" aria-label={`Ubah nama dusun ${dusun}`}
                  onClick={() => setModal({ type: "edit-dusun", dusun, initialValue: dusun })}>
                  <Edit2 size={16} aria-hidden="true" />
                </button>
                <button type="button" className="ib-44 danger" aria-label={`Hapus dusun ${dusun}`} onClick={() => hapusDusun(dusun)}>
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>

              {terbuka && (
                <div className="set-rt-body">
                  {rtList.length === 0 ? (
                    <p style={{ margin: 0, fontSize: "var(--fs-sm)", color: "var(--color-txt2)", textAlign: "center" }}>Belum ada RT di dusun ini.</p>
                  ) : (
                    <div className="set-rt-wrap">
                      {rtList.map((rt) => (
                        <button key={rt} type="button" className="set-rt" aria-label={`Hapus ${rt} dari Dusun ${dusun}`} onClick={() => hapusRT(dusun, rt)}>
                          {rt}
                          <X size={14} aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  )}
                  <button className="btn-secondary btn-sm" style={{ width: "100%" }}
                    onClick={() => setModal({ type: "tambah-rt", dusun })} disabled={saving}>
                    <Plus size={15} aria-hidden="true" /> Tambah RT di {dusun}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </SettingsSection>
    </>
  );
}
