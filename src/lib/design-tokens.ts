/**
 * design-tokens.ts
 * Single source of truth untuk semua design token AIR-KU.
 * CSS variables di globals.css TETAP sebagai primary — file ini
 * sebagai referensi TypeScript yang bisa di-import saat dibutuhkan.
 *
 * ⚠️ JANGAN mengubah nilai ini tanpa mengupdate globals.css juga.
 *
 * v1.7.0 — Redesain visual "Fintech Bersih" (Opsi A): kartu utama biru tua,
 * status pakai titik warna alih-alih ikon berwarna, FAB Entry di bottom nav.
 */

export const colors = {
  primary:    '#0B4FA3',   // Biru utama (sebelumnya #0369A1)
  accent:     '#0B66C3',   // Biru terang (sebelumnya #0284C7)
  lunas:      '#046C4E',   // Hijau - status lunas (sebelumnya #15803D)
  belum:      '#BE123C',   // Merah - status belum bayar (sebelumnya #B91C1C)
  tunggakan:  '#92400E',   // Oranye - tunggakan (sebelumnya #92400E)
  bg:         '#EDF3FB',   // Background halaman (sebelumnya #F8FAFC)
  card:       '#FFFFFF',   // Background card
  border:     '#D3DEEF',   // Border (sebelumnya #E2E8F0)
  txt:        '#081A3A',   // Teks utama (sebelumnya #111827)
  txt2:       '#2F405C',   // Teks sekunder (sebelumnya #374151)
  txt3:       '#465672',   // Teks tersier/placeholder (sebelumnya #6B7280)
  shadow:     'rgba(8,26,58,0.06)',
} as const satisfies Record<string, string>;

export const radius = {
  base: '20px',   // Card, modal (sebelumnya 12px)
  sm:   '14px',   // Button, input (sebelumnya 8px)
} as const satisfies Record<string, string>;

export const layout = {
  navHeight: '78px',   // Bottom nav height, ruang utk FAB Entry (sebelumnya 64px)
} as const satisfies Record<string, string>;

export type ColorToken  = keyof typeof colors;
export type RadiusToken = keyof typeof radius;
export type LayoutToken = keyof typeof layout;
