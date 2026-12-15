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
