"use client";

import { toast } from "@/lib/toast";
import { useState, useEffect, useMemo } from "react";
import { Info, RefreshCw, ScrollText, SlidersHorizontal, X } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { listenActivityLog, pruneOldActivityLogs } from "@/lib/db";
import { ActivityLog } from "@/types";
import SearchField from "@/components/ui/SearchField";
import EmptyState from "@/components/ui/EmptyState";
import Banner from "@/components/ui/Banner";
import LogItem, { getActionMeta, getDateString, groupLogsByDay, isActionUsang } from "./LogItem";

export default function LogView() {
  const { firebaseUser, userRole } = useAppStore();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);

  // Auto-hapus log > 30 hari (admin only, background). Kegagalan di-log ke
  // console (bukan toast — ini proses latar belakang, tidak perlu mengganggu
  // pengalaman admin), supaya kalau suatu saat gagal lagi (mis. rules
  // berubah), ada jejak untuk didiagnosis lewat DevTools alih-alih ditelan
  // diam-diam seperti sebelumnya.
  useEffect(() => {
    if (userRole?.role !== "admin") return;
    pruneOldActivityLogs().catch((err) => {
      console.error("Gagal auto-hapus log lama:", err);
    });
  }, [userRole]);

  const [search, setSearch] = useState("");
  const [filterAction, setFilterAction] = useState("semua");
  const [filterTanggal, setFilterTanggal] = useState("");
  const [showFilter, setShowFilter] = useState(false);

  // Listener menampilkan maksimal 500 log terbaru sekaligus di layar (batas
  // TAMPILAN untuk performa render, bukan batas penghapusan/retensi — data di
  // database tetap disimpan sesuai aturan usia 30 hari di pruneOldActivityLogs,
  // terlepas dari berapa yang ditampilkan di sini).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    const unsub = listenActivityLog((data) => {
      setLogs(data);
      setLoading(false);
    }, 500, () => {
      setLoading(false);
      toast.error("Gagal memuat log aktivitas.");
    });
    return unsub;
  }, []);

  const actionTypes = useMemo(() => {
    // v1.8.1 (P4): aksi usang (mis. ubah_mode_tunggakan) tidak ditawarkan di filter; entrinya tetap tampil di daftar.
    const set = new Set(logs.map((l) => l.action).filter((a) => !isActionUsang(a)));
    return Array.from(set).sort();
  }, [logs]);

  const filtered = useMemo(() => {
    return logs.filter((l) => {
      if (filterAction !== "semua" && l.action !== filterAction) return false;
      if (filterTanggal) {
        const logDate = getDateString(l.ts);
        if (logDate !== filterTanggal) return false;
      }
      if (search) {
        const q = search.toLowerCase();
        return (
          l.detail.toLowerCase().includes(q) ||
          l.user.toLowerCase().includes(q) ||
          getActionMeta(l.action).label.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [logs, filterAction, filterTanggal, search]);

  // Tampilan saja: kelompokkan hasil filter per hari (Hari ini / Kemarin / tanggal).
  const groups = useMemo(() => groupLogsByDay(filtered), [filtered]);

  function clearFilter() {
    setFilterAction("semua");
    setFilterTanggal("");
    setSearch("");
  }

  const hasActiveFilter = filterAction !== "semua" || filterTanggal || search;

  return (
    <div className="col-12 animate-fade-in-up">

      {/* Summary */}
      <div className="card card-pad" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div>
          <div className="section-label">Log Tersimpan</div>
          <div className="mono" style={{ fontSize: "var(--fs-xl)", fontWeight: 700, color: "var(--color-primary-text)" }}>
            {logs.length} aktivitas
          </div>
          <div style={{ fontSize: "var(--fs-sm)", color: "var(--color-txt3)", marginTop: 2 }}>
            Auto-hapus setelah 30 hari
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div className="section-label" style={{ justifyContent: "flex-end" }}>Ditampilkan</div>
          <div className="mono" style={{ fontSize: "var(--fs-xl)", fontWeight: 700 }}>
            {filtered.length}
          </div>
        </div>
      </div>

      {/* Search + Filter toggle */}
      <div style={{ display: "flex", gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <SearchField value={search} onChange={setSearch} placeholder="Cari detail, nama user…" />
        </div>
        <button
          type="button"
          className={`log-tog${hasActiveFilter || showFilter ? " on" : ""}`}
          onClick={() => setShowFilter(!showFilter)}
          aria-label={showFilter ? "Sembunyikan filter" : "Tampilkan filter"}
          aria-expanded={showFilter}
        >
          <SlidersHorizontal size={18} aria-hidden="true" />
        </button>
      </div>

      {/* Filter Panel */}
      {showFilter && (
        <div className="card card-pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="fld">
            <label htmlFor="log-tanggal" className="fld-label">Tanggal</label>
            <input
              id="log-tanggal"
              className="input-field"
              type="date"
              value={filterTanggal}
              onChange={(e) => setFilterTanggal(e.target.value)}
            />
          </div>

          {actionTypes.length > 0 && (
            <div className="fld">
              <label htmlFor="log-aksi" className="fld-label">Jenis Aksi</label>
              <select
                id="log-aksi"
                className="input-field"
                value={filterAction}
                onChange={(e) => setFilterAction(e.target.value)}
                style={{ cursor: "pointer" }}
              >
                <option value="semua">Semua Jenis</option>
                {actionTypes.map((a) => (
                  <option key={a} value={a}>{getActionMeta(a).label}</option>
                ))}
              </select>
            </div>
          )}

          {hasActiveFilter && (
            <button type="button" className="btn-secondary btn-sm" style={{ alignSelf: "flex-start", width: "auto" }} onClick={clearFilter}>
              <X size={14} aria-hidden="true" /> Reset Filter
            </button>
          )}
        </div>
      )}

      {/* Log List */}
      {loading ? (
        <div className="card" style={{ textAlign: "center", padding: 40, color: "var(--color-txt3)", fontSize: "var(--fs-sm)" }}>
          <RefreshCw size={24} aria-hidden="true" style={{ margin: "0 auto 12px", opacity: 0.5 }} />
          Memuat log…
        </div>
      ) : logs.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<ScrollText size={34} aria-hidden="true" />}
            title="Belum ada log"
            description="Belum ada aktivitas tercatat."
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<ScrollText size={34} aria-hidden="true" />}
            title="Tidak ada log"
            description="Tidak ada log sesuai filter."
          />
          {hasActiveFilter && (
            <div style={{ textAlign: "center", padding: "0 16px 24px" }}>
              <button type="button" className="btn-secondary btn-sm" style={{ width: "auto" }} onClick={clearFilter}>
                Reset filter
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="col-12">
          {groups.map((g) => (
            <div key={g.key}>
              <div className="log-day">{g.label}</div>
              <div className="card">
                {g.items.map(({ log, index }) => (
                  <LogItem
                    key={log.id || index}
                    log={log}
                    index={index}
                    currentUserEmail={firebaseUser?.email ?? undefined}
                  />
                ))}
              </div>
            </div>
          ))}

          {logs.length >= 500 && (
            <Banner tone="info" icon={Info}>
              Menampilkan 500 log terbaru. Semua log tetap tersimpan di database sampai berusia 30 hari.
            </Banner>
          )}
        </div>
      )}
    </div>
  );
}
