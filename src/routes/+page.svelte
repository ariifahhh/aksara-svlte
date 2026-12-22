<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';
  import { fly } from 'svelte/transition';
  import { animate, inView, stagger } from 'motion';
  import Logo from '#lib/Logo.svelte';
  import Icon from '#lib/Icon.svelte';
  import Book3D from '#lib/Book3D.svelte';
  import type { Answer, Proverb } from '#lib/types.ts';

  let { data } = $props();
  let question = $state('');
  let topK = $state(5);
  let extraction = $state(true);
  let lora = $state(false);
  let busy = $state(false);
  let error = $state('');
  let result = $state<Answer | null>(null);
  let tab = $state<'answer' | 'sources' | 'saved' | 'log'>('answer');
  let picked = $state('');
  let asked = $state({ topK: 5, lora: false, extraction: true });
  type HistoryItem = { answer: Answer; settings: typeof asked };
  let history = $state<HistoryItem[]>([]);
  const historyKey = 'aksara-question-history-v1';
  let theme = $state<'klasik' | 'cerah' | 'gelap'>('klasik');
  let textScale = $state(1);
  let displayOpen = $state(false);
  let historyOpen = $state(false);
  const HISTORY_PREVIEW = 3;
  const shownHistory = $derived(historyOpen ? history : history.slice(0, HISTORY_PREVIEW));
  const guide = [
    'Taip soalan atau pilih salah satu contoh, kemudian tekan Tanya AKSARA.',
    'Buka Tetapan Lanjutan untuk memilih peribahasa, Top-k (1–5), glos tepat atau adapter LoRA.',
    'Baca Jawapan, semak Konteks Diperoleh, atau lihat Log Teknikal untuk laporan backend.',
    'Respons pertama mungkin mengambil masa lebih lama jika backend belum sedia. Jawapan boleh tersilap; gunakan petikan korpus sebagai rujukan.'
  ];
  let copied = $state(false);
  let copyNotice = $state('');
  let motionEnabled = $state(true);
  let mounted = $state(false);
  let elapsed = $state(0);
  let inputEl: HTMLTextAreaElement;
  let resultEl = $state<HTMLElement>();
  let collectionDialog: HTMLDialogElement;
  let collectionSearch = $state('');
  let collectionItems = $state<Proverb[]>(untrack(() => data.collection.entries));
  let collectionTotal = $state(untrack(() => data.collection.total));
  let collectionBusy = $state(false);
  let collectionError = $state('');
  let pageOffset = $state(0);
  let searchTimer: ReturnType<typeof setTimeout>;
  let copyTimer: ReturnType<typeof setTimeout>;
  let abortSearch: AbortController | undefined;
  let abortAnswer: AbortController | undefined;
  let requestCounter = 0;
  let sampleQuestions = $state(['Makan puji', 'Abad kura-kura', 'Ribut dalam cawan', 'Buah tangan']);
  const suggestionPool = untrack(() => Array.from(new Map(
    [...data.featured.map(entry => entry.proverb), ...data.collection.entries.map(entry => entry.proverb), ...sampleQuestions]
      .map(proverb => [proverb.toLocaleLowerCase('ms'), proverb])
  ).values()));
  let suggestionCursor = 0;
  const acronym = [
    { l: 'A', rest: 'plikasi', note: 'sebuah aplikasi yang mudah digunakan' },
    { l: 'K', rest: 'ecerdasan', note: 'berteraskan kecerdasan buatan' },
    { l: 'S', rest: 'umber', note: 'bersandar pada korpus warisan' },
    { l: 'A', rest: 'kses', note: 'capaian pantas kepada makna' },
    { l: 'R', rest: 'ujukan', note: 'petikan sumber untuk disemak' },
    { l: 'A', rest: 'lam Melayu', note: 'dunia dan adat orang Melayu' }
  ];
  const sentence = [
    { t: 'Aplikasi', i: 0 }, { t: 'Kecerdasan', i: 1 }, { t: 'untuk' }, { t: 'Sumber', i: 2 }, { t: 'dan' },
    { t: 'Akses', i: 3 }, { t: 'Rujukan', i: 4 }, { t: 'Alam', i: 5 }, { t: 'Melayu' }
  ];
  let acroActive = $state(0);
  let acroHold = $state(false);
  const tabs = ['answer', 'sources', 'saved', 'log'] as const;
  /* Susunan sama dengan baris Model / Kaedah / Sumber dalam kotak status supaya selari. */
  const features = [
    { icon: 'model', title: 'Qwen + LoRA', text: 'Model bahasa terkini dengan adapter pilihan untuk jawapan Bahasa Melayu.' },
    { icon: 'rag', title: 'Penjanaan Terimbuh Capaian (RAG)', text: 'Retrieval-Augmented Generation: carian maklumat menghubungkan soalan anda dengan petikan korpus sebelum jawapan dijana.' },
    { icon: 'book', title: 'Korpus Warisan Melayu', text: 'Peribahasa, simpulan bahasa, pepatah dan pantun sebagai rujukan jawapan.' }
  ];
  const navLinks = [['#utama', 'Utama'], ['#tentang', 'Tentang'], ['#akronim', 'Akronim'], ['#soalan-card', 'Tanya AKSARA'], ['#koleksi', 'Koleksi']];
  let navActive = $state(0);
  let navScrolled = $state(false);
  let navEl = $state<HTMLElement>();
  let pill = $state({ x: 0, w: 0, ready: false });
  let scrolling = false;
  let scrollAnim: ReturnType<typeof animate> | undefined;
  const navOffset = () => (document.querySelector('.nav-shell') as HTMLElement | null)?.offsetHeight ?? 80;

  function updateNav() {
    navScrolled = window.scrollY > 24;
    if (scrolling) return;
    const line = navOffset() + window.innerHeight * 0.25;
    let current = 0;
    navLinks.forEach(([href], i) => {
      const target = document.querySelector(href);
      if (target && target.getBoundingClientRect().top <= line) current = i;
    });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = navLinks.length - 1;
    navActive = current;
  }

  function goTo(event: MouseEvent) {
    const link = (event.target as HTMLElement | null)?.closest?.('a[href^="#"]') as HTMLAnchorElement | null;
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    const hash = link.getAttribute('href')!;
    const target = hash.length > 1 ? document.querySelector<HTMLElement>(hash) : null;
    if (!target) return;
    event.preventDefault();
    const index = navLinks.findIndex(([href]) => href === hash);
    if (index !== -1) navActive = index;
    const top = hash === '#utama' ? 0 : Math.max(0, target.getBoundingClientRect().top + window.scrollY - navOffset() - 12);
    window.history.replaceState(window.history.state, '', hash);
    scrollAnim?.stop();
    const html = document.documentElement;
    const distance = Math.abs(top - window.scrollY);
    const finish = () => { html.style.scrollBehavior = ''; scrolling = false; target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); updateNav(); };
    if (!motionEnabled || distance < 4) { html.style.scrollBehavior = 'auto'; window.scrollTo(0, top); finish(); return; }
    scrolling = true; html.style.scrollBehavior = 'auto';
    const from = window.scrollY;
    scrollAnim = animate(0, 1, {
      duration: Math.min(1.4, 0.55 + distance / 3200), ease: [0.65, 0, 0.2, 1],
      onUpdate: (v: number) => window.scrollTo(0, from + (top - from) * v)
    });
    scrollAnim.finished.then(finish, finish);
  }

  $effect(() => {
    if (!mounted || !navEl) return;
    const link = navEl.querySelectorAll('a')[navActive] as HTMLElement | undefined;
    if (!link) return;
    pill = { x: link.offsetLeft, w: link.offsetWidth, ready: true };
    if (navEl.scrollWidth > navEl.clientWidth) navEl.scrollTo({ left: link.offsetLeft - (navEl.clientWidth - link.offsetWidth) / 2, behavior: 'smooth' });
  });
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  let bookIdx = $state(0);
  let bookCache = $state<Record<number, Proverb>>({});
  let bookBusy = $state(false);
  let flipping = $state<{ dir: 'next' | 'prev'; target: number } | null>(null);
  let leafEl = $state<HTMLElement>();
  const loadedChunks = new Set<number>();
  /* ---------- Simpanan (bookmarks) ---------- */
  type Saved = { title: string; text: string; kind?: 'entry' | 'answer' };
  const savedKey = 'aksara-saved-v1';
  let saved = $state<Saved[]>([]);
  let savedNotice = $state('');
  const norm = (value: string) => value.toLocaleLowerCase('ms').trim();
  const isSaved = (title: string) => saved.some(item => norm(item.title) === norm(title));
  function persistSaved() { try { localStorage.setItem(savedKey, JSON.stringify(saved)); } catch { /* storage blocked */ } }
  function toggleSave(title: string, text: string, kind: 'entry' | 'answer' = 'entry') {
    saved = isSaved(title) ? saved.filter(item => norm(item.title) !== norm(title)) : [{ title, text, kind }, ...saved];
    persistSaved();
  }
  const savedAsText = () => saved.map(item => `${item.title}\n${item.text}`).join('\n\n') + '\n\nAKSARA · Warisan Melayu';
  async function copySaved() {
    try { await navigator.clipboard.writeText(savedAsText()); savedNotice = 'Senarai disalin.'; }
    catch { savedNotice = 'Salinan automatik tidak tersedia.'; }
    setTimeout(() => savedNotice = '', 2500);
  }
  function printSaved() {
    const esc = (value: string) => value.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);
    const win = window.open('', '_blank');
    if (!win) { savedNotice = 'Tetingkap cetak disekat oleh pelayar.'; return; }
    win.document.write(`<!doctype html><meta charset="utf-8"><title>Simpanan AKSARA</title><style>body{font:18px/1.5 Georgia,serif;max-width:680px;margin:40px auto;color:#07172a}h1{font-size:30px;border-bottom:2px solid #b8975a;padding-bottom:10px}h2{font-size:22px;margin:26px 0 4px}p{margin:0}footer{margin-top:40px;font-size:13px;color:#667}</style><h1>Simpanan AKSARA</h1>${saved.map(item => `<h2>${esc(item.title)}</h2><p>${esc(item.text)}</p>`).join('')}<footer>AKSARA · AI Bahasa &amp; Warisan Melayu</footer>`);
    win.document.close(); win.focus(); win.print();
  }

  /* ---------- Suara ---------- */
  let speakingKey = $state('');
  let micOn = $state(false);
  let micSupported = $state(false);
  let micNotice = $state('');
  let recognition: any;
  const malayName = /yasmin|osman|amira|rizwan|aminah|melayu|malay/i;
  /* Pilih suara terbaik: Melayu (ms) dahulu, lebih disukai suara "Natural/Online"; jika tiada, Indonesia (id) yang paling hampir. */
  function pickVoice(voices: SpeechSynthesisVoice[]) {
    const score = (v: SpeechSynthesisVoice) => {
      const lang = v.lang.replace('_', '-').toLowerCase();
      let n = 0;
      if (lang.startsWith('ms') || malayName.test(v.name)) n += 100;
      else if (lang.startsWith('id')) n += 50;
      else return -1;
      if (/natural|online/i.test(v.name)) n += 20;
      if (/google/i.test(v.name)) n += 10;
      if (/ms-my/.test(lang)) n += 5;
      return n;
    };
    const best = voices.map(v => [v, score(v)] as const).filter(([, n]) => n > 0).sort((x, y) => y[1] - x[1])[0];
    return best?.[0];
  }
  /* Bacaan lebih lancar: "1) ..." jadi "satu, ...", buang simbol yang dibaca pelik. */
  const spoken = (text: string) => text
    .replace(/\b(\d{1,2})\)\s*/g, (_, d) => `${['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'lapan', 'sembilan', 'sepuluh'][+d] || d}, `)
    .replace(/[“”"]/g, '').replace(/\s*;\s*/g, '. ').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  async function loadVoices(synth: SpeechSynthesis) {
    let voices = synth.getVoices();
    if (voices.length) return voices;
    await new Promise<void>(resolve => { const done = () => { synth.removeEventListener('voiceschanged', done); resolve(); }; synth.addEventListener('voiceschanged', done); setTimeout(done, 800); });
    return synth.getVoices();
  }
  async function speak(key: string, text: string) {
    if (!('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    if (speakingKey === key) { synth.cancel(); speakingKey = ''; return; }
    synth.cancel();
    speakingKey = key;
    const voice = pickVoice(await loadVoices(synth));
    if (speakingKey !== key) return;
    const utter = new SpeechSynthesisUtterance(spoken(text));
    utter.lang = voice?.lang ?? 'ms-MY'; if (voice) utter.voice = voice; utter.rate = 0.95;
    utter.onend = utter.onerror = () => { if (speakingKey === key) speakingKey = ''; };
    synth.speak(utter);
  }
  function toggleMic() {
    const Rec = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
    if (!Rec) { micNotice = 'Pelayar ini tidak menyokong input suara.'; return; }
    if (micOn) { recognition?.stop(); return; }
    micNotice = ''; recognition = new Rec(); recognition.lang = 'ms-MY'; recognition.interimResults = true; recognition.maxAlternatives = 1;
    recognition.onresult = (event: any) => { question = Array.from(event.results as ArrayLike<any>).map(r => r[0].transcript).join(' ').slice(0, 600); suggestions = []; };
    recognition.onerror = (event: any) => { micNotice = event.error === 'not-allowed' ? 'Akses mikrofon ditolak.' : 'Suara tidak dapat dikenali. Cuba lagi.'; };
    recognition.onend = () => { micOn = false; };
    try { recognition.start(); micOn = true; } catch { micOn = false; }
  }

  /* ---------- Cadangan semasa menaip ---------- */
  let suggestions = $state<Proverb[]>([]);
  let suggestCursor = $state(-1);
  let suggestTimer: ReturnType<typeof setTimeout>;
  let abortSuggest: AbortController | undefined;
  function onType() {
    clearTimeout(suggestTimer); abortSuggest?.abort(); suggestCursor = -1;
    const term = question.replace(/^apakah maksud( peribahasa)?/i, '').replace(/\?$/, '').trim();
    if (term.length < 2) { suggestions = []; return; }
    suggestTimer = setTimeout(async () => {
      abortSuggest = new AbortController();
      try {
        const response = await fetch(`/api/collection?q=${encodeURIComponent(term)}&field=proverb`, { signal: abortSuggest.signal });
        if (!response.ok) return;
        const body = await response.json();
        const lower = norm(term);
        suggestions = (body.entries as Proverb[]).sort((a, b) => Number(!norm(a.proverb).startsWith(lower)) - Number(!norm(b.proverb).startsWith(lower)) || a.proverb.length - b.proverb.length).slice(0, 5);
      } catch { /* aborted */ }
    }, 120);
  }
  function pickSuggestion(entry: Proverb) {
    question = `Apakah maksud peribahasa ${entry.proverb.toLowerCase()}?`; picked = entry.proverb; suggestions = []; suggestCursor = -1; inputEl?.focus();
  }
  function questionKey(event: KeyboardEvent) {
    if (!suggestions.length) return;
    if (event.key === 'ArrowDown') { event.preventDefault(); suggestCursor = (suggestCursor + 1) % suggestions.length; }
    else if (event.key === 'ArrowUp') { event.preventDefault(); suggestCursor = (suggestCursor - 1 + suggestions.length) % suggestions.length; }
    else if (event.key === 'Enter' && suggestCursor >= 0) { event.preventDefault(); pickSuggestion(suggestions[suggestCursor]); }
    else if (event.key === 'Escape') { suggestions = []; }
  }

  /* ---------- Kongsi ---------- */
  let posterDialog: HTMLDialogElement;
  let posterCanvas = $state<HTMLCanvasElement>();
  let poster = $state({ title: '', text: '', q: '' });
  let shareNotice = $state('');
  const canShare = $derived(mounted && typeof navigator !== 'undefined' && 'share' in navigator);
  const linkFor = (q: string) => `${location.origin}${location.pathname}?q=${encodeURIComponent(q)}`;
  async function openPoster(title: string, text: string, q: string) {
    poster = { title, text, q }; shareNotice = '';
    posterDialog.showModal(); await tick(); await drawPoster();
  }
  function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
    const lines: string[] = []; let line = '';
    for (const word of text.split(/\s+/)) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > width && line) { lines.push(line); line = word; } else line = test;
    }
    if (line) lines.push(line); return lines;
  }
  async function drawPoster() {
    const c = posterCanvas; if (!c) return;
    await Promise.all([document.fonts.load('500 80px "Cormorant Garamond"'), document.fonts.load('600 30px Cinzel'), document.fonts.load('500 30px "Inter Variable"')]).catch(() => {});
    const W = 1080, H = 1350; c.width = W; c.height = H;
    const ctx = c.getContext('2d')!;
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0b2240'); bg.addColorStop(1, '#07172a');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 3; ctx.strokeRect(40, 40, W - 80, H - 80);
    ctx.lineWidth = 1; ctx.strokeRect(56, 56, W - 112, H - 112);
    const logo = new Image(); logo.src = '/aksara-icon.png';
    await new Promise(res => { logo.onload = logo.onerror = () => res(null); });
    if (logo.naturalWidth) ctx.drawImage(logo, W / 2 - 55, 100, 110, 110);
    ctx.textAlign = 'center'; ctx.fillStyle = '#c9a45c'; ctx.font = '600 34px Cinzel, serif';
    ctx.fillText('AKSARA', W / 2, 262);
    ctx.fillStyle = '#e8d9b0'; ctx.font = '500 20px "Inter Variable", Inter, sans-serif'; ctx.fillText('PERIBAHASA MELAYU', W / 2, 300);
    // paper card
    const cx = 96, cy = 340, cw = W - 192, ch = 760;
    ctx.fillStyle = '#f2e6c9'; ctx.fillRect(cx, cy, cw, ch);
    ctx.strokeStyle = '#b8975a'; ctx.lineWidth = 2; ctx.strokeRect(cx + 14, cy + 14, cw - 28, ch - 28);
    const inner = cw - 120;
    let ts = 92; let tl: string[] = [];
    for (; ts >= 44; ts -= 4) { ctx.font = `500 ${ts}px "Cormorant Garamond", Georgia, serif`; tl = wrap(ctx, poster.title, inner); if (tl.length * ts * 1.1 <= 260) break; }
    let ms = 44; let ml: string[] = [];
    for (; ms >= 26; ms -= 2) { ctx.font = `500 ${ms}px "Cormorant Garamond", Georgia, serif`; ml = wrap(ctx, poster.text, inner); if (ml.length * ms * 1.32 <= 330) break; }
    const blockH = tl.length * ts * 1.1 + 20 + 2 + 40 + 24 + ml.length * ms * 1.32;
    let y = cy + (ch - blockH) / 2 + ts * 0.85;
    ctx.fillStyle = '#07172a'; ctx.font = `500 ${ts}px "Cormorant Garamond", Georgia, serif`;
    for (const l of tl) { ctx.fillText(l, W / 2, y); y += ts * 1.1; }
    y += 6; ctx.fillStyle = '#b8975a'; ctx.fillRect(W / 2 - 60, y, 120, 2); y += 42;
    ctx.fillStyle = '#065f56'; ctx.font = '600 18px "Inter Variable", Inter, sans-serif'; ctx.fillText('MAKSUD', W / 2, y); y += 26 + ms * 0.8;
    ctx.fillStyle = '#1b2b40'; ctx.font = `500 ${ms}px "Cormorant Garamond", Georgia, serif`;
    for (const l of ml) { ctx.fillText(l, W / 2, y); y += ms * 1.32; }
    ctx.fillStyle = '#e8d9b0'; ctx.font = '500 24px "Inter Variable", Inter, sans-serif';
    ctx.fillText('Tanya AKSARA · AI Bahasa & Warisan Melayu', W / 2, 1180);
    ctx.fillStyle = '#c9a45c'; ctx.font = '500 20px "Inter Variable", Inter, sans-serif'; ctx.fillText(location.host, W / 2, 1222);
  }
  const posterBlob = () => new Promise<Blob | null>(res => posterCanvas?.toBlob(res, 'image/png'));
  async function downloadPoster() {
    const blob = await posterBlob(); if (!blob) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'aksara-peribahasa.png'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  async function sharePoster() {
    const blob = await posterBlob(); const url = linkFor(poster.q);
    try {
      const file = blob ? new File([blob], 'aksara-peribahasa.png', { type: 'image/png' }) : null;
      if (file && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: poster.title, text: `${poster.title} — ${poster.text}`, url });
      else await navigator.share({ title: poster.title, text: `${poster.title} — ${poster.text}`, url });
    } catch { /* cancelled */ }
  }
  async function copyLink() {
    try { await navigator.clipboard.writeText(linkFor(poster.q)); shareNotice = 'Pautan disalin.'; } catch { shareNotice = linkFor(poster.q); }
  }

  /* ---------- Penapis buku ---------- */
  let bookTab = $state<'all' | 'saved'>('all');
  let fq = $state('');
  let fscope = $state<'all' | 'proverb' | 'meaning'>('all');
  let flen = $state<'' | 'short' | 'mid' | 'long'>('');
  let viewTotal = $state(untrack(() => data.count));
  let viewLetters = $state<Record<string, number>>(untrack(() => ({ ...data.letters })));
  let viewVersion = 0;
  let filterTimer: ReturnType<typeof setTimeout>;
  const filtersActive = $derived(!!fq.trim() || !!flen);
  const filterQS = () => `q=${encodeURIComponent(fq.trim().slice(0, 100))}&field=${fscope}&len=${flen}`;

  function onFilter() { clearTimeout(filterTimer); filterTimer = setTimeout(applyFilters, 260); }
  async function applyFilters() {
    if (flipping) { filterTimer = setTimeout(applyFilters, 200); return; }
    const version = ++viewVersion;
    loadedChunks.clear(); bookCache = {}; bookIdx = 0;
    if (!filtersActive) {
      data.collection.entries.forEach((entry, i) => { bookCache[i] = entry; });
      loadedChunks.add(0); viewTotal = data.count; viewLetters = { ...data.letters }; return;
    }
    bookBusy = true;
    try {
      const response = await fetch(`/api/collection?${filterQS()}&offset=0`);
      if (!response.ok) throw new Error('filter');
      const body = await response.json();
      if (version !== viewVersion) return;
      body.entries.forEach((entry: Proverb, i: number) => { bookCache[i] = entry; });
      loadedChunks.add(0); viewTotal = body.total; viewLetters = body.starts;
    } catch { /* keep the previous view */ } finally { if (version === viewVersion) bookBusy = false; }
  }
  function setScope(value: typeof fscope) { fscope = value; if (fq.trim()) applyFilters(); }
  function setLen(value: typeof flen) { flen = value; applyFilters(); }
  function resetFilters() { fq = ''; fscope = 'all'; flen = ''; clearTimeout(filterTimer); applyFilters(); }

  const dailyDate = new Date(untrack(() => data.daily.date) + 'T12:00:00Z').toLocaleDateString('ms-MY', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const dailyQuestion = untrack(() => `Apakah maksud peribahasa ${data.daily.proverb.toLowerCase()}?`);

  /* ---------- Maklum balas jawapan ---------- */
  let fb = $state({ vote: '' as '' | 'up' | 'down', noteOpen: false, note: '', sent: false, busy: false, error: '' });
  async function sendFeedback(vote: 'up' | 'down') {
    if (!result || fb.busy || fb.sent) return;
    fb.vote = vote; fb.error = '';
    if (vote === 'down' && !fb.noteOpen) { fb.noteOpen = true; return; }
    fb.busy = true;
    try {
      const response = await fetch('/api/feedback', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vote, note: vote === 'down' ? fb.note : '', question: result.question, answer: result.answer, sources: result.sources.slice(0, 3).map(source => source.proverb), topK: asked.topK, lora: asked.lora, extraction: asked.extraction })
      });
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || 'Maklum balas belum dapat dihantar.');
      fb.sent = true;
    } catch (cause) { fb.error = cause instanceof Error ? cause.message : 'Maklum balas belum dapat dihantar.'; }
    finally { fb.busy = false; }
  }

  const bookLeft = $derived(bookCache[bookIdx]);
  const bookRight = $derived(bookCache[bookIdx + 1]);
  const bookThird = $derived(Math.min(2, Math.floor((bookIdx / Math.max(1, viewTotal)) * 3)));
  const activeLetter = $derived(bookLeft?.proverb.charAt(0).toLocaleUpperCase('ms') ?? '');

  async function ensureEntry(index: number) {
    if (index < 0 || index >= viewTotal) return;
    const chunk = Math.floor(index / 24) * 24;
    if (loadedChunks.has(chunk)) return;
    loadedChunks.add(chunk);
    const version = viewVersion;
    try {
      const response = await fetch(`/api/collection?${filterQS()}&offset=${chunk}`);
      if (!response.ok) throw new Error('chunk');
      const body = await response.json();
      if (version !== viewVersion) return;
      body.entries.forEach((entry: Proverb, i: number) => { bookCache[chunk + i] = entry; });
    } catch { loadedChunks.delete(chunk); throw new Error('Halaman buku belum dapat dimuatkan.'); }
  }

  async function turn(dir: 'next' | 'prev', to?: number) {
    if (flipping || bookBusy) return;
    const target = to ?? bookIdx + (dir === 'next' ? 2 : -2);
    if (target < 0 || target >= viewTotal || target === bookIdx) return;
    bookBusy = true;
    try { await Promise.all([ensureEntry(target), ensureEntry(target + 1)]); } catch { bookBusy = false; return; }
    const small = window.matchMedia('(max-width: 760px)').matches;
    if (!motionEnabled || small || to !== undefined) { bookIdx = target; bookBusy = false; return; }
    flipping = { dir, target };
    await tick();
    if (leafEl) {
      const animation = animate(leafEl, { rotateY: dir === 'next' ? [0, -180] : [0, 180] }, { duration: 0.85, ease: [0.45, 0.05, 0.25, 1] });
      try { await animation.finished; } catch { /* interrupted */ }
    }
    bookIdx = target; flipping = null; bookBusy = false;
  }

  function goLetter(letter: string) {
    const offset = viewLetters[letter];
    if (offset === undefined) return;
    turn('next', Math.floor(offset / 2) * 2);
  }

  function bookKey(event: KeyboardEvent) {
    if (!(event.target as HTMLElement)?.closest?.('.book-section') || (event.target as HTMLElement).matches('input,textarea,select')) return;
    if (event.key === 'ArrowRight') { event.preventDefault(); turn('next'); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); turn('prev'); }
  }

  untrack(() => data.collection.entries).forEach((entry, i) => { bookCache[i] = entry; });
  loadedChunks.add(0);

  onMount(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    let preference: string | null = null;
    try { preference = localStorage.getItem('aksara-motion'); } catch { /* Browser storage may be disabled. */ }
    motionEnabled = !media.matches && preference !== 'off';
    const change = () => { if (media.matches) motionEnabled = false; };
    media.addEventListener('change', change);
    mounted = true;
    updateNav();
    try {
      const savedTheme = localStorage.getItem('aksara-theme'); const savedScale = parseFloat(localStorage.getItem('aksara-scale') ?? '');
      if (savedTheme === 'cerah' || savedTheme === 'gelap') theme = savedTheme;
      if (savedScale >= 0.9 && savedScale <= 1.25) textScale = savedScale;
    } catch { /* optional */ }
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(historyKey) ?? '[]');
      if (Array.isArray(saved)) history = saved.filter(isHistoryItem);
    } catch { /* History is optional when browser storage is unavailable. */ }
    try {
      const list: unknown = JSON.parse(localStorage.getItem(savedKey) ?? '[]');
      if (Array.isArray(list)) saved = list.filter((i): i is Saved => !!i && typeof i.title === 'string' && typeof i.text === 'string');
    } catch { /* Bookmarks optional. */ }
    micSupported = !!((window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition);
    const shared = new URLSearchParams(location.search).get('q')?.trim().slice(0, 600);
    if (shared) {
      question = shared;
      tick().then(() => { document.getElementById('soalan-card')?.scrollIntoView({ behavior: 'instant', block: 'start' }); ask(); });
    }
    return () => {
      clearTimeout(suggestTimer); clearTimeout(filterTimer); abortSuggest?.abort(); recognition?.abort?.(); window.speechSynthesis?.cancel();
      media.removeEventListener('change', change);
      clearTimeout(searchTimer); clearTimeout(copyTimer);
      abortSearch?.abort(); abortAnswer?.abort();
    };
  });

  $effect(() => {
    if (!mounted || !motionEnabled) return;
    const intro = animate('.hero-reveal', { opacity: [0, 1], y: [24, 0] }, { duration: 1.1, delay: stagger(0.12), ease: [0.16, 1, 0.3, 1] });
    const running: ReturnType<typeof animate>[] = [];
    const stop = inView('[data-reveal]', (element) => {
      running.push(animate(element, { opacity: [0, 1], y: [32, 0] }, { duration: 0.85, ease: [0.16, 1, 0.3, 1] }));
    }, { margin: '0px 0px -30px 0px' });
    return () => { intro.complete(); stop(); running.forEach((animation) => animation.complete()); };
  });

  $effect(() => {
    if (!mounted || !motionEnabled) return;
    const timer = setInterval(() => { if (!acroHold) acroActive = (acroActive + 1) % acronym.length; }, 2300);
    const running: ReturnType<typeof animate>[] = [];
    const stop = inView('.acro', (element) => {
      running.push(animate(element.querySelectorAll('.acro-letter'), { opacity: [0, 1], y: [60, 0], scale: [0.85, 1] }, { duration: 0.9, delay: stagger(0.13), ease: [0.16, 1, 0.3, 1] }));
      running.push(animate(element.querySelectorAll('.acro-word, .acro-rule'), { opacity: [0, 1], y: [14, 0] }, { duration: 0.7, delay: stagger(0.13, { startDelay: 0.5 }), ease: [0.16, 1, 0.3, 1] }));
    }, { margin: '0px 0px -80px 0px' });
    return () => { clearInterval(timer); stop(); running.forEach((animation) => animation.complete()); };
  });

  $effect(() => {
    if (!mounted) return;
    document.documentElement.dataset.theme = theme === 'klasik' ? '' : theme;
    document.documentElement.style.setProperty('--ts', String(textScale));
    try { localStorage.setItem('aksara-theme', theme); localStorage.setItem('aksara-scale', String(textScale)); } catch { /* optional */ }
  });
  $effect(() => {
    if (!displayOpen) return;
    const close = (event: Event) => { if (!(event.target as HTMLElement).closest?.('.display-wrap')) displayOpen = false; };
    const esc = (event: KeyboardEvent) => { if (event.key === 'Escape') displayOpen = false; };
    window.addEventListener('pointerdown', close); window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointerdown', close); window.removeEventListener('keydown', esc); };
  });

  function toggleMotion() {
    motionEnabled = !motionEnabled;
    try { localStorage.setItem('aksara-motion', motionEnabled ? 'on' : 'off'); } catch { /* Nonessential preference. */ }
  }

  async function choose(proverb: string) {
    question = `Apakah maksud peribahasa ${proverb.toLowerCase()}?`; picked = proverb; suggestions = [];
    collectionDialog?.close();
    await tick();
    document.getElementById('soalan-card')?.scrollIntoView({ behavior: motionEnabled ? 'smooth' : 'instant', block: 'start' });
    inputEl?.focus({ preventScroll: true });
  }

  function rotateSuggestion(index: number) {
    const visible = new Set(sampleQuestions.map(value => value.toLocaleLowerCase('ms')));
    for (let attempt = 0; attempt < suggestionPool.length; attempt++) {
      const replacement = suggestionPool[suggestionCursor];
      suggestionCursor = (suggestionCursor + 1) % suggestionPool.length;
      if (!visible.has(replacement.toLocaleLowerCase('ms'))) {
        sampleQuestions[index] = replacement;
        break;
      }
    }
  }

  function submit(event: SubmitEvent) { event.preventDefault(); ask(); }

  async function ask() {
    suggestions = [];
    if (busy || !question.trim()) return;
    const suggestionIndex = sampleQuestions.findIndex(proverb =>
      `Apakah maksud peribahasa ${proverb.toLowerCase()}?`.toLocaleLowerCase('ms') === question.trim().toLocaleLowerCase('ms')
    );
    asked = { topK, lora, extraction }; error = ''; result = null; busy = true; elapsed = 0; tab = 'answer'; copyNotice = ''; fb = { vote: '', noteOpen: false, note: '', sent: false, busy: false, error: '' };
    const start = Date.now();
    const interval = setInterval(() => { elapsed = Math.floor((Date.now() - start) / 1000); }, 1000);
    abortAnswer = new AbortController();
    const timeout = setTimeout(() => abortAnswer?.abort(), 130_000);
    try {
      const response = await fetch('/api/answer', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: abortAnswer.signal,
        body: JSON.stringify({ question, topK, extraction, lora })
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Jawapan belum tersedia. Sila cuba lagi.');
      result = body;
      if (result) {
        history = [{ answer: result, settings: { ...asked } }, ...history];
        persistHistory();
        if (suggestionIndex !== -1) rotateSuggestion(suggestionIndex);
      }
      await tick();
      resultEl?.scrollIntoView({ behavior: motionEnabled ? 'smooth' : 'instant', block: 'nearest' });
    } catch (cause) {
      error = cause instanceof Error && cause.name !== 'AbortError' ? cause.message : 'Sambungan mengambil masa terlalu lama. Sila cuba lagi.';
    } finally { clearInterval(interval); clearTimeout(timeout); busy = false; }
  }

  function isHistoryItem(value: unknown): value is HistoryItem {
    if (!value || typeof value !== 'object') return false;
    const item = value as HistoryItem;
    const answer = item.answer;
    const settings = item.settings;
    return !!answer && !!settings
      && ['question', 'answer', 'context', 'latency', 'model'].every(key => typeof answer[key as keyof Answer] === 'string')
      && Array.isArray(answer.sources)
      && answer.sources.every(source => source && typeof source.proverb === 'string' && typeof source.meaning === 'string' && Number.isFinite(source.rank) && Number.isFinite(source.score))
      && Number.isInteger(settings.topK) && settings.topK >= 1 && settings.topK <= 5
      && typeof settings.lora === 'boolean' && typeof settings.extraction === 'boolean';
  }

  function persistHistory() {
    try {
      if (history.length) sessionStorage.setItem(historyKey, JSON.stringify(history));
      else sessionStorage.removeItem(historyKey);
    } catch { /* Keep the in-memory history if storage is blocked or full. */ }
  }

  function clearHistory() {
    history = [];
    persistHistory();
  }

  async function copyAnswer() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(`${result.question}\n\n${result.answer}\n\nAKSARA · Warisan Melayu`);
      copied = true; copyNotice = 'Jawapan disalin.';
      clearTimeout(copyTimer); copyTimer = setTimeout(() => { copied = false; copyNotice = ''; }, 2500);
    } catch { copyNotice = 'Salinan automatik tidak tersedia. Pilih teks jawapan untuk menyalinnya.'; }
  }

  async function loadCollection(offset = 0) {
    const id = ++requestCounter;
    abortSearch?.abort(); abortSearch = new AbortController();
    collectionBusy = true; collectionError = '';
    try {
      const response = await fetch(`/api/collection?q=${encodeURIComponent(collectionSearch)}&offset=${offset}`, { signal: abortSearch.signal });
      if (!response.ok) throw new Error('Koleksi belum dapat dimuatkan. Cuba sekali lagi.');
      const body = await response.json();
      if (id === requestCounter) { collectionItems = body.entries; collectionTotal = body.total; pageOffset = offset; }
    } catch (cause) {
      if (cause instanceof Error && cause.name !== 'AbortError') collectionError = cause.message;
    } finally { if (id === requestCounter) collectionBusy = false; }
  }

  function searchCollection() {
    // Invalidate a previous request before the debounce starts.
    requestCounter++; abortSearch?.abort();
    clearTimeout(searchTimer); searchTimer = setTimeout(() => loadCollection(), 250);
  }

  function openCollection() { collectionDialog.showModal(); }
</script>

<svelte:window onkeydown={bookKey} onclick={goTo} onscroll={updateNav} onresize={updateNav} />
<svelte:head>
  <title>AKSARA · AI Bahasa & Warisan Melayu</title>
  <meta name="description" content="Terokai makna peribahasa dan warisan Melayu bersama AKSARA, pembantu AI berpandukan korpus warisan." />
</svelte:head>

<div class="site" class:motion-paused={!motionEnabled}>
  <a class="skip-link" href="#soalan-card">Terus ke ruang pertanyaan</a>
  <div class="nav-shell dark-zone" class:scrolled={navScrolled}><div class="page">
    <header class="navbar" id="utama">
      <a class="brand" href="#utama" aria-label="AKSARA — halaman utama"><Logo size={56} /><span><strong>AKSARA</strong></span></a>
      <nav aria-label="Navigasi utama" bind:this={navEl}><span class="nav-pill" class:on={pill.ready} style:transform="translateX({pill.x}px)" style:width="{pill.w}px" aria-hidden="true"></span>{#each navLinks as [href, label], i}<a href={href} class:nav-active={navActive === i} aria-current={navActive === i ? 'location' : undefined}>{label}</a>{/each}</nav>
      <div class="nav-actions">
        <div class="display-wrap">
          <button class="display-btn" onclick={() => displayOpen = !displayOpen} aria-expanded={displayOpen} aria-controls="display-menu" aria-label="Paparan dan saiz tulisan"><Icon name="type" size={18}/></button>
          {#if displayOpen}
            <div class="display-menu" id="display-menu" role="dialog" aria-label="Paparan dan saiz tulisan">
              <h3>Paparan</h3>
              <div class="seg" role="group" aria-label="Tema">{#each [['klasik', 'Klasik'], ['cerah', 'Cerah'], ['gelap', 'Gelap']] as [id, label]}<button type="button" class:on={theme === id} aria-pressed={theme === id} onclick={() => theme = id as typeof theme}>{label}</button>{/each}</div>
              <h3>Saiz tulisan</h3>
              <div class="seg" role="group" aria-label="Saiz tulisan">{#each [[0.92, 'Kecil'], [1, 'Biasa'], [1.1, 'Besar'], [1.2, 'Lebih besar']] as [value, label]}<button type="button" class:on={textScale === value} aria-pressed={textScale === value} onclick={() => textScale = value as number}>{label}</button>{/each}</div>
              <p class="display-note">Pilihan anda disimpan dalam pelayar ini.</p>
            </div>
          {/if}
        </div>
        <button class="motion-toggle" onclick={toggleMotion} aria-label={motionEnabled ? 'Jeda animasi' : 'Hidupkan animasi'} aria-pressed={!motionEnabled}><Icon name={motionEnabled ? 'pause' : 'play'} size={16}/></button>
        <a class="btn-gold" href="#soalan-card">Cuba Sekarang <Icon name="arrow" size={18}/></a>
      </div>
    </header>
  </div></div>
  <div class="page dark-zone">

    <section class="hero" aria-labelledby="hero-title">
      <div class="hero-text">
        <h1 id="hero-title" class="hero-reveal">Setiap kata,<br />sebuah <em>warisan.</em></h1>
        <p class="lede hero-reveal">Terokai khazanah peribahasa Melayu bersama pembantu AI, dengan jawapan berpandukan korpus warisan kita.</p>
        <div class="hero-buttons hero-reveal"><a class="btn-teal" href="#soalan-card"><Icon name="send" size={20}/> Tanya AKSARA</a><button class="link-btn" onclick={openCollection}>Teroka {data.count.toLocaleString('ms-MY')} peribahasa <Icon name="arrow" size={18}/></button></div>
        <aside class="daily hero-reveal" aria-labelledby="daily-title">
          <p class="daily-kicker" id="daily-title"><Icon name="bulb" size={16}/> Peribahasa hari ini <time datetime={data.daily.date}>{dailyDate}</time></p>
          <p class="daily-proverb">{data.daily.proverb}</p>
          <p class="daily-meaning">{data.daily.meaning}</p>
          <div class="daily-actions">
            <button type="button" class="tool" class:fav={isSaved(data.daily.proverb)} aria-pressed={isSaved(data.daily.proverb)} aria-label={isSaved(data.daily.proverb) ? 'Buang peribahasa hari ini daripada simpanan' : 'Simpan peribahasa hari ini'} onclick={() => toggleSave(data.daily.proverb, data.daily.meaning)}><Icon name={isSaved(data.daily.proverb) ? 'starfill' : 'star'} size={18}/></button>
            <button type="button" class="tool" aria-label="Dengar peribahasa hari ini" onclick={() => speak('daily', `${data.daily.proverb}. Maksud: ${data.daily.meaning}`)}><Icon name={speakingKey === 'daily' ? 'pause' : 'speaker'} size={18}/></button>
            <button type="button" class="link-btn" onclick={() => openPoster(data.daily.proverb, data.daily.meaning, dailyQuestion)}><Icon name="share" size={16}/> Kongsi kad</button>
            <button type="button" class="link-btn" onclick={() => choose(data.daily.proverb)}>Tanya AKSARA <Icon name="arrow" size={16}/></button>
          </div>
        </aside>
      </div>
      <div class="scribe hero-reveal" role="img" aria-label="Buku terbuka dan pena bulu yang menulis dengan tangan">
        <Book3D motion={motionEnabled} />
      </div>
    </section>
  </div>

  <div class="batik-band" aria-hidden="true"></div>

  <section class="about-wrap dark-zone">
    <div class="page">
    <section class="about" id="tentang" data-reveal>
      <div class="about-main"><img class="about-mark" src="/aksara-mark.png" alt="Logo AKSARA" width="352" height="318" /><h2>Bahasa menghubungkan <em>kita dengan warisan.</em></h2><p>AKSARA membantu anda meneroka makna peribahasa dan simpulan bahasa Melayu melalui pencarian korpus dan jawapan AI.</p></div>
      <ol class="about-list"><li class="about-head" aria-hidden="true">Di sebalik AKSARA</li>{#each features as feature}<li><div><h3>{feature.title}</h3><p>{feature.text}</p></div></li>{/each}</ol>
      <div class="status" role="status" aria-live="polite">
        <p class="status-line"><i class:live={busy} class:bad={!!error}></i>{busy ? 'Sedang menyediakan jawapan…' : error ? 'Jawapan tidak dapat dijana' : result ? 'Jawapan tersedia' : 'Sedia menerima soalan'}</p>
        <dl><div><dt>Model</dt><dd>Qwen + LoRA</dd></div><div><dt>Kaedah</dt><dd>Penjanaan Terimbuh Capaian (RAG)<small class="en">Retrieval-Augmented Generation</small></dd></div><div><dt>Sumber</dt><dd>Korpus Warisan Melayu</dd></div>
          {#if result}<div><dt>Masa respons</dt><dd>{result.latency}</dd></div><div><dt>Top-k</dt><dd>{asked.topK}</dd></div><div><dt>Adapter LoRA</dt><dd>{asked.lora ? 'Diminta (tidak disahkan)' : 'Tidak diminta'}</dd></div>{/if}</dl>
      </div>
    </section>
    </div>
  </section>

  <section class="acro dark-zone" id="akronim" aria-labelledby="acro-title">
    <div class="page">
      <h2 id="acro-title" class="sr-only">AKSARA: Aplikasi Kecerdasan untuk Sumber dan Akses Rujukan Alam Melayu</h2>
      <ol class="acro-row" onmouseenter={() => acroHold = true} onmouseleave={() => acroHold = false}>
        {#each acronym as item, i}
          <li class="acro-col" class:on={acroActive === i}>
            <button onmouseenter={() => acroActive = i} onfocus={() => { acroActive = i; acroHold = true; }} onblur={() => acroHold = false} aria-label={`${item.l}${item.rest}: ${item.note}`}>
              <span class="acro-letter" aria-hidden="true">{item.l}</span>
              <span class="acro-rule" aria-hidden="true"></span>
              <span class="acro-word" aria-hidden="true"><b>{item.l}</b>{item.rest}</span>
              <span class="acro-note" aria-hidden="true">{item.note}</span>
            </button>
          </li>
        {/each}
      </ol>
      <p class="acro-sentence" aria-hidden="true">{#each sentence as w}<span class:link={w.i === undefined} class:hot={w.i !== undefined && acroActive === w.i}>{#if w.i !== undefined}<b>{w.t[0]}</b>{w.t.slice(1)}{:else}{w.t}{/if}</span>{' '}{/each}</p>
    </div>
  </section>

  <div class="batik-band" aria-hidden="true"></div>

  <section class="paper" id="soalan-card" aria-labelledby="ask-title">
    <div class="page paper-grid">
      <header class="paper-head" data-reveal>
        <h2 id="ask-title">Tanya AKSARA</h2>
        <section class="guide-box" aria-labelledby="guide-title">
          <p class="guide-head"><Icon name="doc" size={18}/> Panduan &amp; Dokumentasi</p>
          <div class="guide-body">
            <h3 id="guide-title">Meneroka bersama AKSARA</h3>
            <ol>{#each guide as step}<li>{step}</li>{/each}</ol>
          </div>
        </section>
        <aside class="question-history" aria-labelledby="history-title">
          <div class="history-heading"><h3 id="history-title"><Icon name="chat" size={16}/> Soalan terdahulu</h3>{#if history.length}<button type="button" onclick={clearHistory} disabled={busy}>Kosongkan</button>{/if}</div>
          {#if history.length}
            <ol class="history-list" class:expanded={historyOpen}>{#each shownHistory as item}<li class:history-active={result === item.answer}>
              <p class="history-question">{item.answer.question}</p>
              <p class="history-answer">{item.answer.answer}</p>
            </li>{/each}</ol>
            {#if history.length > HISTORY_PREVIEW}
              <button type="button" class="history-more" aria-expanded={historyOpen} onclick={() => historyOpen = !historyOpen}>
                <Icon name="chevron" size={15}/> {historyOpen ? 'Tunjuk kurang' : `Tunjuk semua (${history.length - HISTORY_PREVIEW} lagi)`}
              </button>
            {/if}
          {:else}
            <p class="history-empty">Belum ada soalan. Soalan yang sudah dijawab akan muncul di sini.</p>
          {/if}
        </aside>
      </header>

      <div class="paper-card" data-reveal>
      <form class="paper-form" onsubmit={submit}>
        <label for="question">Soalan anda</label>
        <div class="q-wrap">
          <textarea bind:this={inputEl} id="question" bind:value={question} oninput={onType} onkeydown={questionKey} onblur={() => setTimeout(() => suggestions = [], 150)} required maxlength="600" rows="2" disabled={busy} placeholder="Apakah maksud peribahasa makan puji?" role="combobox" aria-expanded={suggestions.length > 0} aria-controls="q-suggest" aria-autocomplete="list" autocomplete="off"></textarea>
          {#if micSupported}<button type="button" class="mic-btn" class:on={micOn} onclick={toggleMic} disabled={busy} aria-pressed={micOn} aria-label={micOn ? 'Berhenti mendengar' : 'Tanya dengan suara'}><Icon name="mic" size={20}/></button>{/if}
          {#if suggestions.length}
            <ul class="type-suggest" id="q-suggest" role="listbox" aria-label="Cadangan daripada korpus">
              {#each suggestions as entry, i}<li role="option" aria-selected={suggestCursor === i} class:active={suggestCursor === i}><button type="button" tabindex="-1" onmousedown={(e) => { e.preventDefault(); pickSuggestion(entry); }}><strong>{entry.proverb}</strong><small>{entry.meaning}</small></button></li>{/each}
            </ul>
          {/if}
        </div>
        {#if micOn || micNotice}<p class="mic-note" role="status">{micOn ? 'Mendengar… sila bercakap.' : micNotice}</p>{/if}
        <div class="question-suggestions" id="contoh-soalan" role="group" aria-labelledby="suggestions-title">
          <span id="suggestions-title">Cuba tanya</span>
          <div class="suggestion-bubbles">{#each sampleQuestions as sample}<button type="button" onclick={() => choose(sample)} disabled={busy} aria-label={`Apakah maksud peribahasa ${sample.toLowerCase()}?`}>{sample}<Icon name="arrow" size={13}/></button>{/each}</div>
        </div>
        <div class="form-line">
          <button class="btn-teal big" type="submit" disabled={busy || !question.trim()}>{#if busy}<span class="spinner"></span> Menelusuri…{:else}<Icon name="send" size={20}/> Tanya AKSARA{/if}</button></div>


      </form>
    <div class="paper-result">
    <div class="answer-live" aria-live="polite" aria-atomic="true">
      {#if busy}<div class="notice"><span class="loading-thread"></span><p>{elapsed < 15 ? 'Menyusuri baris-baris warisan…' : 'Backend sedang menyediakan jawapan. Respons pertama mungkin lebih lama.'}</p><span>{elapsed}s</span></div>{/if}
      {#if error}<div class="notice error" role="alert"><b>Belum bertemu jawapan.</b><p>{error}</p><span>Tekan “Tanya AKSARA” untuk cuba semula.</span></div>{/if}
    </div>

    <section class="entry" bind:this={resultEl} aria-label="Hasil pertanyaan">
      <div class="tabs" role="tablist" aria-label="Paparan jawapan">
        {#each [['answer', 'Jawapan'], ['sources', 'Konteks diperoleh'], ['saved', 'Simpanan saya'], ['log', 'Log teknikal']] as [id, label]}
          <button id={`${id}-tab`} role="tab" aria-selected={tab === id} aria-controls={`${id}-content`} tabindex={tab === id ? 0 : -1} class:active={tab === id} onclick={() => tab = id as typeof tab}
            onkeydown={(event) => { const n = tabs.indexOf(tab); const next = event.key === 'ArrowRight' ? tabs[(n + 1) % tabs.length] : event.key === 'ArrowLeft' ? tabs[(n + tabs.length - 1) % tabs.length] : null; if (next) { event.preventDefault(); tab = next; document.getElementById(`${next}-tab`)?.focus(); } }}>
            {label}{#if id === 'sources' && result}<sup>{result.sources.length}</sup>{/if}{#if id === 'saved' && saved.length}<sup>{saved.length}</sup>{/if}</button>
        {/each}
      </div>

      {#if tab === 'answer'}
        <div id="answer-content" role="tabpanel" aria-labelledby="answer-tab" class="tab-body" tabindex="0">
          {#if result}
            <div class="definition" transition:fly={{ y: motionEnabled ? 14 : 0, duration: motionEnabled ? 400 : 0 }}>
              <p class="headword">{result.question}</p>
              <h3>{result.answer}</h3>
              <div class="def-foot"><span>Berpandukan korpus peribahasa Melayu. Semak petikan dalam tab Konteks diperoleh. <span class="copy-notice" role="status">{copyNotice}</span></span>
                <div class="act-row">
                  <button class="link-btn" class:fav={isSaved(result.question)} aria-pressed={isSaved(result.question)} onclick={() => result && toggleSave(result.question, result.answer, 'answer')}><Icon name={isSaved(result.question) ? 'starfill' : 'star'} size={16}/> {isSaved(result.question) ? 'Disimpan' : 'Simpan'}</button>
                  <button class="link-btn" onclick={() => result && speak('answer', result.answer)}><Icon name={speakingKey === 'answer' ? 'pause' : 'speaker'} size={16}/> {speakingKey === 'answer' ? 'Henti' : 'Dengar'}</button>
                  <button class="link-btn" onclick={() => result && openPoster(result.question, result.answer, result.question)}><Icon name="share" size={16}/> Kongsi</button>
                  <button class="link-btn" onclick={copyAnswer}><Icon name={copied ? 'check' : 'copy'} size={16}/> {copied ? 'Disalin' : 'Salin'}</button>
                </div></div>
              <div class="feedback" role="group" aria-label="Maklum balas jawapan">
                {#if fb.sent}
                  <p class="fb-thanks" role="status"><Icon name="check" size={16}/> Terima kasih. Maklum balas anda membantu pasukan memperbaiki AKSARA.</p>
                {:else}
                  <span class="fb-q">Adakah jawapan ini membantu?</span>
                  <button type="button" class="fb-btn" class:on={fb.vote === 'up'} aria-pressed={fb.vote === 'up'} disabled={fb.busy} onclick={() => sendFeedback('up')} aria-label="Ya, membantu"><Icon name="thumbup" size={18}/></button>
                  <button type="button" class="fb-btn" class:on={fb.vote === 'down'} aria-pressed={fb.vote === 'down'} disabled={fb.busy} onclick={() => sendFeedback('down')} aria-label="Tidak membantu"><Icon name="thumbdown" size={18}/></button>
                  {#if fb.noteOpen}
                    <form class="fb-note" onsubmit={(e) => { e.preventDefault(); sendFeedback('down'); }}>
                      <label class="sr-only" for="fb-note">Apa yang tidak betul? (pilihan)</label>
                      <input id="fb-note" bind:value={fb.note} maxlength="300" placeholder="Apa yang tidak betul? (pilihan)" />
                      <button type="submit" class="link-btn" disabled={fb.busy}>{fb.busy ? 'Menghantar…' : 'Hantar'}</button>
                    </form>
                  {/if}
                  {#if fb.error}<p class="fb-error" role="alert">{fb.error}</p>{/if}
                {/if}
              </div>
            </div>
          {:else}
            <p class="placeholder">Jawapan akan tercatat di sini, seperti entri dalam sebuah kamus.</p>
          {/if}
        </div>
      {:else if tab === 'sources'}
        <div id="sources-content" role="tabpanel" aria-labelledby="sources-tab" class="tab-body" tabindex="0">
          {#if result}
            <p class="note">Susunan asal daripada retriever. Skor ialah persamaan carian, bukan ukuran kepastian.</p>
            <ol class="footnotes">{#each result.sources as source}<li><span class="fn-no">{source.rank}</span><div><h4>{source.proverb}</h4><p>{source.meaning}</p></div><span class="fn-score">{source.score.toFixed(4)}</span></li>{/each}</ol>
          {:else}
            <p class="placeholder">Petikan korpus akan disenaraikan sebagai nota kaki selepas anda bertanya.</p>
          {/if}
        </div>
      {:else if tab === 'saved'}
        <div id="saved-content" role="tabpanel" aria-labelledby="saved-tab" class="tab-body" tabindex="0">
          {#if saved.length}
            <div class="saved-tools"><span>{saved.length} simpanan <span class="copy-notice" role="status">{savedNotice}</span></span><div class="act-row"><button class="link-btn" onclick={copySaved}><Icon name="copy" size={16}/> Salin semua</button><button class="link-btn" onclick={printSaved}><Icon name="print" size={16}/> Cetak</button></div></div>
            <ol class="footnotes saved-list">{#each saved as item}<li><span class="fn-no"><Icon name="starfill" size={14}/></span><div><h4>{item.title}</h4><p>{item.text}</p></div><button class="saved-x" onclick={() => toggleSave(item.title, item.text)} aria-label={`Buang ${item.title}`}><Icon name="close" size={16}/></button></li>{/each}</ol>
          {:else}
            <p class="placeholder">Tekan bintang pada mana-mana entri buku atau jawapan untuk menyimpannya di sini. Simpanan kekal dalam pelayar anda.</p>
          {/if}
        </div>
      {:else}
        <div id="log-content" role="tabpanel" aria-labelledby="log-tab" class="tab-body" tabindex="0">
          {#if result}
            <dl class="log"><div><dt>Soalan dihantar</dt><dd>{result.question}</dd></div><div><dt>Masa respons</dt><dd>{result.latency}</dd></div><div><dt>Status backend</dt><dd>{result.model}</dd></div></dl>
            <details class="technical"><summary>Lihat konteks asal</summary><pre>{result.context}</pre></details>
          {:else}
            <p class="placeholder">Laporan backend akan dipaparkan di sini.</p>
          {/if}
        </div>
      {/if}
    </section>
    </div>
        <details class="settings answer-settings"><summary><span><span class="settings-gear"><Icon name="settings" size={20}/></span> Tetapan lanjutan</span><Icon name="chevron" size={18}/></summary>
          <div class="settings-grid">
            <div class="setting"><label class="setting-title" for="picker">Pilih peribahasa</label>
              <div class="select-row"><select id="picker" bind:value={picked} disabled={busy}><option value="">— pilih —</option>{#each data.collection.entries as entry}<option value={entry.proverb}>{entry.proverb}</option>{/each}</select><button type="button" class="link-btn dark" disabled={!picked || busy} onclick={() => choose(picked)}>Guna</button></div></div>
            <div class="setting"><label class="setting-title" for="topk">Top-k retrieval</label>
              <div class="slider-row"><input id="topk" type="range" min="1" max="5" step="1" bind:value={topK} disabled={busy} style:--pct="{(topK - 1) * 25}%"/><output for="topk">{topK}</output></div></div>
            <div class="setting"><label class="switch-row"><span class="setting-title">Pengekstrakan glos tepat<small>Maksud tepat daripada korpus apabila tersedia (disyorkan).</small></span><input class="switch" type="checkbox" role="switch" bind:checked={extraction} disabled={busy}/></label></div>
            <div class="setting"><label class="switch-row"><span class="setting-title">Adapter LoRA<small>Dihantar sebagai tetapan kepada backend.</small></span><input class="switch" type="checkbox" role="switch" bind:checked={lora} disabled={busy}/></label></div>
          </div>
        </details>
      </div>
    </div>
  </section>

  <section class="book-section" id="koleksi" aria-labelledby="collection-title">
    <div class="page">
      <div class="book-head" data-reveal><h2 id="collection-title">Jelajah korpus</h2><button class="book-link" onclick={openCollection}>Lihat semua entri →</button></div>

      {#snippet leaf(entry: Proverb | undefined, n: number)}
        {#if entry}
          <p class="entry-label">Entri {(n + 1).toLocaleString('ms-MY')}</p>
          <h3>{entry.proverb}</h3>
          <hr />
          <p class="entry-meaning"><strong>Maksud:</strong> {entry.meaning}</p>
          <div class="leaf-tools">
            <button type="button" class="tool" class:fav={isSaved(entry.proverb)} aria-pressed={isSaved(entry.proverb)} aria-label={isSaved(entry.proverb) ? `Buang ${entry.proverb} daripada simpanan` : `Simpan ${entry.proverb}`} onclick={() => toggleSave(entry.proverb, entry.meaning)} tabindex={flipping ? -1 : 0}><Icon name={isSaved(entry.proverb) ? 'starfill' : 'star'} size={19}/></button>
            <button type="button" class="tool" aria-label={`Dengar ${entry.proverb}`} onclick={() => speak(`e${n}`, `${entry.proverb}. Maksud: ${entry.meaning}`)} tabindex={flipping ? -1 : 0}><Icon name={speakingKey === `e${n}` ? 'pause' : 'speaker'} size={19}/></button>
            <button type="button" class="tool" aria-label={`Kongsi ${entry.proverb}`} onclick={() => openPoster(entry.proverb, entry.meaning, `Apakah maksud peribahasa ${entry.proverb.toLowerCase()}?`)} tabindex={flipping ? -1 : 0}><Icon name="share" size={19}/></button>
          </div>
          <button class="entry-ask" onclick={() => choose(entry.proverb)} tabindex={flipping ? -1 : 0}>Tanya AKSARA tentang ini <Icon name="arrow" size={16}/></button>
          <span class="folio-no">{(n + 1).toLocaleString('ms-MY')}</span>
        {:else if n >= viewTotal}<p class="entry-label" aria-hidden="true">&nbsp;</p>{:else}<p class="entry-label">Memuatkan…</p>{/if}
      {/snippet}

      <div class="book-tabs" role="tablist" aria-label="Paparan korpus" data-reveal>
        <button role="tab" aria-selected={bookTab === 'all'} class:active={bookTab === 'all'} onclick={() => bookTab = 'all'}>Semua peribahasa</button>
        <button role="tab" aria-selected={bookTab === 'saved'} class:active={bookTab === 'saved'} onclick={() => bookTab = 'saved'}><Icon name={saved.length ? 'starfill' : 'star'} size={15}/> Simpanan saya{#if saved.length}<sup>{saved.length}</sup>{/if}</button>
      </div>

      {#if bookTab === 'saved'}
        <div class="saved-shelf" role="tabpanel">
          {#if saved.length}
            <div class="saved-tools"><span>{saved.length} simpanan <span class="copy-notice" role="status">{savedNotice}</span></span><div class="act-row"><button class="link-btn" onclick={copySaved}><Icon name="copy" size={16}/> Salin semua</button><button class="link-btn" onclick={printSaved}><Icon name="print" size={16}/> Cetak</button></div></div>
            <ul class="shelf-grid">{#each saved as item, i}
              <li class="shelf-card">
                <h3>{item.title}</h3><p>{item.text}</p>
                <div class="shelf-actions">
                  <button class="tool" aria-label={`Dengar ${item.title}`} onclick={() => speak(`s${i}`, `${item.title}. ${item.text}`)}><Icon name={speakingKey === `s${i}` ? 'pause' : 'speaker'} size={18}/></button>
                  <button class="tool" aria-label={`Kongsi ${item.title}`} onclick={() => openPoster(item.title, item.text, item.kind === 'answer' ? item.title : `Apakah maksud peribahasa ${item.title.toLowerCase()}?`)}><Icon name="share" size={18}/></button>
                  <button class="tool" aria-label={`Buang ${item.title}`} onclick={() => toggleSave(item.title, item.text)}><Icon name="close" size={18}/></button>
                  <button class="entry-ask" onclick={() => item.kind === 'answer' ? (question = item.title, document.getElementById('soalan-card')?.scrollIntoView({ behavior: 'smooth' })) : choose(item.title)}>Tanya AKSARA <Icon name="arrow" size={16}/></button>
                </div>
              </li>{/each}</ul>
          {:else}
            <p class="shelf-empty">Belum ada simpanan. Tekan bintang <Icon name="star" size={16}/> pada mana-mana entri buku atau jawapan untuk menyimpannya di sini. Simpanan kekal dalam pelayar anda.</p>
          {/if}
        </div>
      {:else}
        <form class="book-filter" onsubmit={(e) => e.preventDefault()} role="search" aria-label="Tapis buku" data-reveal>
          <label class="bf-search"><Icon name="search" size={18}/><span class="sr-only">Cari perkataan dalam buku</span><input type="search" placeholder="Cari perkataan dalam buku…" bind:value={fq} oninput={onFilter} maxlength="100" /></label>
          <div class="bf-group" role="group" aria-label="Cari dalam"><span>Dalam</span>
            {#each [['all', 'Semua'], ['proverb', 'Peribahasa'], ['meaning', 'Maksud']] as [id, label]}<button type="button" class:on={fscope === id} aria-pressed={fscope === id} onclick={() => setScope(id as typeof fscope)}>{label}</button>{/each}
          </div>
          <div class="bf-group" role="group" aria-label="Panjang peribahasa"><span>Panjang</span>
            {#each [['', 'Semua'], ['short', 'Pendek · 1–2 patah'], ['mid', 'Sederhana · 3–4'], ['long', 'Panjang · 5+']] as [id, label]}<button type="button" class:on={flen === id} aria-pressed={flen === id} onclick={() => setLen(id as typeof flen)}>{label}</button>{/each}
          </div>
          {#if filtersActive}<p class="bf-result" role="status"><b>{viewTotal.toLocaleString('ms-MY')}</b> padanan{#if bookBusy} · mencari…{/if} <button type="button" onclick={resetFilters}>Set semula</button></p>{/if}
        </form>

        {#if filtersActive && viewTotal === 0 && !bookBusy}
          <p class="shelf-empty">Tiada padanan. Cuba perkataan lain, atau tukar panjang dan skop carian.</p>
        {:else}
      <div class="book" role="group" aria-roledescription="buku" aria-label="Jelajah korpus peribahasa" data-reveal>
          <div class="spread" aria-live="polite">
            <article class="leaf-page left">{@render leaf(flipping?.dir === 'prev' ? bookCache[flipping.target] : bookLeft, flipping?.dir === 'prev' ? flipping.target : bookIdx)}</article>
            <article class="leaf-page right">{@render leaf(flipping?.dir === 'next' ? bookCache[flipping.target + 1] : bookRight, flipping?.dir === 'next' ? flipping.target + 1 : bookIdx + 1)}</article>
          </div>
          <div class="spine" aria-hidden="true"></div>
          {#if flipping}
            <div class="turning {flipping.dir}" bind:this={leafEl} aria-hidden="true">
              <article class="leaf-page face front" class:left={flipping.dir === 'prev'} class:right={flipping.dir === 'next'}>{@render leaf(flipping.dir === 'next' ? bookRight : bookLeft, flipping.dir === 'next' ? bookIdx + 1 : bookIdx)}</article>
              <article class="leaf-page face back" class:left={flipping.dir === 'next'} class:right={flipping.dir === 'prev'}>{@render leaf(flipping.dir === 'next' ? bookCache[flipping.target] : bookCache[flipping.target + 1], flipping.dir === 'next' ? flipping.target : flipping.target + 1)}</article>
            </div>
          {/if}
        </div>

        <div class="book-controls">
          <button class="book-btn" onclick={() => turn('prev')} disabled={bookIdx === 0 || !!flipping || bookBusy}>← Sebelum</button>
          <div class="book-progress"><span class="dots" aria-hidden="true">{#each [0, 1, 2] as dot}<i class:on={bookThird === dot}></i>{/each}</span><span>Muka surat {(bookIdx + 1).toLocaleString('ms-MY')}–{Math.min(bookIdx + 2, viewTotal).toLocaleString('ms-MY')} daripada {viewTotal.toLocaleString('ms-MY')}</span></div>
          <button class="book-btn solid" onclick={() => turn('next')} disabled={bookIdx + 2 >= viewTotal || !!flipping || bookBusy}>Seterusnya →</button>
        </div>

        <div class="letters" role="group" aria-label="Lompat mengikut huruf">{#each alphabet as letter}<button class:on={activeLetter === letter} disabled={viewLetters[letter] === undefined || !!flipping || bookBusy} onclick={() => goLetter(letter)} aria-label={`Lompat ke huruf ${letter}`}>{letter}</button>{/each}</div>
        {/if}
      {/if}
    </div>
  </section>

  <div class="batik-band" aria-hidden="true"></div>

  <footer class="footer paper">
    <div class="page">
      <div class="footer-top">
        <a class="brand" href="#utama"><Logo size={52} /><span><strong>AKSARA</strong></span></a>
        <div class="partner-group">
        <p class="partner-label">Dengan kerjasama</p>
        <ul class="partners" aria-label="Rakan kerjasama">
          <li><img src="/logos/ukm.png" alt="Universiti Kebangsaan Malaysia" height="68" /></li>
          <li><img src="/logos/ftsm.png" alt="Fakulti Teknologi dan Sains Maklumat, UKM" height="64" /></li>
          <li><img src="/logos/dbp.png" alt="Dewan Bahasa dan Pustaka" width="60" height="64" /></li>
          <li><img src="/logos/atma.png" alt="Institut Alam dan Tamadun Melayu, UKM" height="54" /></li>
        </ul>
        </div>
      </div>
      <div class="footer-bottom"><span>Dibangunkan untuk <b>WaRiSAN Melayu UKM</b></span><nav aria-label="Navigasi bawah">{#each navLinks as [href, label]}<a href={href}>{label}</a>{/each}</nav></div>
    </div>
  </footer>

  <dialog class="poster-dialog" bind:this={posterDialog} aria-labelledby="poster-title" onclose={() => shareNotice = ''}>
    <div class="dialog-top"><div><p class="kicker">Kad kongsi</p><h2 id="poster-title">Kongsi <em>peribahasa.</em></h2></div><button class="icon-btn" onclick={() => posterDialog.close()} aria-label="Tutup"><Icon name="close"/></button></div>
    <canvas bind:this={posterCanvas} class="poster-canvas" aria-label={`Kad: ${poster.title}`}></canvas>
    <div class="poster-actions">
      <button class="btn-teal" onclick={downloadPoster}><Icon name="download" size={18}/> Muat turun gambar</button>
      {#if canShare}<button class="btn-teal" onclick={sharePoster}><Icon name="share" size={18}/> Kongsi…</button>{/if}
      <button class="link-btn" onclick={copyLink}><Icon name="link" size={16}/> Salin pautan</button>
    </div>
    <p class="mic-note" role="status">{shareNotice}</p>
  </dialog>

  <dialog class="collection-dialog" bind:this={collectionDialog} aria-labelledby="dialog-title" onclose={() => { clearTimeout(searchTimer); abortSearch?.abort(); requestCounter++; collectionBusy = false; }}>
    <div class="dialog-top"><div><p class="kicker">Arkib bahasa</p><h2 id="dialog-title">Koleksi <em>peribahasa.</em></h2></div><button class="icon-btn" onclick={() => collectionDialog.close()} aria-label="Tutup koleksi"><Icon name="close"/></button></div>
    <div class="collection-search"><Icon name="search"/><label class="sr-only" for="collection-search">Cari peribahasa atau maksud</label><input id="collection-search" type="search" placeholder="Cari ungkapan atau maksud…" bind:value={collectionSearch} oninput={searchCollection} maxlength="100"/></div>
    <div class="collection-meta" role="status"><span>{collectionBusy ? 'Sedang mencari…' : `${collectionTotal.toLocaleString('ms-MY')} peribahasa ditemui`}</span><span>Pilih untuk bertanya ↗</span></div>
    <div class="dialog-results" aria-busy={collectionBusy}>{#if collectionError}<p class="empty-state">{collectionError}</p>{:else if collectionItems.length === 0}<p class="empty-state">Tiada padanan. Cuba perkataan seperti “air”, “budi” atau “tolong”.</p>{:else}{#each collectionItems as item}<button class="collection-row" onclick={() => choose(item.proverb)}><span><strong>{item.proverb}</strong><small>{item.meaning}</small></span><Icon name="diagonal" size={19}/></button>{/each}{/if}</div>
    <div class="pagination"><button disabled={collectionBusy || pageOffset === 0} onclick={() => loadCollection(Math.max(0, pageOffset - 24))}>← Sebelum</button><span>{collectionTotal ? `${pageOffset + 1}–${Math.min(pageOffset + 24, collectionTotal)}` : '0'} / {collectionTotal}</span><button disabled={collectionBusy || pageOffset + 24 >= collectionTotal} onclick={() => loadCollection(pageOffset + 24)}>Seterusnya →</button></div>
  </dialog>
</div>
