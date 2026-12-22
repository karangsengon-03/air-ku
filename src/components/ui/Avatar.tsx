// Avatar inisial bergradasi — pola sama dengan avatarGradClass di Header.tsx
// (hash sederhana atas seed → salah satu dari 4 gradient .avatar-g0..g3 di
// globals.css). Murni tampilan; tidak menyentuh data maupun logika.
export function initials(name: string) {
  return name.trim().toUpperCase().split(/\s+/).map((w) => w[0]).slice(0, 2).join("");
}

export function avatarGradClass(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return `avatar-grad avatar-g${h % 4}`;
}

interface AvatarProps {
  name: string;
  size?: number;
  /** Seed warna; default = name. */
  seed?: string;
}

export default function Avatar({ name, size = 40, seed }: AvatarProps) {
  return (
    <div
      className={avatarGradClass(seed ?? name)}
      style={{ width: size, height: size, fontSize: Math.max(14, Math.round(size * 0.35)) }}
      aria-hidden="true"
    >
      {initials(name)}
    </div>
  );
}
