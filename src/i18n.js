// Bilingual dictionary (English / Bahasa Indonesia). Pure strings and helpers; no DOM.

const prayers = {
  en: { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' },
  id: { fajr: 'Subuh', dhuhr: 'Dzuhur', asr: 'Ashar', maghrib: 'Maghrib', isha: 'Isya' },
};
const locale = { en: 'en-US', id: 'id-ID' };
const num = (lang, n) => n.toLocaleString(locale[lang]);
export const prayerName = (lang, p) => prayers[lang][String(p).toLowerCase()] ?? String(p);
const minutes = (lang, n) => (lang === 'id' ? `${num(lang, n)} menit` : `${num(lang, n)} ${n === 1 ? 'minute' : 'minutes'}`);
const diffList = (lang, diffs) =>
  diffs.map((d) => `${d.city} ${prayerName(lang, d.prayer)} (${minutes(lang, d.minutes)})`).join(', ');

export const translations = {
  en: {
    title: 'Is adzan called somewhere every minute?',
    play: 'Play',
    pause: 'Pause',
    reset: 'Reset',
    speed: 'Speed',
    gridSpacing: 'Grid spacing',
    sun: 'Sunlight',
    details: 'Legend and details',
    close: 'Close',
    playAgain: 'Play again',
    showVerdict: 'Show result',
    settings: 'Settings',
    globeLabel: 'Globe showing where adzan is being called at the simulated time',
    language: 'Language',
    clockLabel: 'Simulated time',
    utcTime: 'UTC',
    meccaTime: 'Mecca',
    placeSet: 'Places',
    setMosques: 'Mosques',
    setGrid: 'Land grid',
    loading: 'Loading the places and building adzan events…',
    loadFailed: 'Could not load the globe or the place data. Check your connection and reload the page.',
    tally: (checked, covered, longest) =>
      `Minutes checked: ${num('en', checked)} / 1,440 · Minutes with adzan: ${num('en', covered)} · Longest silence so far: ${minutes('en', longest)}`,
    verdictTrue: (total) => `TRUE: adzan was called somewhere in every one of ${num('en', total)} minutes`,
    verdictFalse: (silent) => `FALSE: ${minutes('en', silent)} had no adzan anywhere`,
    longestSilence: (n) => `Longest silence: ${minutes('en', n)}`,
    silentMinutesHeading: 'Silent minutes',
    assumption: (spacing, method, date) =>
      `Places: land grid points every ${spacing}° · Method: ${method} · Date: ${date}`,
    assumptionMosques: (count, snapshot, method, date) =>
      `Places: ${num('en', count)} mosques mapped in OpenStreetMap as of ${snapshot} · Method: ${method} · Date: ${date}`,
    summaryHeading: 'Every place set',
    summaryLine: (name, allCovered, silent) => (allCovered ? `${name}: TRUE` : `${name}: FALSE, ${minutes('en', silent)} silent`),
    playing: 'playing',
    spotChecking: 'Spot-check: checking…',
    spotMatch: 'Spot-check: matches the reference',
    spotDiffers: (diffs) => `Spot-check: differs from the reference: ${diffList('en', diffs)}`,
    spotUnavailable: 'Spot-check: unavailable',
  },
  id: {
    title: 'Adakah adzan berkumandang di suatu tempat setiap menit?',
    play: 'Putar',
    pause: 'Jeda',
    reset: 'Atur ulang',
    speed: 'Kecepatan',
    gridSpacing: 'Jarak grid',
    sun: 'Cahaya matahari',
    details: 'Legenda dan rincian',
    close: 'Tutup',
    playAgain: 'Putar lagi',
    showVerdict: 'Lihat hasil',
    settings: 'Pengaturan',
    globeLabel: 'Globe yang menunjukkan di mana adzan berkumandang pada waktu simulasi',
    language: 'Bahasa',
    clockLabel: 'Waktu simulasi',
    utcTime: 'UTC',
    meccaTime: 'Makkah',
    placeSet: 'Tempat',
    setMosques: 'Masjid',
    setGrid: 'Grid daratan',
    loading: 'Memuat tempat dan menyusun peristiwa adzan…',
    loadFailed: 'Globe atau data tempat gagal dimuat. Periksa koneksi lalu muat ulang halaman.',
    tally: (checked, covered, longest) =>
      `Menit diperiksa: ${num('id', checked)} / 1.440 · Menit dengan adzan: ${num('id', covered)} · Hening terpanjang sejauh ini: ${minutes('id', longest)}`,
    verdictTrue: (total) => `BENAR: adzan berkumandang di suatu tempat pada setiap dari ${num('id', total)} menit`,
    verdictFalse: (silent) => `SALAH: ${minutes('id', silent)} tanpa adzan di mana pun`,
    longestSilence: (n) => `Hening terpanjang: ${minutes('id', n)}`,
    silentMinutesHeading: 'Menit tanpa adzan',
    assumption: (spacing, method, date) =>
      `Tempat: titik grid daratan setiap ${spacing}° · Metode: ${method} · Tanggal: ${date}`,
    assumptionMosques: (count, snapshot, method, date) =>
      `Tempat: ${num('id', count)} masjid yang dipetakan di OpenStreetMap per ${snapshot} · Metode: ${method} · Tanggal: ${date}`,
    summaryHeading: 'Semua kumpulan tempat',
    summaryLine: (name, allCovered, silent) => (allCovered ? `${name}: BENAR` : `${name}: SALAH, ${minutes('id', silent)} tanpa adzan`),
    playing: 'sedang diputar',
    spotChecking: 'Pemeriksaan sampel: sedang memeriksa…',
    spotMatch: 'Pemeriksaan sampel: sesuai dengan acuan',
    spotDiffers: (diffs) => `Pemeriksaan sampel: berbeda dari acuan: ${diffList('id', diffs)}`,
    spotUnavailable: 'Pemeriksaan sampel: tidak tersedia',
  },
};

/** 'id' for tags starting with id (id, id-ID), otherwise 'en'. */
export const defaultLanguage = (tag) => (/^id(-|$)/i.test(tag ?? '') ? 'id' : 'en');

/** Look up a key; call it with args when it is a function entry. */
export const t = (lang, key, ...args) => {
  const v = translations[lang][key];
  return typeof v === 'function' ? v(...args) : v;
};
