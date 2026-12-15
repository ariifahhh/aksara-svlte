export function validateQuestion(input) {
  if (!input || typeof input !== 'object' || typeof input.question !== 'string') {
    throw new Error('Sila masukkan soalan anda.');
  }
  const question = input.question.trim();
  if (!question || question.length > 600) throw new Error('Soalan perlu antara 1 hingga 600 aksara.');
  const topK = input.topK ?? 5;
  if (!Number.isInteger(topK) || topK < 1 || topK > 5) throw new Error('Bilangan sumber perlu antara 1 hingga 5.');
  for (const key of ['extraction', 'lora']) {
    if (input[key] !== undefined && typeof input[key] !== 'boolean') throw new Error('Tetapan soalan tidak sah.');
  }
  return { question, topK, extraction: input.extraction ?? true, lora: input.lora ?? false };
}

export function parseContext(context) {
  const sources = [];
  for (const line of context.split('\n')) {
    const match = line.match(/^(\d+)\.\s*\(([-\d.]+)\)\s*(.*)$/);
    if (match) {
      const [, rank, score, text] = match;
      const split = text.indexOf(' — ');
      sources.push({ rank: Number(rank), score: Number(score), proverb: split < 0 ? text : text.slice(0, split), meaning: split < 0 ? '' : text.slice(split + 3) });
    } else if (sources.length && line.trim()) {
      sources[sources.length - 1].meaning += `\n${line}`;
    }
  }
  return sources;
}

export function parseAnswer(data) {
  if (!Array.isArray(data) || data.length !== 5 || data.some((value) => typeof value !== 'string')) {
    throw new Error('Format respons backend tidak dikenali.');
  }
  const [question, context, answer, latency, model] = data;
  if (!answer.trim()) throw new Error('Backend tidak memulangkan jawapan.');
  return { question, answer, context, latency, model, sources: parseContext(context) };
}
