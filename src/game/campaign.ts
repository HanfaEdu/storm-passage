// The campaign order (12F): four chapters. A mission keeps its id (progress is stored by id) and its `number` (the key
// of its texts, `m<number>.title`); where it stands in the campaign is only its place in `chapters`.
// Pure: no DOM, no Three.js.
import type { Progress } from './progress.ts'

export interface Chapter {
  id: 'belajar' | 'hidup' | 'pulang' | 'dasar'
  /** Mission ids in the order they are played. */
  missions: string[]
}

export const chapters: Chapter[] = [
  { id: 'belajar', missions: ['lepas-tambat', 'cari-pelampung', 'jalur-suar', 'jarak-petir'] },
  { id: 'hidup', missions: ['sinyal-darurat', 'jejak-paus', 'sensus-terumbu', 'antar-rempah', 'tembok-air'] },
  { id: 'pulang', missions: ['kabut-malam', 'lomba-pinisi', 'pulang-sebelum-badai', 'bintang-penunjuk'] },
  { id: 'dasar', missions: ['peta-gema', 'sungai-dasar', 'turun-ke-palung'] },
]

/** Every mission id, chapter by chapter. */
export const campaignOrder: string[] = chapters.flatMap((c) => c.missions)

/** The campaign before 12F, in the order its numbers ran (the saved `unlocked` counted along it). */
export const legacyOrder: string[] = [
  'lepas-tambat',
  'cari-pelampung',
  'jalur-suar',
  'jarak-petir',
  'sinyal-darurat',
  'jejak-paus',
  'tembok-air',
  'pulang-sebelum-badai',
  'bintang-penunjuk',
  'sensus-terumbu',
]

/** Place in the campaign, 1-based (0 when the id is unknown). */
export const slotOf = (id: string) => campaignOrder.indexOf(id) + 1

export const chapterOf = (id: string) => chapters.findIndex((c) => c.missions.includes(id))

/** The chapter that opens by finishing the second one: the sea floor. */
export const floorChapter = 3
/** The chapters the sea floor waits for. */
export const floorNeeds = 1

/**
 * True when the mission may be started. Chapters 1–3 open one mission after another (`unlocked` is the highest place
 * open). The sea floor chapter opens once every mission of chapter 2 is done, then goes on in order.
 */
export function isOpen(id: string, p: Pick<Progress, 'unlocked' | 'best'>): boolean {
  const slot = slotOf(id)
  if (slot === 0) return false
  const c = chapterOf(id)
  if (c !== floorChapter) return slot <= p.unlocked
  if (!chapters[floorNeeds].missions.every((m) => p.best[m])) return false
  const at = chapters[c].missions.indexOf(id)
  return at === 0 || !!p.best[chapters[c].missions[at - 1]]
}

/** Why a mission is closed, for the card: the chapter it waits for, or null when it is only the one before. */
export function waitsFor(id: string, p: Pick<Progress, 'unlocked' | 'best'>): 'chapter' | 'previous' | null {
  if (isOpen(id, p)) return null
  const c = chapterOf(id)
  if (c === floorChapter && !chapters[floorNeeds].missions.every((m) => p.best[m])) return 'chapter'
  return 'previous'
}
