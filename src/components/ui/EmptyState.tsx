import type { ReactNode } from "react";

// Keadaan kosong bergaya prototipe (kotak ikon gradasi + judul + deskripsi opsional).
export default function EmptyState({ icon, title, description }: { icon: ReactNode; title: string; description?: string }) {
  return (
    <div className="empty-box">
      <div className="empty-box-icon">{icon}</div>
      <b>{title}</b>
      {description && <small>{description}</small>}
    </div>
  );
}
