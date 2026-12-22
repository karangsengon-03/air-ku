"use client";

import { PESAN_TERKUNCI } from "@/lib/constants";
import { useState, useMemo } from "react";
import { Users, Plus } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { toast } from "@/lib/toast";
import { deleteMember, cekMemberPunyaTagihan, getTagihanByMember } from "@/lib/db";
import { catatLogAman } from "@/components/features/settings/logAktivitas";
import { Member, MemberStatus, Tagihan } from "@/types";
import MemberCard from "./MemberCard";
import MemberForm from "./MemberForm";
import MemberDetail from "./MemberDetail";
import MembersFilter from "./MembersFilter";
import MembersSort, { SortKey, SORT_LABELS } from "./MembersSort";
import SearchField from "@/components/ui/SearchField";
import FilterChips from "@/components/ui/FilterChips";
import EmptyState from "@/components/ui/EmptyState";

export default function MembersView() {
  const { members, settings, firebaseUser, userRole, showConfirm } = useAppStore();
  const isAdmin = userRole?.role === "admin";
  const isViewer = userRole?.role === "viewer";

  // Search & filter
  const [search, setSearch] = useState("");
  const [filterDusun, setFilterDusun] = useState("semua");
  const [filterStatus, setFilterStatus] = useState<"semua" | MemberStatus>("semua");
  const [sortKey, setSortKey] = useState<SortKey>("nomorSambungan");
  const [sortAsc, setSortAsc] = useState(true);
  const [showFilter, setShowFilter] = useState(false);

  // Modal tambah/edit
  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Member | null>(null);

  // Detail riwayat
  const [detailMember, setDetailMember] = useState<Member | null>(null);
  const [riwayatTagihan, setRiwayatTagihan] = useState<Tagihan[]>([]);
  const [loadingRiwayat, setLoadingRiwayat] = useState(false);

  const dusunList = useMemo(() => settings.dusunList || [], [settings.dusunList]);

  const filtered = useMemo(() => {
    let list = members.filter((m) => {
      if (filterStatus !== "semua" && m.status !== filterStatus) return false;
      if (filterDusun !== "semua" && m.dusun !== filterDusun) return false;
      if (search) {
        const q = search.toLowerCase();
        return (
          m.nama.toLowerCase().includes(q) ||
          m.nomorSambungan.toLowerCase().includes(q) ||
          (m.dusun || "").toLowerCase().includes(q) ||
          (m.rt || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
    list = [...list].sort((a, b) => {
      const va = (a[sortKey] || "").toString();
      const vb = (b[sortKey] || "").toString();
      const cmp = va.localeCompare(vb, "id", { numeric: true, sensitivity: "base" });
      return sortAsc ? cmp : -cmp;
    });
    return list;
  }, [members, search, filterDusun, filterStatus, sortKey, sortAsc]);

  const stats = useMemo(() => ({
    total: members.length,
    aktif: members.filter((m) => m.status === "aktif").length,
    nonaktif: members.filter((m) => m.status === "nonaktif").length,
    pindah: members.filter((m) => m.status === "pindah").length,
  }), [members]);

  const activeFilterCount = (filterStatus !== "semua" ? 1 : 0) + (filterDusun !== "semua" ? 1 : 0);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortAsc((v) => !v);
    else { setSortKey(key); setSortAsc(true); }
  }

  async function handleDelete(m: Member) {
    if (settings.globalLock) { toast.error(PESAN_TERKUNCI); return; }
    const punyaTagihan = await cekMemberPunyaTagihan(m.id!);
    if (punyaTagihan) {
      toast.error("Tidak bisa hapus — pelanggan memiliki riwayat tagihan. Ubah status menjadi Non-Aktif atau Pindah.");
      return;
    }
    showConfirm("Hapus Pelanggan",
      `Yakin hapus pelanggan "${m.nama}"? Tindakan ini tidak bisa dibatalkan.`,
      async () => {
        try {
          await deleteMember(m.id!);
          void catatLogAman("hapus_member",
            `Hapus pelanggan: ${m.nama} (${m.nomorSambungan})`,
            // SAFE: AppShell memastikan firebaseUser & userRole tidak null sebelum render komponen ini
            { email: firebaseUser!.email!, role: userRole!.role });
          toast.success("Pelanggan dihapus.");
        } catch { toast.error("Gagal menghapus pelanggan."); }
      }, true);
  }

  async function openDetail(m: Member) {
    setDetailMember(m); setLoadingRiwayat(true);
    try {
      const list = await getTagihanByMember(m.id!);
      setRiwayatTagihan(list);
    } catch { setRiwayatTagihan([]); }
    finally { setLoadingRiwayat(false); }
  }

  // Hitungan pada chip status — turunan dari stats (semua anggota); murni tampilan.
  const statusOptions: { key: "semua" | MemberStatus; label: string; count: number }[] = [
    { key: "semua", label: "Semua", count: stats.total },
    { key: "aktif", label: "Aktif", count: stats.aktif },
    { key: "nonaktif", label: "Non-Aktif", count: stats.nonaktif },
    { key: "pindah", label: "Pindah", count: stats.pindah },
  ];

  return (
    <>
    {/* Ruang bawah tambahan agar tombol melayang tidak menutupi kartu terakhir */}
    <div className={`col-12 animate-fade-in-up${isAdmin ? " has-fab" : ""}`}>

      {/* Ringkasan */}
      <div className="mem-top">
        <span className="label-sm">{stats.aktif} aktif · {stats.nonaktif + stats.pindah} tidak aktif</span>
      </div>

      {/* Pencarian */}
      <SearchField value={search} onChange={setSearch} placeholder="Cari nama, nomor, dusun, RT…" />

      {/* Filter status (dengan hitungan) */}
      <FilterChips options={statusOptions} value={filterStatus} onChange={setFilterStatus} ariaLabel="Filter status pelanggan" />

      {/* #16d: Chip dusun + urut → sub-komponen */}
      <MembersSort
        sortKey={sortKey}
        sortAsc={sortAsc}
        showFilter={showFilter}
        filterDusun={filterDusun}
        adaDusun={dusunList.length > 0}
        onToggleFilter={() => setShowFilter((v) => !v)}
        onToggleSort={toggleSort}
      />

      {/* Result count */}
      {(search || activeFilterCount > 0) && (
        <p className="label-sm" style={{ margin: 0 }}>
          Menampilkan {filtered.length} dari {members.length} pelanggan
          {sortKey && <span> · Urut: {SORT_LABELS[sortKey]} {sortAsc ? "A-Z" : "Z-A"}</span>}
        </p>
      )}

      {/* Member List */}
      {members.length === 0 ? (
        <EmptyState icon={<Users size={34} />} title="Belum ada pelanggan." />
      ) : filtered.length === 0 ? (
        <EmptyState icon={<Users size={34} />} title="Tidak ada pelanggan yang sesuai." description="Coba ubah kata kunci atau saring." />
      ) : (
        <div className="col-10">
          {filtered.map((m) => (
            <MemberCard
              key={m.id}
              member={m}
              isAdmin={isAdmin}
              isViewer={isViewer}
              onDetail={openDetail}
              onEdit={(m) => { if (settings.globalLock) { toast.error(PESAN_TERKUNCI); return; } setEditTarget(m); setModalOpen(true); }}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {/* #16d: Sheet saring dusun → sub-komponen */}
      {showFilter && (
        <MembersFilter
          filterDusun={filterDusun}
          dusunList={dusunList}
          activeFilterCount={activeFilterCount}
          onDusunChange={setFilterDusun}
          onReset={() => { setFilterStatus("semua"); setFilterDusun("semua"); }}
          onClose={() => setShowFilter(false)}
        />
      )}

      {/* Form Tambah / Edit */}
      {modalOpen && (
        <MemberForm
          editTarget={editTarget}
          onClose={() => { setModalOpen(false); setEditTarget(null); }}
        />
      )}

      {/* Sheet Detail Riwayat */}
      {detailMember && (
        <MemberDetail
          member={detailMember}
          riwayat={riwayatTagihan}
          loading={loadingRiwayat}
          onClose={() => setDetailMember(null)}
        />
      )}
    </div>

    {/* Tombol melayang tambah pelanggan — di luar kontainer beranimasi agar posisinya tetap terhadap layar */}
    {isAdmin && (
      <button
        type="button"
        className="fab"
        onClick={() => { if (settings.globalLock) { toast.error(PESAN_TERKUNCI); return; } setEditTarget(null); setModalOpen(true); }}
      >
        <Plus size={22} strokeWidth={2.5} aria-hidden="true" />Tambah
      </button>
    )}
    </>
  );
}
