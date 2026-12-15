import { corpus, featured, searchCorpus, dailyProverb } from '#lib/server/corpus.ts';

const letters: Record<string, number> = {};
corpus.forEach((entry, index) => {
  const letter = entry.proverb.charAt(0).toLocaleUpperCase('ms');
  if (/^[A-Z]$/.test(letter) && !(letter in letters)) letters[letter] = index;
});

export function load() {
  return { count: corpus.length, featured, collection: searchCorpus(''), letters, daily: dailyProverb() };
}
