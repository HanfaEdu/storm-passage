// Simple silhouettes for the Biota Cards (12C4): one 24x24 stroke icon per kind of shape, so the sprite stays tiny.
import { shapeOf, type Shape } from '../world/reef.ts'

const icons: Record<Shape, string> = {
  ikan: '<path d="M3 12c3-5 9-6 13-2l5-3v10l-5-3c-4 4-10 3-13-2z"/><circle cx="8" cy="11" r=".6"/>',
  karang: '<path d="M12 21v-8M12 13c-3 0-4-3-4-6M12 15c3 0 5-3 5-6M12 11V5M6 21h12"/>',
  dasar: '<path d="M12 3l2.5 6 6.5.5-5 4.3 1.6 6.4L12 16.7 6.4 20.2 8 13.8 3 9.5 9.5 9z"/>',
  lamun: '<path d="M6 21c0-6 1-11 3-16M12 21c0-7 0-12 1-17M18 21c-1-6-2-10-4-14M4 21h16"/>',
  penyu: '<ellipse cx="12" cy="12" rx="6" ry="7"/><path d="M12 5V3M6 9l-3-2M18 9l3-2M7 17l-3 3M17 17l3 3M9 9h6M9 13h6"/>',
  pari: '<path d="M2 12c5-6 15-6 20 0-5 6-15 6-20 0zM12 17l0 5"/>',
  ubur: '<path d="M5 12a7 7 0 0 1 14 0zM8 12v8M12 12v9M16 12v8"/>',
  sefalopoda: '<path d="M8 4c3-2 6 0 6 4s-2 5-2 7M7 15c-2 2-2 4-4 5M10 16c0 2-1 4-3 5M13 16c1 2 3 3 4 5M15 14c3 0 5 2 6 4"/>',
  mamalia: '<path d="M3 13c4-6 12-7 17-3l1-3 1 7-4-1c-3 4-10 5-15 0z"/>',
  plankton: '<circle cx="6" cy="8" r="1.4"/><circle cx="14" cy="6" r="1"/><circle cx="18" cy="13" r="1.6"/><circle cx="9" cy="16" r="1.2"/><circle cx="15" cy="19" r="1"/>',
  paus: '<path d="M2 14c3-6 11-8 17-4l3-3v9l-3-2c-6 5-14 3-17 0z"/><path d="M10 6l1 3M13 5l-1 3"/>',
}

/** The icon markup for a biota id. */
export const iconOf = (id: string) => icons[shapeOf[id] ?? 'ikan']
