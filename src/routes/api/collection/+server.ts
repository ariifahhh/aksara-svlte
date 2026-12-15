import { queryCorpus } from '#lib/server/corpus.ts';
const json = Response.json;

export function GET({ url }: { url: URL }) {
  const params = url.searchParams;
  const offset = Number(params.get('offset') ?? 0);
  if (!Number.isInteger(offset) || offset < 0) return json({ error: 'Halaman tidak sah.' }, { status: 400 });
  const field = params.get('field');
  const len = params.get('len');
  const result = queryCorpus({
    q: (params.get('q') ?? '').slice(0, 100),
    field: field === 'proverb' || field === 'meaning' ? field : 'all',
    letter: (params.get('letter') ?? '').slice(0, 1),
    len: len === 'short' || len === 'mid' || len === 'long' ? len : undefined,
    offset
  });
  return json(result, { headers: { 'Cache-Control': 'public, max-age=300' } });
}
