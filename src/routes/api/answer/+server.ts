import { AKSARA_SPACE, HF_TOKEN } from '$app/env/private';
import { Client } from '@gradio/client';
import { validateQuestion, parseAnswer } from '#lib/domain.mjs';

let clientPromise: ReturnType<typeof Client.connect> | null = null;
let active = 0;
const json = Response.json;

function client() {
  if (!clientPromise) {
    clientPromise = Client.connect(AKSARA_SPACE, {
      ...(HF_TOKEN ? { token: HF_TOKEN as `hf_${string}` } : {})
    }).catch((error) => { clientPromise = null; throw error; });
  }
  return clientPromise;
}

export async function POST({ request }: { request: Request }) {
  if (Number(request.headers.get('content-length') || 0) > 4096) return json({ error: 'Soalan terlalu panjang.' }, { status: 413 });
  let input;
  try { input = validateQuestion(await request.json()); }
  catch (error) { return json({ error: error instanceof Error ? error.message : 'Soalan tidak sah.' }, { status: 400 }); }
  if (active >= 4) return json({ error: 'Ruang pertanyaan sedang penuh. Cuba sebentar lagi.' }, { status: 503 });
  active++;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let cancel: (() => void) | undefined;
  let expired = false;
  try {
    const work = async () => {
      const api = await client();
      if (expired) throw new Error('timeout');
      const submission = api.submit('/answer', [input.question, input.topK, input.extraction, input.lora]);
      cancel = () => { void Promise.resolve(submission.cancel()).catch(() => {}); };
      for await (const message of submission) {
        if (message.type === 'data') return parseAnswer(message.data);
        if (message.type === 'status' && message.stage === 'error') throw new Error('Backend could not answer');
      }
      throw new Error('No answer received');
    };
    const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => { expired = true; reject(new Error('timeout')); }, 120_000); });
    const result = await Promise.race([work(), timeout]);
    return json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    cancel?.();
    clientPromise = null;
    console.error('AKSARA backend request failed:', error instanceof Error ? error.message : 'Unknown error');
    return json({ error: 'Sumber jawapan belum dapat dihubungi. Ia mungkin sedang bermula. Tunggu sebentar dan cuba lagi; koleksi peribahasa masih boleh diterokai.' }, { status: 502 });
  } finally {
    clearTimeout(timer);
    active--;
  }
}
