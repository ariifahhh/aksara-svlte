import entries from './corpus.json';
import type { Proverb } from '#lib/types.ts';

export const corpus: Proverb[] = entries;
export const featuredNames = ['Bagai aur dengan tebing', 'Sedikit-sedikit, lama-lama menjadi bukit', 'Air dicencang tiada putus', 'Seperti katak di bawah tempurung'];
export const featured = featuredNames.map((name) => corpus.find((p) => p.proverb.toLowerCase() === name.toLowerCase())).filter((p): p is Proverb => Boolean(p));

export function searchCorpus(query: string, offset = 0, proverbOnly = false) {
  const normalized = query.toLocaleLowerCase('ms').trim();
  const matches = normalized ? corpus.filter((p) => (proverbOnly ? p.proverb : `${p.proverb} ${p.meaning}`).toLocaleLowerCase('ms').includes(normalized)) : corpus;
  return { entries: matches.slice(offset, offset + 24), total: matches.length, offset };
}

export type CorpusQuery = { q?: string; field?: 'proverb' | 'meaning' | 'all'; letter?: string; len?: 'short' | 'mid' | 'long'; offset?: number };
const wordCount = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
const lowerCache = corpus.map((p) => ({ proverb: p.proverb.toLocaleLowerCase('ms'), meaning: p.meaning.toLocaleLowerCase('ms'), words: wordCount(p.proverb) }));

/** Filtered lookup used by the book, suggestions and the dialog. `starts` maps each letter to its first index within the matches. */
export function queryCorpus({ q = '', field = 'all', letter = '', len, offset = 0 }: CorpusQuery) {
  const needle = q.toLocaleLowerCase('ms').trim();
  const initial = /^[A-Za-z]$/.test(letter) ? letter.toLocaleLowerCase('ms') : '';
  const picked: Proverb[] = [];
  corpus.forEach((entry, i) => {
    const low = lowerCache[i];
    if (initial && !low.proverb.startsWith(initial)) return;
    if (len === 'short' && low.words > 2) return;
    if (len === 'mid' && (low.words < 3 || low.words > 4)) return;
    if (len === 'long' && low.words < 5) return;
    if (needle) {
      const hay = field === 'proverb' ? low.proverb : field === 'meaning' ? low.meaning : `${low.proverb} ${low.meaning}`;
      if (!hay.includes(needle)) return;
    }
    picked.push(entry);
  });
  const starts: Record<string, number> = {};
  picked.forEach((entry, i) => {
    const l = entry.proverb.charAt(0).toLocaleUpperCase('ms');
    if (/^[A-Z]$/.test(l) && !(l in starts)) starts[l] = i;
  });
  return { entries: picked.slice(offset, offset + 24), total: picked.length, offset, starts };
}

/* Peribahasa hari ini: stable per calendar day (Malaysia time), restricted to clean, genuine sayings. */
const blocked = /(berak|kencing|sifilis|seks|pelacur|bogel|haram|jantan|betina|bangsat|babi|anjing|bodoh|mati|bunuh|zina|bangkai|nafsu|tahi)/i;
const dailyPool = corpus.filter((p) => {
  const words = wordCount(p.proverb);
  return words >= 3 && words <= 8 && p.meaning.length >= 16 && p.meaning.length <= 110 && !/^\d\)/.test(p.meaning) && !blocked.test(`${p.proverb} ${p.meaning}`);
});
export function dailyProverb(now = Date.now()) {
  const day = new Date(now + 8 * 3600_000).toISOString().slice(0, 10);
  let h = 2166136261;
  for (const ch of day) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return { ...dailyPool[(h >>> 0) % dailyPool.length], date: day };
}
