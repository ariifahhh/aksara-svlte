<script lang="ts">
  import { onMount } from 'svelte';
  import Manuscript from '#lib/Manuscript.svelte';

  let { motion = true } = $props<{ motion?: boolean }>();
  let host = $state<HTMLDivElement>();
  let failed = $state(false);
  let ready = $state(false);
  let touched = $state(false);
  const live = { motion: true };
  $effect(() => { live.motion = motion; });

  onMount(() => {
    let dispose: (() => void) | undefined;
    let gone = false;
    init().then(d => { if (gone) d?.(); else dispose = d; }).catch(() => { failed = true; });
    return () => { gone = true; dispose?.(); };
  });

  async function init() {
    const T = await import('three');
    const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js');
    const el = host!;
    let renderer: InstanceType<typeof T.WebGLRenderer>;
    try { renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); }
    catch { failed = true; return; }

    /* ---------- dimensions ---------- */
    const PW = 1024, PH = 1400;              // page canvas
    const W = 2.6, D = 3.5, GAP = 0.03;      // page width / depth / gutter
    const FLOOR = -0.22;                     // bottom of the page block
    const profile = (t: number) => 0.02 + 0.36 * (1 - Math.exp(-t / 0.75)) - 0.16 * Math.pow(t / W, 2.5);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.9;
    renderer.outputColorSpace = T.SRGBColorSpace;
    const canvas = renderer.domElement;
    canvas.className = 'book3d-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    el.appendChild(canvas);

    const scene = new T.Scene();
    const pmrem = new T.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex; scene.environmentIntensity = 0.55;
    const camera = new T.PerspectiveCamera(30, 1.2, 0.1, 60);

    scene.add(new T.HemisphereLight(0xfff3d6, 0x0a2a35, 0.55));
    const key = new T.DirectionalLight(0xffe0aa, 1.7);
    key.position.set(-4.5, 7, 5); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -0.0008;
    Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 20 });
    scene.add(key);
    const rim = new T.DirectionalLight(0x4fd1c5, 0.9); rim.position.set(5, 3, -4); scene.add(rim);

    const root = new T.Group(); scene.add(root);        // user-rotatable
    const bookGroup = new T.Group(); root.add(bookGroup);

    const floor = new T.Mesh(new T.PlaneGeometry(30, 30), new T.ShadowMaterial({ opacity: 0.38 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.52; floor.receiveShadow = true; scene.add(floor);

    /* ---------- textures ---------- */
    await Promise.all([
      document.fonts.load('600 40px Cinzel'), document.fonts.load('500 40px Cinzel'),
      document.fonts.load('italic 500 40px "Cormorant Garamond"'), document.fonts.load('500 40px "Cormorant Garamond"')
    ]).catch(() => {});
    const logo = new Image(); logo.src = '/aksara-mark.png';
    await new Promise(res => { logo.onload = logo.onerror = () => res(null); });

    const mkCanvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const tex = (c: HTMLCanvasElement) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; };
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    function paper(ctx: CanvasRenderingContext2D, side: 1 | -1) {
      const g = ctx.createLinearGradient(side > 0 ? 0 : PW, 0, side > 0 ? PW : 0, 0);
      g.addColorStop(0, '#d9c593'); g.addColorStop(0.1, '#efe2bf'); g.addColorStop(0.28, '#f6ecd0'); g.addColorStop(0.86, '#f8efd7'); g.addColorStop(1, '#e9dbb4');
      ctx.fillStyle = g; ctx.fillRect(0, 0, PW, PH);
      for (let i = 0; i < 5200; i++) { ctx.fillStyle = `rgba(120,86,40,${0.015 + rnd() * 0.035})`; ctx.fillRect(rnd() * PW, rnd() * PH, 1 + rnd() * 2.5, 1 + rnd() * 2.5); }
      ctx.strokeStyle = 'rgba(160,120,50,.75)'; ctx.lineWidth = 4; ctx.strokeRect(78, 78, PW - 156, PH - 156);
      ctx.strokeStyle = 'rgba(160,120,50,.45)'; ctx.lineWidth = 1.6; ctx.strokeRect(96, 96, PW - 192, PH - 192);
      ctx.fillStyle = 'rgba(160,120,50,.8)';
      for (const [x, y] of [[78, 78], [PW - 78, 78], [78, PH - 78], [PW - 78, PH - 78]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillRect(-9, -9, 18, 18); ctx.restore(); }
    }
    const diamondRule = (ctx: CanvasRenderingContext2D, cx: number, y: number, half: number) => {
      ctx.strokeStyle = 'rgba(160,120,50,.85)'; ctx.lineWidth = 2.5; ctx.beginPath();
      ctx.moveTo(cx - half, y); ctx.lineTo(cx - 18, y); ctx.moveTo(cx + 18, y); ctx.lineTo(cx + half, y); ctx.stroke();
      ctx.fillStyle = 'rgba(160,120,50,.9)'; ctx.save(); ctx.translate(cx, y); ctx.rotate(Math.PI / 4); ctx.fillRect(-8, -8, 16, 16); ctx.restore();
    };

    const leftC = mkCanvas(PW, PH), lctx = leftC.getContext('2d')!;
    paper(lctx, -1);
    lctx.textAlign = 'center';
    lctx.fillStyle = '#8a6a2a'; lctx.font = '500 38px Cinzel, serif'; (lctx as any).letterSpacing = '14px'; lctx.fillText('PERIBAHASA', PW / 2 + 7, 250); (lctx as any).letterSpacing = '0px';
    diamondRule(lctx, PW / 2, 292, 190);
    const mcx = PW / 2, mcy = 640;
    const ring = lctx.createLinearGradient(mcx - 200, mcy - 200, mcx + 200, mcy + 200); ring.addColorStop(0, '#f3d78a'); ring.addColorStop(0.5, '#c9a45c'); ring.addColorStop(1, '#8f6d2c');
    lctx.strokeStyle = ring; lctx.lineWidth = 7; lctx.beginPath(); lctx.arc(mcx, mcy, 205, 0, 7); lctx.stroke();
    lctx.strokeStyle = 'rgba(160,120,50,.55)'; lctx.lineWidth = 2; lctx.beginPath(); lctx.arc(mcx, mcy, 190, 0, 7); lctx.stroke();
    for (let a = 0; a < 8; a++) { const r = a * Math.PI / 4; lctx.beginPath(); lctx.moveTo(mcx + Math.cos(r) * 214, mcy + Math.sin(r) * 214); lctx.lineTo(mcx + Math.cos(r) * 232, mcy + Math.sin(r) * 232); lctx.stroke(); }
    if (logo.naturalWidth) { const lw = 270, lh = lw * logo.naturalHeight / logo.naturalWidth; lctx.drawImage(logo, mcx - lw / 2, mcy - lh / 2 + 4, lw, lh); }
    lctx.fillStyle = '#0b2a3a'; lctx.font = '600 66px Cinzel, serif'; (lctx as any).letterSpacing = '20px'; lctx.fillText('AKSARA', PW / 2 + 10, 1030); (lctx as any).letterSpacing = '0px';
    diamondRule(lctx, PW / 2, 1080, 200);
    lctx.fillStyle = '#6b5326'; lctx.font = 'italic 500 50px "Cormorant Garamond", serif'; lctx.fillText('tulisan warisan Melayu', PW / 2, 1170);
    const leftTex = tex(leftC);

    const rightC = mkCanvas(PW, PH), rctx = rightC.getContext('2d')!;
    const rightTex = tex(rightC);

    /* handwriting: absolute canvas-pixel polylines */
    const K = 4.2, SLANT = 0.2;
    type Pt = { x: number; y: number; d: number; ink: boolean };
    const lineBase = Array.from({ length: 8 }, (_, i) => 340 + i * 118);
    const lineWidths = [800, 806, 790, 806, 780, 800, 796, 420];
    function scribble(x0: number, y: number, width: number, s: number) {
      let r = s; const rand = () => (r = (r * 16807) % 2147483647) / 2147483647;
      const pts: Pt[] = [{ x: x0, y, d: 0, ink: false }];
      let x = x0, d = 0; const end = x0 + width;
      const push = (nx: number, ny: number, ink: boolean) => { const p = pts[pts.length - 1]; d += Math.hypot(nx - p.x, ny - p.y); pts.push({ x: nx, y: ny, d, ink }); };
      while (x < end - 40) {
        const word = Math.min((20 + rand() * 46) * K, end - x);
        push(x, y, false);
        let cx = 0;
        while (cx < word) {
          const step = (4.5 + rand() * 4) * K, q = rand();
          let c1: [number, number], c2: [number, number];
          if (q < 0.2) { const h = (14 + rand() * 6) * K; c1 = [-step * 0.6 + h * SLANT, -h]; c2 = [step * 1.5 + h * SLANT, -h]; }
          else if (q < 0.36) { const h = (7 + rand() * 4) * K; c1 = [-step * 0.4 - h * SLANT, h]; c2 = [step * 1.4 - h * SLANT, h]; }
          else if (q < 0.46) { c1 = [step * 0.3, -1.2 * K]; c2 = [step * 0.7, 1.2 * K]; }
          else { const h = (4.5 + rand() * 3.5) * K; c1 = [step * 0.2 + h * SLANT, -h]; c2 = [step * 0.8 + h * SLANT, -h]; }
          const sx = x + cx;
          for (let i = 1; i <= 8; i++) {
            const t = i / 8, u = 1 - t;
            const bx = u * u * u * 0 + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * step;
            const by = 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1];
            push(sx + bx, y + by, true);
          }
          cx += step;
        }
        x += cx + (7 + rand() * 5) * K * 0.8;
      }
      return pts;
    }
    const lines = lineBase.map((y, i) => scribble(150, y, lineWidths[i], 11 + i * 7));

    function drawBaseRight() {
      paper(rctx, 1);
      rctx.strokeStyle = 'rgba(160,120,50,.22)'; rctx.lineWidth = 2;
      for (const y of lineBase) { rctx.beginPath(); rctx.moveTo(140, y + 18); rctx.lineTo(PW - 140, y + 18); rctx.stroke(); }
    }
    function inkRange(i: number, d0: number, d1: number, alpha = 1) {
      const pts = lines[i];
      rctx.strokeStyle = `rgba(27,43,64,${0.92 * alpha})`; rctx.lineWidth = 3.4; rctx.lineCap = 'round'; rctx.lineJoin = 'round';
      rctx.beginPath(); let open = false;
      for (let k = 1; k < pts.length; k++) {
        const p = pts[k], q = pts[k - 1];
        if (p.d <= d0 || q.d >= d1) continue;
        if (!p.ink) { open = false; continue; }
        if (!open) { rctx.moveTo(q.x, q.y); open = true; }
        rctx.lineTo(p.x, p.y);
      }
      rctx.stroke();
    }
    const pointAt = (i: number, dist: number) => {
      const pts = lines[i]; let lo = 0, hi = pts.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m].d < dist) lo = m; else hi = m; }
      const a = pts[lo], b = pts[hi], span = b.d - a.d || 1, f = Math.min(1, Math.max(0, (dist - a.d) / span));
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, ink: b.ink };
    };
    drawBaseRight(); rightTex.needsUpdate = true;

    /* ---------- book geometry ---------- */
    const sideTexC = mkCanvas(64, 256), sctx = sideTexC.getContext('2d')!;
    sctx.fillStyle = '#efe2bf'; sctx.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 64; i++) { sctx.fillStyle = `rgba(140,100,45,${0.18 + rnd() * 0.22})`; sctx.fillRect(0, i * 4 + rnd() * 2, 64, 1); }
    const sideTex = tex(sideTexC);
    const matSide = new T.MeshStandardMaterial({ map: sideTex, roughness: 0.95, side: T.DoubleSide });

    function pageBlock(side: 1 | -1, map: InstanceType<typeof T.CanvasTexture>) {
      const nx = 44, nz = 26, pos: number[] = [], uv: number[] = [], idx: number[] = [];
      for (let iz = 0; iz <= nz; iz++) for (let ix = 0; ix <= nx; ix++) {
        const t = ix / nx * W;
        pos.push(side * (GAP + t), profile(t), -D / 2 + iz / nz * D);
        uv.push(side > 0 ? ix / nx : 1 - ix / nx, 1 - iz / nz);
      }
      for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
        const a = iz * (nx + 1) + ix, b = a + 1, c = a + nx + 1, e = c + 1;
        if (side > 0) idx.push(a, c, b, b, c, e); else idx.push(a, b, c, b, e, c);
      }
      const top = new T.BufferGeometry();
      top.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      top.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); top.setIndex(idx); top.computeVertexNormals();
      const topMesh = new T.Mesh(top, new T.MeshStandardMaterial({ map, roughness: 0.88, metalness: 0 }));
      topMesh.castShadow = true; topMesh.receiveShadow = true;
      // side walls
      const wp: number[] = [], wu: number[] = [], wi: number[] = [];
      const wall = (pts: [number, number, number][]) => {
        const base = wp.length / 3;
        pts.forEach(([x, y, z], i) => { wp.push(x, y, z, x, FLOOR, z); const u = i / (pts.length - 1); wu.push(u, 1, u, 0); });
        for (let i = 0; i < pts.length - 1; i++) { const a = base + i * 2; wi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      };
      const row = (iz: number) => Array.from({ length: nx + 1 }, (_, ix) => { const t = ix / nx * W; return [side * (GAP + t), profile(t), -D / 2 + iz / nz * D] as [number, number, number]; });
      wall(row(0)); wall(row(nz));
      wall(Array.from({ length: nz + 1 }, (_, iz) => [side * (GAP + W), profile(W), -D / 2 + iz / nz * D] as [number, number, number]));
      const wg = new T.BufferGeometry();
      wg.setAttribute('position', new T.Float32BufferAttribute(wp, 3)); wg.setAttribute('uv', new T.Float32BufferAttribute(wu, 2)); wg.setIndex(wi); wg.computeVertexNormals();
      const wallMesh = new T.Mesh(wg, matSide); wallMesh.castShadow = true; wallMesh.receiveShadow = true;
      const g = new T.Group(); g.add(topMesh, wallMesh); return g;
    }
    const leftPage = pageBlock(-1, leftTex), rightPage = pageBlock(1, rightTex);
    bookGroup.add(leftPage, rightPage);

    const leather = new T.MeshStandardMaterial({ color: 0x0c3a44, roughness: 0.55, metalness: 0.05 });
    const gold = new T.MeshStandardMaterial({ color: 0xc9a45c, roughness: 0.32, metalness: 0.85 });
    for (const s of [-1, 1]) {
      const bw = GAP + W + 0.3, plateW = GAP + W + 0.16;
      const board = new T.Mesh(new T.BoxGeometry(bw, 0.16, D + 0.32), leather);
      board.position.set(s * bw / 2, FLOOR - 0.1, 0); board.castShadow = board.receiveShadow = true;
      const plate = new T.Mesh(new T.BoxGeometry(plateW, 0.03, D + 0.16), gold);
      plate.position.set(s * plateW / 2, FLOOR - 0.005, 0); plate.castShadow = true;
      bookGroup.add(board, plate);
    }
    const spine = new T.Mesh(new T.BoxGeometry(0.34, 0.16, D + 0.32), leather); spine.position.set(0, FLOOR - 0.1, 0); bookGroup.add(spine);
    // ribbon
    const ribbon = new T.Mesh(new T.PlaneGeometry(0.15, 1.15), new T.MeshStandardMaterial({ color: 0x0a7a6e, roughness: 0.5, side: T.DoubleSide }));
    ribbon.position.set(0.03, -0.2, D / 2 + 0.38); ribbon.rotation.x = -0.12; ribbon.castShadow = true; bookGroup.add(ribbon);
    bookGroup.position.y = 0.12;

    /* ---------- fluffy quill ---------- */
    const L = 2.6;
    const rachis = new T.CatmullRomCurve3([new T.Vector3(0, 0, 0), new T.Vector3(0.05, 0.65, 0.02), new T.Vector3(0.2, 1.4, 0.0), new T.Vector3(0.45, 2.1, -0.05), new T.Vector3(0.85, L, -0.1)]);
    const quill = new T.Group();
    const feather = new T.Group();
    const pos: number[] = [], col: number[] = [];
    const c1 = new T.Color('#1fa89b'), c2 = new T.Color('#efe2bd'), c3 = new T.Color('#d6a850');
    const tint = (s: number, v: number) => { const c = s < 0.55 ? c1.clone().lerp(c2, s / 0.55) : c2.clone().lerp(c3, (s - 0.55) / 0.45); return c.multiplyScalar(v); };
    let fs = 99; const fr = () => (fs = (fs * 16807) % 2147483647) / 2147483647;
    const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
    function barb(s: number, sd: number, fluff: boolean) {
      const t = rachis.getPointAt(s), tan = rachis.getTangentAt(s).normalize();
      const side = V(sd, 0, 0.18 * sd).normalize();
      const span = Math.max(0, (s - 0.3) / 0.7);
      const prof = Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(span, 0.8))), 0.65);
      const len = (0.28 + 0.34 * prof) * (0.85 + fr() * 0.35) * (fluff ? 1.5 : 1);
      const sweep = (fluff ? 0.35 : 0.65) + fr() * 0.25;
      const dir = side.clone().multiplyScalar(Math.cos(sweep)).add(tan.clone().multiplyScalar(Math.sin(sweep))).normalize();
      const lift = V(0, 0, 1).multiplyScalar((fr() - 0.5) * (fluff ? 0.5 : 0.18));
      const wid = fluff ? 0.02 : 0.03;
      const alpha0 = fluff ? 0.55 : 0.96, base = tint(s, 0.82 + fr() * 0.3);
      const seg = 4; let prev = t.clone();
      const rings: [InstanceType<typeof T.Vector3>, number][] = [];
      for (let i = 0; i <= seg; i++) {
        const u = i / seg, curl = tan.clone().multiplyScalar(u * u * (fluff ? 0.3 : 0.2) * len);
        const p = t.clone().add(dir.clone().multiplyScalar(len * u)).add(curl).add(lift.clone().multiplyScalar(u * len));
        rings.push([p, u]); prev = p;
      }
      for (let i = 0; i < seg; i++) {
        const [a, ua] = rings[i], [b, ub] = rings[i + 1];
        const wa = wid * (1 - ua * 0.85), wb = wid * (1 - ub * 0.85);
        const n = V(0, 0, 1);
        const A1 = a.clone().add(n.clone().multiplyScalar(wa)), A2 = a.clone().sub(n.clone().multiplyScalar(wa));
        const B1 = b.clone().add(n.clone().multiplyScalar(wb)), B2 = b.clone().sub(n.clone().multiplyScalar(wb));
        const aa = alpha0 * (1 - ua * 0.9), ab = alpha0 * (1 - ub * 0.9);
        for (const [p, al] of [[A1, aa], [A2, aa], [B1, ab], [A2, aa], [B2, ab], [B1, ab]] as [InstanceType<typeof T.Vector3>, number][]) { pos.push(p.x, p.y, p.z); col.push(base.r, base.g, base.b, al); }
      }
      void prev;
    }
    for (let i = 0; i < 120; i++) { const s = 0.3 + (i / 119) * 0.7; barb(s, 1, false); barb(s, -1, false); }
    for (let i = 0; i < 46; i++) { const s = 0.28 + fr() * 0.3; barb(s, fr() < 0.5 ? 1 : -1, true); }
    const vg = new T.BufferGeometry();
    vg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); vg.setAttribute('color', new T.Float32BufferAttribute(col, 4));
    const vane = new T.Mesh(vg, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: false }));
    vane.renderOrder = 3;
    const shaftMat = new T.MeshStandardMaterial({ color: 0xe9d9a8, roughness: 0.4, metalness: 0.1 });
    const calamus = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 8 }, (_, i) => rachis.getPointAt(0.04 + i * 0.045))), 16, 0.03, 8), shaftMat);
    const shaft = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 14 }, (_, i) => rachis.getPointAt(0.34 + i * 0.05))), 40, 0.013, 6), new T.MeshStandardMaterial({ color: 0xc9a45c, roughness: 0.35, metalness: 0.5 }));
    const nib = new T.Mesh(new T.ConeGeometry(0.032, 0.2, 10), new T.MeshStandardMaterial({ color: 0x1b2b40, roughness: 0.3, metalness: 0.4 }));
    nib.rotation.x = Math.PI; nib.position.y = 0.06;
    calamus.castShadow = shaft.castShadow = nib.castShadow = true;
    feather.add(vane, calamus, shaft, nib);
    quill.add(feather);
    quill.rotation.set(-0.5, 0.15, -0.95);
    const pen = new T.Group(); pen.add(quill); bookGroup.add(pen);

    /* ---------- timeline ---------- */
    const toWorld = (cx: number, cy: number, lift: number) => {
      const t = (cx / PW) * W;
      return { x: GAP + t, y: profile(t) + 0.012 + lift, z: -D / 2 + (cy / PH) * D };
    };
    const SPEED = 2100; // px of ink per second
    type Phase = 'move' | 'write' | 'hold' | 'fade';
    let phase: Phase = 'move', li = 0, tPhase = 0, dist = 0, drawn = 0;
    let from = { x: 150, y: lineBase[0] - 160 }, penNow = { x: 150, y: lineBase[0] - 160, lift: 0.5 };
    const lens = lines.map(l => l[l.length - 1].d);
    let wasMotion = true;
    function restart() { drawBaseRight(); rightTex.needsUpdate = true; phase = 'move'; li = 0; tPhase = 0; dist = 0; drawn = 0; from = { x: penNow.x, y: penNow.y }; }
    function finishAll() {
      drawBaseRight(); lines.forEach((_, i) => inkRange(i, 0, lens[i] + 1)); rightTex.needsUpdate = true;
      const last = lines.length - 1, e = pointAt(last, lens[last]);
      penNow = { x: e.x + 40, y: e.y - 30, lift: 0.35 }; phase = 'hold'; tPhase = 0;
    }
    const ease = (t: number) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    function step(dt: number) {
      tPhase += dt;
      if (phase === 'move') {
        const s = pointAt(li, 0), k = Math.min(1, tPhase / 0.55), e = ease(k);
        penNow = { x: from.x + (s.x - from.x) * e, y: from.y + (s.y - from.y) * e, lift: 0.04 + Math.sin(k * Math.PI) * 0.3 * (li === 0 ? 1.4 : 1) };
        if (k >= 1) { phase = 'write'; tPhase = 0; dist = 0; drawn = 0; }
      } else if (phase === 'write') {
        dist = Math.min(lens[li], dist + SPEED * dt);
        inkRange(li, drawn, dist); drawn = dist; rightTex.needsUpdate = true;
        const p = pointAt(li, dist);
        penNow = { x: p.x, y: p.y, lift: p.ink ? 0.0 : 0.09 };
        if (dist >= lens[li]) { from = { x: p.x, y: p.y }; li++; if (li >= lines.length) { phase = 'hold'; tPhase = 0; from = { x: p.x, y: p.y }; } else { phase = 'move'; tPhase = 0; } }
      } else if (phase === 'hold') {
        const k = Math.min(1, tPhase / 0.9), e = ease(k), l = lines.length - 1, end = pointAt(l, lens[l]);
        penNow = { x: end.x + 46 * e, y: end.y - 40 * e, lift: 0.04 + 0.34 * e };
        if (tPhase > 3) { phase = 'fade'; tPhase = 0; }
      } else {
        const k = Math.min(1, tPhase / 1.3);
        drawBaseRight(); lines.forEach((_, i) => inkRange(i, 0, lens[i] + 1, 1 - k)); rightTex.needsUpdate = true;
        if (k >= 1) { const s0 = pointAt(0, 0); penNow = { x: penNow.x, y: penNow.y, lift: penNow.lift }; restart(); void s0; }
      }
    }

    /* ---------- interaction ---------- */
    let tx = 0, ty = 0, rx = 0, ry = 0, drag = false, lastX = 0, lastY = 0, idleSince = 0, hx = 0, hy = 0;
    let dirty = true, visible = true, raf = 0, last = performance.now(), clock = 0;
    const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
    const onDown = (e: PointerEvent) => { drag = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; touched = true; };
    const onMove = (e: PointerEvent) => {
      if (drag) {
        tx = clamp(tx + (e.clientX - lastX) * 0.009, -0.95, 0.95); ty = clamp(ty + (e.clientY - lastY) * 0.005, -0.25, 0.4);
        lastX = e.clientX; lastY = e.clientY; idleSince = clock; dirty = true;
      } else if (e.pointerType === 'mouse') {
        const r = canvas.getBoundingClientRect(); hx = ((e.clientX - r.left) / r.width - 0.5); hy = ((e.clientY - r.top) / r.height - 0.5); dirty = true;
      }
    };
    const onUp = (e: PointerEvent) => { drag = false; canvas.style.cursor = 'grab'; idleSince = clock; try { canvas.releasePointerCapture(e.pointerId); } catch { /* not captured */ } };
    const onLeave = () => { hx = 0; hy = 0; };
    canvas.style.cursor = 'grab';
    canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onUp); canvas.addEventListener('pointerleave', onLeave);

    function resize() {
      const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
      renderer.setSize(w, h, false); camera.aspect = w / h;
      const dist = 14.4 * Math.max(1, 1.1 / camera.aspect);
      camera.position.set(0.9, dist * 0.55, dist * 0.84); camera.lookAt(0.9, 0.5, 0.2); camera.updateProjectionMatrix(); dirty = true;
    }
    const ro = new ResizeObserver(resize); ro.observe(el); resize();
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { threshold: 0.01 }); io.observe(el);

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!visible || document.hidden) return;
      clock += dt;
      const m = live.motion;
      if (m !== wasMotion) { wasMotion = m; if (m) restart(); else finishAll(); }
      if (m) { step(dt); dirty = true; }
      else if (phase !== 'hold') finishAll();
      const idle = m && !drag && clock - idleSince > 2.5;
      const goalY = idle ? Math.sin(clock * 0.42) * 0.2 : tx + hx * 0.35, goalX = idle ? Math.sin(clock * 0.3) * 0.03 : ty + hy * 0.1;
      const nry = ry + (goalY - ry) * Math.min(1, dt * 4), nrx = rx + (goalX - rx) * Math.min(1, dt * 4);
      if (Math.abs(nry - ry) > 1e-4 || Math.abs(nrx - rx) > 1e-4) dirty = true;
      ry = nry; rx = nrx;
      root.rotation.y = ry; root.rotation.x = rx;
      bookGroup.position.y = 0.12 + (m ? Math.sin(clock * 1.2) * 0.035 : 0);
      const w = toWorld(penNow.x, penNow.y, penNow.lift);
      pen.position.set(w.x, w.y, w.z);
      const wob = m && phase === 'write' ? Math.sin(clock * 38) * 0.012 : 0;
      quill.rotation.set(-0.5 + Math.sin(clock * 1.6) * 0.02 - penNow.lift * 0.4, 0.15, -0.95 + wob + penNow.lift * 0.35);
      if (!dirty) return;
      dirty = false; renderer.render(scene, camera);
      if (!ready) ready = true;
    }
    raf = requestAnimationFrame(frame);
    if (!live.motion) finishAll();

    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp); canvas.removeEventListener('pointercancel', onUp); canvas.removeEventListener('pointerleave', onLeave);
      scene.traverse((o: any) => { o.geometry?.dispose?.(); const mat = o.material; (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x: any) => { x.map?.dispose?.(); x.dispose?.(); }); });
      envTex.dispose(); pmrem.dispose(); renderer.dispose(); canvas.remove();
    };
  }
</script>

{#if failed}
  <Manuscript {motion} />
{:else}
  <div class="book3d" class:ready bind:this={host} role="img" aria-label="Buku terbuka dengan pena bulu yang menulis. Seret untuk memusingkan buku.">
    {#if ready && !touched}<span class="book3d-hint" aria-hidden="true">seret untuk memusing</span>{/if}
  </div>
{/if}

<style>
  .book3d{position:relative;width:100%;aspect-ratio:1.1/1;opacity:0;transition:opacity .8s ease}
  .book3d.ready{opacity:1}
  .book3d :global(.book3d-canvas){position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y;outline:none}
  .book3d-hint{position:absolute;left:50%;bottom:-14px;transform:translateX(-50%);font:600 11px var(--sans);letter-spacing:.22em;text-transform:uppercase;color:var(--gold);opacity:.75;pointer-events:none;animation:hint 3.2s ease-in-out infinite}
  @keyframes hint{50%{opacity:.25}}
</style>
