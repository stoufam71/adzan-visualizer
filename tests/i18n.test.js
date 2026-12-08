import test from 'node:test';
import assert from 'node:assert/strict';
import { translations, defaultLanguage, t } from '../src/i18n.js';

const { en, id } = translations;

test('en and id have identical keys, no empty values, matching function-ness', () => {
  assert.deepEqual(Object.keys(en).sort(), Object.keys(id).sort());
  for (const k of Object.keys(en)) {
    assert.equal(typeof en[k], typeof id[k], k);
    if (typeof en[k] === 'function') continue;
    assert.ok(typeof en[k] === 'string' && en[k].trim() !== '', `en.${k}`);
    assert.ok(typeof id[k] === 'string' && id[k].trim() !== '', `id.${k}`);
  }
});

test('function entries return non-empty strings in both languages', () => {
  const sample = {
    tally: [100, 90, 3], verdictTrue: [1440], verdictFalse: [5], longestSilence: [7],
    assumption: [2, 'Muslim World League', '2026-12-08'], assumptionMosques: [123456, '2026-12-07', 'Muslim World League', '2026-12-08'],
    summaryLine: ['Mosques', false, 12], spotDiffers: [[{ city: 'Jakarta', prayer: 'fajr', minutes: 2 }]],
  };
  for (const lang of ['en', 'id']) {
    for (const [k, args] of Object.entries(sample)) {
      const s = t(lang, k, ...args);
      assert.ok(typeof s === 'string' && s.length > 0, `${lang}.${k}`);
    }
  }
});

test('defaultLanguage', () => {
  assert.equal(defaultLanguage('id-ID'), 'id');
  assert.equal(defaultLanguage('id'), 'id');
  assert.equal(defaultLanguage('en-US'), 'en');
  assert.equal(defaultLanguage('ms'), 'en');
  assert.equal(defaultLanguage(undefined), 'en');
});

test('assumption includes spacing, method and date in both languages', () => {
  for (const lang of ['en', 'id']) {
    const s = t(lang, 'assumption', 5, 'Muslim World League', '2026-12-08');
    assert.match(s, /5°/);
    assert.match(s, /Muslim World League/);
    assert.match(s, /2026-12-08/);
  }
});

test('verdict and spot-check strings carry their numbers and details', () => {
  assert.match(t('en', 'verdictTrue', 1440), /1,440/);
  assert.match(t('id', 'verdictTrue', 1440), /1\.440/);
  assert.match(t('en', 'verdictFalse', 12), /12/);
  assert.match(t('id', 'spotDiffers', [{ city: 'Jakarta', prayer: 'fajr', minutes: 2 }]), /Jakarta.*Subuh.*2/);
  assert.match(t('en', 'spotDiffers', [{ city: 'Jakarta', prayer: 'fajr', minutes: 2 }]), /Jakarta.*Fajr.*2/);
});

test('the Mosques assumption carries the formatted count, snapshot, method and date in both languages', () => {
  const args = [123456, '2026-12-07', 'Muslim World League', '2026-12-08'];
  assert.match(t('en', 'assumptionMosques', ...args), /123,456 mosques.*OpenStreetMap.*2026-12-07.*Muslim World League.*2026-12-08/);
  assert.match(t('id', 'assumptionMosques', ...args), /123\.456 masjid.*OpenStreetMap.*2026-12-07.*Muslim World League.*2026-12-08/);
});

test('a FALSE summary line carries its silent minutes and a TRUE line does not', () => {
  for (const lang of ['en', 'id']) {
    assert.match(t(lang, 'summaryLine', 'X', false, 271), /271/);
    assert.doesNotMatch(t(lang, 'summaryLine', 'X', true, 0), /\d/);
  }
});

test('both languages name the playing set', () => {
  assert.equal(t('en', 'playing'), 'playing');
  assert.equal(t('id', 'playing'), 'sedang diputar');
});
