import { searchCorpus } from '#lib/server/corpus.ts';
const json = Response.json;

export function GET({ url }: { url: URL }) {
  const offset = Number(url.searchParams.get('offset') ?? 0);
  if (!Number.isInteger(offset) || offset < 0) return json({ error: 'Halaman tidak sah.' }, { status: 400 });
  return json(searchCorpus((url.searchParams.get('q') ?? '').slice(0, 100), offset, url.searchParams.get('field') === 'proverb'), { headers: { 'Cache-Control': 'public, max-age=300' } });
}
