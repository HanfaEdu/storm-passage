// One dictionary for every piece of UI text. Indonesian is the default.
export type Lang = 'id' | 'en'

const dictionary = {
  id: {
    'settings': 'Pengaturan',
    'help': 'Bantuan',
    'close': 'Tutup',
    'encounters': 'Pertemuan langka',
    'encounters.detail': 'Paus, ubur-ubur, reruntuhan & gelombang raksasa',
    'encounters.on': 'Pertemuan langka aktif',
    'encounters.off': 'Pertemuan langka mati',
    'sound.on': 'Suara aktif',
    'sound.off': 'Suara mati',
    'lightning.on': 'Kilat aktif',
    'lightning.off': 'Kilat mati',
    'quality': 'Kualitas grafis',
    'quality.detail': 'Hemat lebih ringan untuk HP; Tinggi paling tajam.',
    'quality.low': 'Hemat',
    'quality.medium': 'Sedang',
    'quality.high': 'Tinggi',
    'quality.auto': 'Otomatis',
    'quality.apply': 'Terapkan sekarang? Game akan dimuat ulang.',
    'quality.reload': 'Muat ulang',
    'quality.later': 'Nanti',
    'quality.heavy': 'Grafis terasa berat. Turunkan ke Hemat?',
    'quality.lower': 'Turunkan',
    'fps': 'Tampilkan FPS',
    'menu.continue': 'Lanjutkan',
    'menu.missions': 'Misi',
    'menu.missions.soon': 'Segera hadir',
    'menu.free': 'Jelajah Bebas',
    'menu.open': 'Menu',
    'pause.title': 'Jeda',
    'pause.resume': 'Lanjutkan',
    'pause.restart': 'Ulangi misi',
    'pause.quit': 'Keluar ke menu',
    'missions.title': 'Pilih misi',
    'missions.back': 'Kembali',
    'missions.locked': 'Terkunci',
    'missions.stars': '{n} dari 3 bintang',
    'briefing.objectives': 'Tujuan',
    'briefing.sail': 'Berlayar',
    'result.success': 'Berhasil',
    'result.fail': 'Gagal',
    'result.time': 'Waktu',
    'result.hull': 'Lambung',
    'result.next': 'Misi berikutnya',
    'result.retry': 'Ulangi',
    'result.menu': 'Menu',
    'settings.graphics': 'Grafis',
    'settings.sound': 'Suara',
    'settings.camera': 'Kamera',
    'settings.gameplay': 'Gameplay',
    'settings.language': 'Bahasa',
    'volume': 'Volume utama',
    'ui.sounds': 'Efek suara antarmuka',
    'sensitivity': 'Sensitivitas kamera',
    'invert': 'Balik sumbu vertikal',
    'shake': 'Guncangan kamera',
    'lightning': 'Kilat',
    'vibrate': 'Getar di HP',
    'paused': 'Dijeda · Tekan Spasi untuk lanjut',
    'fullscreen.unavailable': 'Layar penuh tidak tersedia.',
    'fullscreen.browser': 'Gunakan mode layar penuh peramban Anda.',
    'canvas.label':
      'Storm Passage. W untuk menambah kecepatan, S untuk memperlambat atau mundur, A dan D untuk berbelok. Seret untuk melihat sekeliling, gulir untuk zoom. Spasi untuk jeda, M untuk suara, L untuk kilat, E untuk pertemuan langka, H untuk bantuan.',
    'stick.label': 'Joystick. Gerak ke atas atau bawah untuk kecepatan, kiri atau kanan untuk berbelok.',
    'zoom.group': 'Jarak kamera',
    'zoom.in': 'Perbesar',
    'zoom.out': 'Perkecil',
    'zoom.slider': 'Tingkat zoom',
    'help.title': 'Cara bermain',
    'help.keyboard': 'Papan ketik & tetikus',
    'help.touch': 'Layar sentuh',
    'help.key.accelerate': 'Tambah kecepatan',
    'help.key.slow': 'Perlambat / mundur',
    'help.key.steer': 'Belok kiri / kanan',
    'help.key.look': 'Seret = lihat sekeliling',
    'help.key.zoom': 'Gulir = zoom',
    'help.key.free': 'Klik ganda = pandangan bebas',
    'help.key.release': 'Lepas tetikus',
    'help.key.reset': 'Atur ulang kamera',
    'help.key.pause': 'Jeda',
    'help.key.sound': 'Suara',
    'help.key.lightning': 'Kilat',
    'help.key.encounters': 'Pertemuan langka',
    'help.key.fullscreen': 'Layar penuh',
    'help.key.help': 'Buka / tutup bantuan',
    'help.touch.stick': 'Joystick kiri: atas/bawah = kecepatan, kiri/kanan = belok',
    'help.touch.swipe': 'Usap layar: lihat sekeliling',
    'help.touch.pinch': 'Cubit dua jari atau geser sisi kanan: zoom',
    'onboarding.step': 'Langkah {n} dari {total}',
    'onboarding.stick.title': 'Kemudikan kapal',
    'onboarding.stick.body': 'Dorong joystick ke atas untuk menambah kecepatan, ke samping untuk berbelok.',
    'onboarding.swipe.title': 'Lihat sekeliling',
    'onboarding.swipe.body': 'Usap di mana saja pada laut untuk memutar kamera.',
    'onboarding.zoom.title': 'Atur jarak kamera',
    'onboarding.zoom.body': 'Geser sepanjang sisi kanan untuk mendekat atau menjauh.',
    'onboarding.next': 'Lanjut',
    'onboarding.done': 'Mengerti',
    'onboarding.skip': 'Lewati',
  },
  en: {
    'settings': 'Settings',
    'help': 'Help',
    'close': 'Close',
    'encounters': 'Rare encounters',
    'encounters.detail': 'Whales, jellyfish, ruins & rogue waves',
    'encounters.on': 'Rare encounters on',
    'encounters.off': 'Rare encounters off',
    'sound.on': 'Sound on',
    'sound.off': 'Sound off',
    'lightning.on': 'Lightning on',
    'lightning.off': 'Lightning off',
    'quality': 'Graphics quality',
    'quality.detail': 'Low is lighter for phones; High is sharpest.',
    'quality.low': 'Low',
    'quality.medium': 'Medium',
    'quality.high': 'High',
    'quality.auto': 'Auto',
    'quality.apply': 'Apply now? The game will reload.',
    'quality.reload': 'Reload',
    'quality.later': 'Later',
    'quality.heavy': 'Graphics feel heavy. Switch to Low?',
    'quality.lower': 'Lower it',
    'fps': 'Show FPS',
    'menu.continue': 'Continue',
    'menu.missions': 'Missions',
    'menu.missions.soon': 'Coming soon',
    'menu.free': 'Free Roam',
    'menu.open': 'Menu',
    'pause.title': 'Paused',
    'pause.resume': 'Resume',
    'pause.restart': 'Restart mission',
    'pause.quit': 'Quit to menu',
    'missions.title': 'Choose a mission',
    'missions.back': 'Back',
    'missions.locked': 'Locked',
    'missions.stars': '{n} of 3 stars',
    'briefing.objectives': 'Objectives',
    'briefing.sail': 'Set sail',
    'result.success': 'Mission complete',
    'result.fail': 'Mission failed',
    'result.time': 'Time',
    'result.hull': 'Hull',
    'result.next': 'Next mission',
    'result.retry': 'Retry',
    'result.menu': 'Menu',
    'settings.graphics': 'Graphics',
    'settings.sound': 'Sound',
    'settings.camera': 'Camera',
    'settings.gameplay': 'Gameplay',
    'settings.language': 'Language',
    'volume': 'Master volume',
    'ui.sounds': 'Interface sounds',
    'sensitivity': 'Camera sensitivity',
    'invert': 'Invert vertical axis',
    'shake': 'Camera shake',
    'lightning': 'Lightning',
    'vibrate': 'Vibration on phones',
    'paused': 'Paused · Press Space to resume',
    'fullscreen.unavailable': 'Fullscreen is unavailable.',
    'fullscreen.browser': 'Use your browser’s fullscreen mode.',
    'canvas.label':
      'Storm Passage. W to accelerate, S to slow down or reverse, A and D to steer. Drag to look around, scroll to zoom. Space to pause, M for sound, L for lightning, E for rare encounters, H for help.',
    'stick.label': 'Joystick. Move up or down to control speed and left or right to steer.',
    'zoom.group': 'Camera distance',
    'zoom.in': 'Zoom in',
    'zoom.out': 'Zoom out',
    'zoom.slider': 'Zoom level',
    'help.title': 'How to play',
    'help.keyboard': 'Keyboard & mouse',
    'help.touch': 'Touch screen',
    'help.key.accelerate': 'Accelerate',
    'help.key.slow': 'Slow down or reverse',
    'help.key.steer': 'Steer left / right',
    'help.key.look': 'Drag = look around',
    'help.key.zoom': 'Scroll = zoom',
    'help.key.free': 'Double-click = free look',
    'help.key.release': 'Release mouse',
    'help.key.reset': 'Reset view',
    'help.key.pause': 'Pause',
    'help.key.sound': 'Sound',
    'help.key.lightning': 'Lightning',
    'help.key.encounters': 'Rare encounters',
    'help.key.fullscreen': 'Fullscreen',
    'help.key.help': 'Open / close help',
    'help.touch.stick': 'Left joystick: up/down = speed, left/right = steer',
    'help.touch.swipe': 'Swipe the sea: look around',
    'help.touch.pinch': 'Pinch with two fingers or slide the right edge: zoom',
    'onboarding.step': 'Step {n} of {total}',
    'onboarding.stick.title': 'Steer the boat',
    'onboarding.stick.body': 'Push the joystick up to speed up and sideways to turn.',
    'onboarding.swipe.title': 'Look around',
    'onboarding.swipe.body': 'Swipe anywhere on the sea to turn the camera.',
    'onboarding.zoom.title': 'Set the camera distance',
    'onboarding.zoom.body': 'Slide along the right edge to move closer or farther.',
    'onboarding.next': 'Next',
    'onboarding.done': 'Got it',
    'onboarding.skip': 'Skip',
  },
} as const

export type StringKey = keyof (typeof dictionary)['id']

export function resolveLang(options: URLSearchParams, saved: string | null): Lang {
  const asked = options.get('lang')
  if (asked === 'id' || asked === 'en') return asked
  return saved === 'en' || saved === 'id' ? saved : 'id'
}

let current: Lang = 'id'
const listeners = new Set<(lang: Lang) => void>()

export function initLang(options: URLSearchParams, saved: string | null): Lang {
  current = resolveLang(options, saved)
  return current
}

/** Switch language at runtime; listeners rebuild whatever text they own. */
export function setLang(next: Lang) {
  if (next === current) return
  current = next
  applyStrings()
  for (const listener of listeners) listener(next)
}

export function onLang(listener: (lang: Lang) => void) {
  listeners.add(listener)
}

export function lang() {
  return current
}

export function t(key: StringKey, values?: Record<string, string | number>): string {
  let text: string = dictionary[current][key]
  if (values) for (const [name, value] of Object.entries(values)) text = text.replace(`{${name}}`, String(value))
  return text
}

/** Fill every `data-i18n` (text) and `data-i18n-label` (aria-label and title) in the page. */
export function applyStrings(root: ParentNode = document) {
  document.documentElement.lang = current
  for (const el of root.querySelectorAll<HTMLElement>('[data-i18n]'))
    el.textContent = t(el.dataset.i18n as StringKey)
  for (const el of root.querySelectorAll<HTMLElement>('[data-i18n-label]')) {
    const text = t(el.dataset.i18nLabel as StringKey)
    el.setAttribute('aria-label', text)
    if (el.hasAttribute('title')) el.setAttribute('title', text)
  }
}
