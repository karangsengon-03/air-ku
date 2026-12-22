"use client";

import { PESAN_TERKUNCI } from "@/lib/constants";
import { useState, useEffect, useMemo } from "react";
import { Banknote, Plus, Trash2, Wallet } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { toast } from "@/lib/toast";
import { listenOperasional, deleteOperasional } from "@/lib/db";
import { catatLogAman } from "@/components/features/settings/logAktivitas";
import { formatRp, formatTanggal } from "@/lib/helpers";
import { Operasional } from "@/types";
import { MONTHS } from "@/lib/constants";
import EmptyState from "@/components/ui/EmptyState";
import OperasionalForm from "./OperasionalForm";
import { hitungPendapatanLunas, hitungPersenDariPendapatan } from "./persenPendapatan";

export default function OperasionalView() {
  const { activeBulan, activeTahun, tagihan, firebaseUser, userRole, showConfirm, settings } = useAppStore();
  const isAdmin = userRole?.role === "admin";

  const [list, setList] = useState<Operasional[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const total = useMemo(() => list.reduce((s, o) => s + (o.nominal || 0), 0), [list]);

  // v1.8.0 (poin 7): navigasi bulan HANYA lewat pemilih global di Header; halaman ini menampilkan label periode.
  const bulanLabel = `${MONTHS[activeBulan - 1]} ${activeTahun}`;
  // v1.8.0 (poin 12): persen pengeluaran dari pendapatan bulan aktif (tagihan lunas di store; tanpa query baru).
  const persenDariPendapatan = useMemo(
    () => hitungPersenDariPendapatan(total, hitungPendapatanLunas(tagihan)),
    [total, tagihan]
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    const unsub = listenOperasional(activeBulan, activeTahun, (data) => {
      setList(data);
      setLoading(false);
    }, () => {
      setLoading(false);
      toast.error("Gagal memuat pengeluaran.");
    });
    return unsub;
  }, [activeBulan, activeTahun]);

  function handleDelete(o: Operasional) {
    if (settings?.globalLock) { toast.error(PESAN_TERKUNCI); return; }
    showConfirm(
      "Hapus Pengeluaran",
      `Yakin hapus "${o.label}" sebesar ${formatRp(o.nominal)}?`,
      async () => {
        try {
          await deleteOperasional(o.id!);
          void catatLogAman(
            "hapus_operasional",
            `Hapus pengeluaran: ${o.label} — ${formatRp(o.nominal)}`,
            // SAFE: AppShell memastikan firebaseUser & userRole tidak null sebelum render komponen ini
            { email: firebaseUser!.email!, role: userRole!.role }
          );
          toast.success("Pengeluaran dihapus.");
        } catch {
          toast.error("Gagal menghapus.");
        }
      },
      true
    );
  }

  return (
    <div className="col-12 animate-fade-in-up">

      {/* Summary Card (hero) */}
      <div className="card hero-ops">
        <div style={{ fontSize: "var(--fs-xs)", color: "#fff" }}>Total Pengeluaran — {bulanLabel}</div>
        <div className="mono" style={{ fontSize: "var(--fs-2xl)", fontWeight: 700, letterSpacing: "-1px", margin: "4px 0 14px", lineHeight: 1.05 }}>
          {formatRp(total)}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <span className="hero-pill">{loading ? "Memuat…" : `${list.length} pengeluaran`}</span>
          {!loading && persenDariPendapatan !== null && (
            <span className="hero-pill">{persenDariPendapatan}% dari pendapatan</span>
          )}
        </div>
      </div>

      {/* Tombol Tambah */}
      {isAdmin && (
        <button
          className="btn-primary"
          style={{ width: "100%" }}
          onClick={() => { if (settings?.globalLock) { toast.error(PESAN_TERKUNCI); return; } setShowForm(true); }}
        >
          <Plus size={18} /> Catat Pengeluaran
        </button>
      )}

      {/* List */}
      {loading ? (
        <div className="card" style={{ padding: 36, textAlign: "center", color: "var(--color-txt3)", fontSize: "var(--fs-sm)" }}>Memuat…</div>
      ) : list.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<Wallet size={34} aria-hidden="true" />}
            title="Belum ada pengeluaran"
            description="Belum ada pengeluaran dicatat bulan ini."
          />
        </div>
      ) : (
        <div className="card">
          {list.map((o) => (
            <div key={o.id} className="list-row set-static">
              <span className="set-chip t-amber"><Banknote size={17} aria-hidden="true" /></span>
              <div className="set-txt">
                <b>{o.label}</b>
                <small>
                  {formatTanggal(o.tanggal)}
                  {o.dicatatOleh && <> · {o.dicatatOleh.split("@")[0]}</>}
                </small>
              </div>
              <div className="mono ops-amt">
                {formatRp(o.nominal)}
              </div>
              {isAdmin && (
                <button
                  type="button"
                  className="ib-44 danger"
                  onClick={() => handleDelete(o)}
                  aria-label={`Hapus pengeluaran ${o.label}`}
                >
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modal Form */}
      {showForm && (
        <OperasionalForm onClose={() => setShowForm(false)} />
      )}
    </div>
  );
}
