<script lang="ts">
  import { onMount } from 'svelte';
  import { animate } from 'motion';

  let { motion = true } = $props<{ motion?: boolean }>();

  // Deterministic "handwriting": rows of cursive loops with gaps between words.
  function rng(seed: number) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
  function scribble(x0: number, y: number, width: number, seed: number) {
    const rand = rng(seed); let d = ''; let x = x0; const end = x0 + width;
    while (x < end - 12) {
      const word = Math.min(20 + rand() * 46, end - x);
      d += `M${x.toFixed(1)} ${y}`;
      let cx = 0; const slant = 0.2;
      const seg = (c1x: number, c1y: number, c2x: number, c2y: number, ex: number) =>
        `c${(c1x - c1y * slant).toFixed(1)} ${c1y.toFixed(1)} ${(c2x - c2y * slant).toFixed(1)} ${c2y.toFixed(1)} ${ex.toFixed(1)} 0`;
      while (cx < word) {
        const step = 4.5 + rand() * 4; const r = rand();
        if (r < 0.2) { const h = 14 + rand() * 6; d += seg(-step * 0.6, -h, step * 1.5, -h, step); }          // ascender loop
        else if (r < 0.36) { const h = 7 + rand() * 4; d += seg(-step * 0.4, h, step * 1.4, h, step); }      // descender loop
        else if (r < 0.46) { d += seg(step * 0.3, -1.2, step * 0.7, 1.2, step); }                            // joining stroke
        else { const h = 4.5 + rand() * 3.5; d += seg(step * 0.2, -h, step * 0.8, -h, step); }               // small hump
        cx += step;
      }
      x += cx + 7 + rand() * 5;
    }
    return d;
  }
  const baselines = [160, 189, 218, 247, 276, 305, 334];
  const widths = [190, 192, 188, 192, 186, 190, 104];
  const lines = baselines.map((y, i) => scribble(332, y, widths[i], 11 + i * 7));

  let paths = $state<SVGPathElement[]>([]);
  let pen = $state<SVGGElement>();
  let alive = true;

  onMount(() => {
    const lens = paths.map(p => p.getTotalLength());
    const show = () => paths.forEach((p, i) => { p.style.strokeDasharray = `${lens[i]}`; p.style.strokeDashoffset = '0'; p.style.opacity = '1'; });
    const hide = () => paths.forEach((p, i) => { p.style.strokeDasharray = `${lens[i]}`; p.style.strokeDashoffset = `${lens[i]}`; p.style.opacity = '1'; });
    const place = (x: number, y: number, lift = 0) => pen?.setAttribute('transform', `translate(${x.toFixed(1)} ${(y - lift).toFixed(1)})`);
    const endOf = (i: number) => paths[i].getPointAtLength(lens[i]);
    const startOf = (i: number) => paths[i].getPointAtLength(0);
    const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
    const running: { stop: () => void }[] = [];
    const tween = (from: number, to: number, duration: number, onUpdate: (v: number) => void, ease: any = 'linear') =>
      new Promise<void>(resolve => { const a = animate(from, to, { duration, ease, onUpdate }); running.push(a); a.finished.then(() => resolve(), () => resolve()); });

    if (!motion) { show(); const e = endOf(paths.length - 1); place(e.x + 6, e.y - 2); return; }

    (async () => {
      const first = startOf(0);
      place(first.x, first.y, 26);
      while (alive) {
        hide();
        for (let i = 0; i < paths.length && alive; i++) {
          const s = startOf(i);
          const cur = pen?.getAttribute('transform')?.match(/-?[\d.]+/g)?.map(Number) ?? [s.x, s.y];
          await tween(0, 1, 0.45, v => place(cur[0] + (s.x - cur[0]) * v, cur[1] + (s.y - cur[1]) * v, Math.sin(v * Math.PI) * 18), [0.4, 0, 0.2, 1]);
          const len = lens[i];
          await tween(0, 1, 0.5 + len / 300, v => {
            const pt = paths[i].getPointAtLength(v * len);
            paths[i].style.strokeDashoffset = `${len * (1 - v)}`;
            place(pt.x, pt.y, Math.abs(Math.sin(v * len / 5)) * 1.2);
          });
        }
        if (!alive) break;
        const e = endOf(paths.length - 1);
        await tween(0, 1, 0.8, v => place(e.x + 14 * v, e.y - 30 * v), [0.3, 0, 0.2, 1]);
        await sleep(2600);
        if (!alive) break;
        await tween(1, 0, 1.3, v => paths.forEach(p => { p.style.opacity = `${v}`; }));
        const s0 = startOf(0);
        place(s0.x, s0.y, 26);
        await sleep(300);
      }
    })();

    return () => { alive = false; running.forEach(a => a.stop?.()); };
  });
</script>

<svg class="manuscript" class:still={!motion} viewBox="0 0 600 470" fill="none" aria-hidden="true">
  <defs>
    <linearGradient id="ms-paper-l" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f4e9cc"/><stop offset=".85" stop-color="#f8eed4"/><stop offset="1" stop-color="#e6d4a8"/></linearGradient>
    <linearGradient id="ms-paper-r" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#f4e9cc"/><stop offset=".85" stop-color="#f8eed4"/><stop offset="1" stop-color="#e6d4a8"/></linearGradient>
    <linearGradient id="ms-cover" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d3b45"/><stop offset="1" stop-color="#082a33"/></linearGradient>
    <linearGradient id="ms-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d78a"/><stop offset=".5" stop-color="#c9a45c"/><stop offset="1" stop-color="#8f6d2c"/></linearGradient>
    <linearGradient id="ms-quill" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#1fa89b"/><stop offset=".55" stop-color="#e8d9b0"/><stop offset="1" stop-color="#c9a45c"/></linearGradient>
    <radialGradient id="ms-halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#1fa89b" stop-opacity=".28"/><stop offset=".6" stop-color="#c9a45c" stop-opacity=".08"/><stop offset="1" stop-color="#c9a45c" stop-opacity="0"/></radialGradient>
    <linearGradient id="ms-spine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6b4b1a" stop-opacity="0"/><stop offset=".5" stop-color="#6b4b1a" stop-opacity=".42"/><stop offset="1" stop-color="#6b4b1a" stop-opacity="0"/></linearGradient>
  </defs>

  <ellipse cx="300" cy="235" rx="300" ry="235" fill="url(#ms-halo)"/>
  <ellipse cx="300" cy="438" rx="250" ry="14" fill="#000" opacity=".4"/>

  <g class="float">
    <!-- cover -->
    <path d="M34 106C110 72 240 76 300 106C360 76 490 72 566 106L566 416C490 388 360 392 300 420C240 392 110 388 34 416Z" fill="url(#ms-cover)" stroke="#c9a45c" stroke-opacity=".7"/>
    <path d="M44 112C116 82 240 86 300 114C360 86 484 82 556 112L556 408C484 382 360 386 300 412C240 386 116 382 44 408Z" stroke="#c9a45c" stroke-opacity=".28"/>
    <!-- page stack -->
    <path d="M50 406C120 382 240 384 300 410C360 384 480 382 550 406" stroke="#e6d4a8" stroke-opacity=".6"/>
    <path d="M50 401C120 377 240 379 300 405C360 379 480 377 550 401" stroke="#e6d4a8" stroke-opacity=".8"/>
    <!-- pages -->
    <path d="M300 96C240 72 120 70 50 98L50 396C120 372 240 374 300 400Z" fill="url(#ms-paper-l)" stroke="#b8975a" stroke-opacity=".6"/>
    <path d="M300 96C360 72 480 70 550 98L550 396C480 372 360 374 300 400Z" fill="url(#ms-paper-r)" stroke="#b8975a" stroke-opacity=".6"/>
    <path d="M286 118C236 100 132 98 68 120L68 372C132 352 236 354 286 378Z" stroke="#b8975a" stroke-opacity=".55" stroke-width=".9"/>
    <path d="M314 118C364 100 468 98 532 120L532 372C468 352 364 354 314 378Z" stroke="#b8975a" stroke-opacity=".55" stroke-width=".9"/>
    <rect x="272" y="86" width="56" height="320" fill="url(#ms-spine)"/>

    <!-- left page: title plate -->
    <text x="177" y="152" text-anchor="middle" font-family="Cinzel, serif" font-size="11" letter-spacing="4" fill="#8a6a2a">PERIBAHASA</text>
    <path d="M137 164h80M177 159l5 5-5 5-5-5Z" stroke="#b8975a" stroke-width=".9"/>
    <circle cx="177" cy="236" r="64" stroke="url(#ms-gold)" stroke-width="1.4"/>
    <circle cx="177" cy="236" r="58" stroke="#b8975a" stroke-opacity=".5" stroke-width=".7"/>
    <g stroke="#b8975a" stroke-opacity=".55" stroke-width=".8">
      <path d="M177 164v8M177 300v8M105 236h8M241 236h8"/>
    </g>
    <image href="/aksara-mark.png" x="137" y="199" width="80" height="73" preserveAspectRatio="xMidYMid meet"/>
    <text x="177" y="333" text-anchor="middle" font-family="Cinzel, serif" font-weight="600" font-size="19" letter-spacing="6" fill="#0b2a3a">AKSARA</text>
    <path d="M133 344h88M177 339l5 5-5 5-5-5Z" stroke="#b8975a" stroke-width=".9"/>
    <text x="177" y="364" text-anchor="middle" font-family="'Cormorant Garamond', serif" font-style="italic" font-size="15" fill="#6b5326">tulisan warisan Melayu</text>

    <!-- right page: ruled guides + handwriting -->
    <g stroke="#b8975a" stroke-opacity=".28" stroke-width=".7">
      {#each baselines as y}<path d={`M330 ${y + 4}H524`}/>{/each}
    </g>
    <g stroke="#1b2b40" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" opacity=".92">
      {#each lines as d, i}<path bind:this={paths[i]} {d}/>{/each}
    </g>
    <path d="M322 134c10-8 22-8 32 0M550 120" stroke="#c9a45c" stroke-opacity=".0"/>

    <!-- ribbon -->
    <path d="M293 399V452L300 444L307 452V399Z" fill="#065f56" stroke="#c9a45c" stroke-opacity=".7" stroke-width=".8"/>
 
  <!-- quill -->
  <g bind:this={pen} class="pen" transform="translate(340 160)">
    <g class="quill"><g transform="scale(.52)">
      <path d="M0 0L5 -12C30 -58 82 -118 158 -196C142 -146 130 -118 112 -92C128 -96 140 -104 148 -110C128 -74 98 -50 66 -36C80 -36 90 -40 98 -44C76 -22 44 -8 14 -6Z" fill="url(#ms-quill)" stroke="#8f6d2c" stroke-width=".9" stroke-linejoin="round"/>
      <path d="M2 -4C46 -52 100 -120 158 -196" stroke="#6b4b1a" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M0 0L4 -9L9 -5Z" fill="#1b2b40"/>
    </g></g>
  </g>
</g>

  <!-- floating gold dust -->
  <g fill="#f3d78a" class="dust">
    <circle cx="70" cy="70" r="1.8"/><circle cx="520" cy="58" r="2.2"/><circle cx="560" cy="210" r="1.6"/><circle cx="30" cy="250" r="1.8"/>
    <circle cx="100" cy="440" r="1.6"/><circle cx="500" cy="446" r="2"/><circle cx="300" cy="40" r="1.8"/><circle cx="440" cy="30" r="1.4"/>
  </g>
</svg>

<style>
  .manuscript{display:block;width:100%;height:auto;overflow:visible}
  .float{animation:ms-float 7s ease-in-out infinite}
  .pen{will-change:transform}
  .quill{transform-origin:0 0;animation:ms-tilt 2.4s ease-in-out infinite}
  .dust circle{animation:ms-twinkle 3.6s ease-in-out infinite}
  .dust circle:nth-child(2n){animation-delay:-1.2s}.dust circle:nth-child(3n){animation-delay:-2.3s}
  .still .float,.still .quill,.still .dust circle{animation:none}
  @keyframes ms-float{50%{transform:translateY(-5px)}}
  @keyframes ms-tilt{50%{transform:rotate(-2.5deg)}}
  @keyframes ms-twinkle{0%,100%{opacity:.15}50%{opacity:.9}}
  @media(prefers-reduced-motion:reduce){.float,.quill,.dust circle{animation:none}}
</style>
