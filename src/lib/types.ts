export type Proverb = { proverb: string; meaning: string };
export type Source = Proverb & { rank: number; score: number };
export type Answer = {
  question: string;
  answer: string;
  context: string;
  latency: string;
  model: string;
  sources: Source[];
};
