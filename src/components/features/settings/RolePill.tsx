import type { Role } from "@/types";

// Label peran sama dengan menu akun di Header.tsx (viewer = "Warga"). Hanya tampilan.
const ROLE_LABEL: Record<Role, string> = { admin: "Admin", penagih: "Penagih", viewer: "Warga" };

export default function RolePill({ role }: { role: Role }) {
  return <span className={`role-pill ${role}`}>{ROLE_LABEL[role] ?? role}</span>;
}
