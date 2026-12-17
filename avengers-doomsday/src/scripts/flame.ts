// Fogo verde (Doctor Doom) no hover/foco/toque de qualquer [data-flame].
// Um único canvas 2D de viewport, partículas em pool fixo, loop que só roda enquanto há alvo ativo ou partícula viva.
// Chama = língua afunilada (sprite pré-renderizado) orientada pelo vetor de movimento, não blob redondo.
// Eventos delegados em document (nenhum listener por elemento). Complemento CSS: styles/flame.css.

type Variant = 'torch' | 'ember' | 'surge' | 'halo' | 'vortex' | 'wisp';
type Tone = 'praise' | 'flaw' | 'neutral';
interface Rect { x: number; y: number; w: number; h: number }
interface Act {
  el: HTMLElement; reg: HTMLElement; v: Variant; tone: Tone;
  ptr: boolean; foc: boolean; touch: boolean; touchTimer: number; off: boolean;
  s: number; r: Rect; mt: number; tx: number; ty: number; vx: number; seed: number;
  acc: number; acc2: number; head: number; fx: number; fy: number; n: number;
  lastFx: number; lastFy: number; nextFx: number; nextFy: number;
}
interface P {
  on: boolean; k: number; x: number; y: number; ox: number; oy: number; vx: number; vy: number; age: number; max: number;
  size: number; str: number; a: number; ts: number; p1: number; p2: number; p3: number; p4: number; shape: number; own: Act | null;
  // parâmetros de desenho calculados no passo de física
  rs: number; rw: number; rh: number; ra: number; rang: number;
  // ecos (posições anteriores) usados pelo vortex
  hx1: number; hy1: number; hx2: number; hy2: number; hT: number;
}

const K_TONGUE = 0, K_SPARK = 1, K_FLY = 2, K_VORTEX = 3, K_SMOKE = 4;
const POOL = 500;           // teto de partículas vivas no total
const N_ST = 10;            // estágios de cor (quente -> frio)
const N_SHAPES = 3;         // formas de língua
const TAU = Math.PI * 2;

// Paleta: núcleo -> verde vivo -> esmeralda -> verde escuro. t=0 quente (jovem), t=1 frio (morrendo).
const STOPS: number[][] = [[0, 216, 255, 233], [0.3, 70, 255, 160], [0.65, 31, 122, 84], [1, 10, 61, 39]];

// Tom: praise mais alto/brilhante, flaw baixo, escuro e fumacento.
const TONE = {
  praise: { e: 1.25, h: 1.2, ts: -0.08, al: 1, smoke: 0 },
  neutral: { e: 1, h: 1, ts: 0, al: 0.85, smoke: 0.25 },
  flaw: { e: 0.75, h: 0.8, ts: 0.18, al: 0.7, smoke: 1 },
} as const;

const pool: P[] = Array.from({ length: POOL }, () => ({
  on: false, k: 0, x: 0, y: 0, ox: 0, oy: 0, vx: 0, vy: 0, age: 0, max: 1, size: 1, str: 1, a: 1, ts: 0,
  p1: 0, p2: 0, p3: 0, p4: 0, shape: 0, own: null, rs: 0, rw: 0, rh: 0, ra: 0, rang: 0,
  hx1: 0, hy1: 0, hx2: 0, hy2: 0, hT: 0,
}));
let live = 0;
let poolCursor = 0;

const actives = new Map<HTMLElement, Act>();
let inited = false;
let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
const tongues: HTMLCanvasElement[] = []; // [shape * N_ST + stage]
const blobs: HTMLCanvasElement[] = [];   // brilhos redondos: só fumaça e brilhos pontuais
let cw = 0, ch = 0, cdpr = 1;
let raf = 0, last = 0, resizeTimer = 0;
let px = 0, py = 0;
let rm: MediaQueryList;
const holes: Rect[] = [{ x: 0, y: 0, w: 0, h: 0 }, { x: 0, y: 0, w: 0, h: 0 }];
const holeEls: (HTMLElement | null)[] = [null, null];

const rnd = Math.random;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// Ruído suave 1D dependente de x e do tempo (soma de senos): deriva lateral orgânica das chamas.
const nz = (x: number, t: number) => Math.sin(x * 0.031 + t * 2.3) * 0.5 + Math.sin(x * 0.017 - t * 3.1 + 1.7) * 0.3 + Math.sin(x * 0.053 + t * 5.3) * 0.2;

function palette(t: number): number[] {
  for (let i = 1; i < STOPS.length; i++) {
    const b = STOPS[i], a = STOPS[i - 1];
    if (t <= b[0]) {
      const k = (t - a[0]) / (b[0] - a[0]);
      return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
    }
  }
  return [10, 61, 39];
}

// Língua de fogo apontando para cima (ponta em y=2, bojo embaixo). lean desloca a ponta (formas assimétricas).
function tonguePath(g: CanvasRenderingContext2D, lean: number): void {
  g.beginPath();
  g.moveTo(32 + lean, 2);
  g.bezierCurveTo(32 + lean * 0.4 + 7, 38, 58, 60, 55, 92);
  g.bezierCurveTo(53, 116, 41, 126, 32, 126);
  g.bezierCurveTo(23, 126, 11, 116, 9, 92);
  g.bezierCurveTo(6, 60, 32 + lean * 0.4 - 7, 38, 32 + lean, 2);
  g.closePath();
}

function ensureCanvas(): boolean {
  if (ctx) return true;
  const c = document.createElement('canvas');
  c.setAttribute('aria-hidden', 'true');
  c.dataset.flameCanvas = '';
  // z-index 80: acima dos cards, abaixo do switch (100) e do modal (top layer).
  c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:80;display:none';
  const g = c.getContext('2d');
  if (!g) return false;
  document.body.appendChild(c);
  canvas = c; ctx = g;
  const leans = [0, 14, -12];
  for (let s = 0; s < N_SHAPES; s++) {
    for (let i = 0; i < N_ST; i++) {
      const [r, gr, b] = palette(i / (N_ST - 1)).map(Math.round);
      const t = document.createElement('canvas');
      t.width = 64; t.height = 128;
      const sg = t.getContext('2d');
      if (!sg) continue;
      sg.filter = 'blur(1.2px)';
      // Corpo: gradiente da base (cor do estágio) até a ponta transparente.
      let grad = sg.createLinearGradient(0, 126, 0, 2);
      grad.addColorStop(0, `rgba(${r},${gr},${b},0.95)`);
      grad.addColorStop(0.5, `rgba(${r},${gr},${b},0.55)`);
      grad.addColorStop(1, `rgba(${r},${gr},${b},0)`);
      sg.fillStyle = grad;
      tonguePath(sg, leans[s]);
      sg.fill();
      // Núcleo: a mesma forma menor e mais clara, ancorada na base (núcleo pequeno + halo estreito).
      const hr = Math.round(r + (216 - r) * 0.65), hg = Math.round(gr + (255 - gr) * 0.65), hb = Math.round(b + (233 - b) * 0.65);
      grad = sg.createLinearGradient(0, 126, 0, 20);
      grad.addColorStop(0, `rgba(${hr},${hg},${hb},0.9)`);
      grad.addColorStop(1, `rgba(${hr},${hg},${hb},0)`);
      sg.fillStyle = grad;
      sg.save();
      sg.translate(32, 126); sg.scale(0.42, 0.62); sg.translate(-32, -126);
      tonguePath(sg, leans[s] * 0.6);
      sg.fill();
      sg.restore();
      tongues.push(t);
    }
  }
  for (let i = 0; i < N_ST; i++) {
    const [r, gr, b] = palette(i / (N_ST - 1)).map(Math.round);
    const s = document.createElement('canvas');
    s.width = s.height = 64;
    const sg = s.getContext('2d');
    if (!sg) continue;
    const grad = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, `rgba(${r},${gr},${b},1)`);
    grad.addColorStop(0.35, `rgba(${r},${gr},${b},0.45)`);
    grad.addColorStop(1, `rgba(${r},${gr},${b},0)`);
    sg.fillStyle = grad; sg.fillRect(0, 0, 64, 64);
    blobs.push(s);
  }
  return tongues.length === N_SHAPES * N_ST && blobs.length === N_ST;
}

function fit(): void {
  if (!canvas || !ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const w = window.innerWidth, h = window.innerHeight;
  if (w === cw && h === ch && dpr === cdpr) return;
  cw = w; ch = h; cdpr = dpr;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.globalCompositeOperation = 'lighter'; // aditivo: o brilho soma, como fogo
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
}

function alloc(k: number, a: Act): P | null {
  for (let i = 0; i < POOL; i++) {
    const j = (poolCursor + i) % POOL;
    const p = pool[j];
    if (!p.on) {
      poolCursor = (j + 1) % POOL;
      p.on = true; p.k = k; p.age = 0; p.str = 0.4; p.a = 1; p.ts = 0; p.p1 = p.p2 = p.p3 = p.p4 = 0; p.vx = p.vy = 0;
      p.shape = (rnd() * N_SHAPES) | 0; p.own = a; p.ra = 0; a.n++; live++;
      return p;
    }
  }
  return null;
}
function kill(p: P): void { p.on = false; if (p.own) p.own.n--; p.own = null; live--; }

let pX = 0, pY = 0, nX = 0, nY = 0;
function perim(r: Rect, s: number): void {
  const per = 2 * (r.w + r.h);
  s = ((s % per) + per) % per;
  if (s < r.w) { pX = r.x + s; pY = r.y; nX = 0; nY = -1; return; }
  s -= r.w;
  if (s < r.h) { pX = r.x + r.w; pY = r.y + s; nX = 1; nY = 0; return; }
  s -= r.h;
  if (s < r.w) { pX = r.x + r.w - s; pY = r.y + r.h; nX = 0; nY = 1; return; }
  s -= r.w;
  pX = r.x; pY = r.y + r.h - s; nX = -1; nY = 0;
}

function glow(stage: number, x: number, y: number, size: number, alpha: number): void {
  const g = ctx!;
  g.globalAlpha = clamp(alpha, 0, 1);
  g.drawImage(blobs[clamp(stage, 0, N_ST - 1)], x - size / 2, y - size / 2, size, size);
}

/** Língua em (x,y) com ponta voltada para a direção ang (0 = cima). */
function tongue(shape: number, stage: number, x: number, y: number, w: number, h: number, ang: number, alpha: number): void {
  const g = ctx!, c = Math.cos(ang) * cdpr, s = Math.sin(ang) * cdpr;
  g.globalAlpha = alpha > 1 ? 1 : alpha;
  g.setTransform(c, s, -s, c, x * cdpr, y * cdpr);
  g.drawImage(tongues[shape * N_ST + clamp(stage, 0, N_ST - 1)], -w / 2, -h / 2, w, h);
  g.setTransform(cdpr, 0, 0, cdpr, 0, 0);
}

/* ---------- Emissão por variante ---------- */
function emit(a: Act, dt: number, time: number): void {
  const r = a.r, tp = TONE[a.tone];
  const pulse = a.tone === 'flaw' ? 0.78 + 0.22 * Math.sin(time * 1.5) : 1; // flaw: pulsação lenta
  const k = a.s * tp.e * pulse;
  switch (a.v) {
    case 'torch': {
      // 6–9 colunas; foco de 65% nas bordas laterais/base para emoldurar sem ofuscar o texto.
      const cols = clamp(Math.round(r.w / 48), 6, 9);
      const H = Math.min(Math.min(r.h * 0.3, 84) * tp.h, (r.h + a.mt) * 0.75);
      a.acc += cols * 7 * k * dt;
      for (let n = 0; a.acc >= 1 && n < 10; n++, a.acc -= 1) {
        const p = alloc(K_TONGUE, a); if (!p) break;
        const edge = rnd() < 0.65;
        const col = edge ? (rnd() < 0.5 ? 0 : cols - 1) : (rnd() * cols) | 0;
        const cf = 0.8 + 0.2 * Math.sin(time * 9 + col * 1.7); // flicker por coluna
        const localH = H * (edge ? 1 : 0.72);
        p.max = 0.45 + rnd() * 0.5;
        p.size = localH * (0.55 + rnd() * 0.45) * cf; p.str = 0.3 + rnd() * 0.14;
        p.p1 = edge
          ? r.x + (col === 0 ? rnd() * 0.18 : 0.82 + rnd() * 0.18) * r.w
          : r.x + (col + 0.5 + (rnd() - 0.5) * 0.5) * (r.w / cols);
        p.x = p.ox = p.p1; p.y = p.oy = r.y + r.h - p.size * 0.35;
        const D = localH * 0.5;
        p.vy = -(D / p.max) * 0.85; p.p2 = -(D / p.max) * 0.75; // sobe com aceleração leve
        p.p3 = rnd() * 100; p.p4 = 5 + rnd() * 8; p.a = 0.42 * tp.al; p.ts = tp.ts;
        if (tp.smoke > 0 && rnd() < 0.2 * tp.smoke) {
          const s = alloc(K_SMOKE, a);
          if (s) { s.x = p.p1; s.y = r.y + r.h - localH * 0.7; s.vx = (rnd() - 0.5) * 14; s.vy = -(22 + rnd() * 20); s.max = 1.6 + rnd(); s.size = 32 + rnd() * 20; s.a = 0.06; s.ts = 0.4; }
        }
      }
      a.acc2 += 14 * k * dt; // brasas na ponta
      for (let n = 0; a.acc2 >= 1 && n < 6; n++, a.acc2 -= 1) {
        const p = alloc(K_SPARK, a); if (!p) break;
        const edge = rnd() < 0.65;
        p.x = p.ox = edge ? r.x + (rnd() < 0.5 ? rnd() * 0.2 : 0.8 + rnd() * 0.2) * r.w : r.x + rnd() * r.w;
        p.y = p.oy = r.y + r.h - H * (0.2 + rnd() * 0.35);
        p.vy = -(60 + rnd() * 80); p.p1 = (rnd() - 0.5) * 70; p.p3 = rnd() * 100; p.p4 = 12;
        p.max = 0.65 + rnd() * 0.6; p.size = 5 + rnd() * 4; p.a = 0.8; p.ts = tp.ts;
      }
      break;
    }
    case 'ember': {
      // Faíscas concentradas na moldura (base 30% ou laterais 18%) para não cruzar sobre o texto.
      const area = clamp((r.w * r.h) / 50000, 0.7, 2);
      a.acc += 75 * area * k * dt;
      for (let n = 0; a.acc >= 1 && n < 14; n++, a.acc -= 1) {
        const p = alloc(K_SPARK, a); if (!p) break;
        if (rnd() < 0.55) {
          p.x = p.ox = r.x + rnd() * r.w;
          p.y = p.oy = r.y + r.h * (0.7 + 0.3 * rnd());
        } else {
          const left = rnd() < 0.5;
          p.x = p.ox = r.x + (left ? rnd() * 0.18 : 0.82 + rnd() * 0.18) * r.w;
          p.y = p.oy = r.y + r.h * (0.15 + 0.85 * rnd());
        }
        p.vy = -(40 + rnd() * 85); p.vx = (rnd() - 0.5) * 18;
        p.p1 = (p.x < r.x + r.w * 0.5 ? -1 : 1) * (18 + rnd() * 35); // deriva suave acompanhando a borda
        p.p3 = rnd() * 100; p.p4 = 12 + rnd() * 14;
        p.max = 0.85 + rnd() * 1.0; p.size = 5.5 + rnd() * 5.5; p.a = 0.95; p.ts = tp.ts;
      }
      a.acc2 += 5 * k * dt; // poucas chamas baixas na base
      for (let n = 0; a.acc2 >= 1 && n < 3; n++, a.acc2 -= 1) {
        const p = alloc(K_TONGUE, a); if (!p) break;
        p.max = 0.55 + rnd() * 0.3; p.size = 28 + rnd() * 14; p.str = 0.4;
        p.p1 = r.x + rnd() * r.w; p.x = p.ox = p.p1; p.y = p.oy = r.y + r.h - p.size * 0.3;
        p.vy = -(32 / p.max); p.p2 = -18; p.p3 = rnd() * 100; p.p4 = 5; p.a = 0.2 * tp.al; p.ts = tp.ts;
      }
      if (tp.smoke > 0 && rnd() < 0.05 * tp.smoke) {
        const s = alloc(K_SMOKE, a);
        if (s) { s.x = r.x + rnd() * r.w; s.y = r.y + r.h * 0.85; s.vx = 8; s.vy = -18; s.max = 1.8; s.size = 36; s.a = 0.06; s.ts = 0.4; }
      }
      break;
    }
    case 'halo': {
      // Cometas giram no perímetro (desenhados em ambient); aqui saem lambidas curtas de fogo para fora.
      const per = 2 * (r.w + r.h);
      a.head = (a.head + (per / 2.6) * dt) % per;
      a.acc += 50 * k * dt;
      for (let n = 0; a.acc >= 1 && n < 8; n++, a.acc -= 1) {
        const p = alloc(K_FLY, a); if (!p) break;
        perim(r, a.head + (n % 3) * per / 3 - rnd() * 20);
        const sp = 25 + rnd() * 35;
        p.x = p.ox = pX + nX * 2; p.y = p.oy = pY + nY * 2;
        p.vx = nX * sp + (rnd() - 0.5) * 20; p.vy = nY * sp - 15;
        p.max = 0.4 + rnd() * 0.3; p.size = 20 + rnd() * 14; p.str = 0.45; p.a = 0.6 * tp.al; p.ts = tp.ts;
      }
      break;
    }
    case 'vortex': {
      // Coluna helicoidal ancorada no terço inferior sob o cursor, contida para não tapar a leitura.
      const R0 = Math.min(r.w * 0.26, 105) * 0.85;
      const Hh = Math.min(r.h * 0.34, 108) * tp.h;
      a.acc += 30 * k * dt; // ~1s de vida => 25-40 vivas
      for (let n = 0; a.acc >= 1 && n < 4; n++, a.acc -= 1) {
        const p = alloc(K_VORTEX, a); if (!p) break;
        const v = 0.6 + rnd() * 0.9; // tamanhos diferentes
        p.max = 0.85 + rnd() * 0.3;
        p.p1 = rnd() * TAU; p.p2 = R0 * (0.7 + rnd() * 0.3); p.p3 = 2.2 + rnd() * 1.4; p.p4 = Hh * (0.8 + rnd() * 0.2);
        p.vy = p.p4 / p.max; // velocidade de subida, usada na orientação
        p.x = p.ox = a.tx; p.y = p.oy = r.y + r.h - 6; p.hx1 = p.hx2 = p.x; p.hy1 = p.hy2 = p.y; p.hT = 0;
        p.size = 46 * v; p.str = 0.2 + rnd() * 0.04; p.a = 0.28 * tp.al; p.ts = tp.ts - 0.05;
      }
      break;
    }
    case 'wisp': {
      a.acc += 6 * k * dt; // fumaça muito leve; os fios saem em ambient()
      for (; a.acc >= 1; a.acc -= 1) {
        const p = alloc(K_SMOKE, a); if (!p) break;
        p.x = a.tx + (rnd() - 0.5) * 14; p.y = a.ty; p.vx = (rnd() - 0.5) * 20; p.vy = -(20 + rnd() * 25);
        p.max = 1.8 + rnd(); p.size = 30 + rnd() * 20; p.a = 0.05; p.ts = 0.25;
      }
      break;
    }
    case 'surge': {
      a.acc += 55 * a.s * tp.e * dt; // faíscas saem das cabeças dos raios (a.fx = topo, a.fy = base)
      for (let n = 0; a.acc >= 1 && n < 8; n++, a.acc -= 1) {
        const p = alloc(K_SPARK, a); if (!p) break;
        const ang = rnd() * TAU, sp = 70 + rnd() * 110, top = (n & 1) === 0;
        p.x = p.ox = top ? a.fx : a.fy; p.y = p.oy = top ? r.y : r.y + r.h;
        p.vx = Math.cos(ang) * sp; p.vy = Math.sin(ang) * sp * 0.8; p.p1 = 0; p.p4 = 0; p.p3 = rnd() * 100;
        p.max = 0.2 + rnd() * 0.25; p.size = 4 + rnd() * 4; p.a = 0.9; p.ts = tp.ts;
      }
      break;
    }
  }
}

/* ---------- Elementos contínuos: base da tocha, raios, cometas, fios ---------- */
function bolt(a: Act, y0: number, headU: number, dirR: boolean, time: number, salt: number): number {
  const g = ctx!, r = a.r;
  const len = r.w * 0.45;
  const head = r.x + r.w * headU;
  const tail = clamp(dirR ? head - len : head + len, r.x, r.x + r.w);
  const n = clamp(Math.ceil(Math.abs(head - tail) / 12) + 1, 2, 70);
  const bucket = Math.floor(time * 26) * 131 + salt; // o raio "treme" ~26x/s
  const grad = g.createLinearGradient(tail, 0, head, 0);
  grad.addColorStop(0, 'rgba(70,255,160,0)'); grad.addColorStop(0.7, 'rgba(70,255,160,0.75)'); grad.addColorStop(1, 'rgba(216,255,233,1)');
  const dir = y0 <= r.y + 1 ? 1 : -1; // 1: interior fica abaixo da borda
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const kk = i / (n - 1);
    const x = tail + (head - tail) * kk;
    const y = y0 + (hash(i + bucket) - 0.5) * 2 * (4 + 6 * kk) * (i === 0 ? 0 : 1);
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.strokeStyle = grad;
  g.globalAlpha = a.s * 0.24; g.lineWidth = 8; g.stroke();   // glow estreito
  g.globalAlpha = a.s * 0.6; g.lineWidth = 2.8; g.stroke();
  g.globalAlpha = a.s; g.lineWidth = 1; g.stroke();          // núcleo claro
  // Ramificações: 1–2 galhos irregulares para dentro do card, que mudam a cada "tremor".
  for (let b = 0; b < 2; b++) {
    if (hash(bucket * 0.37 + salt + b * 11) > 0.55) continue;
    const bi = 1 + Math.floor(hash(bucket + b * 5) * (n - 1));
    const kk = bi / (n - 1);
    let bx = tail + (head - tail) * kk, by = y0;
    g.beginPath(); g.moveTo(bx, by);
    const segs = 3 + Math.floor(hash(bucket + b) * 3);
    for (let i = 0; i < segs; i++) { bx += (hash(bucket + i * 7 + b) - 0.45) * 20; by += dir * (6 + hash(bucket + i * 3 + b) * 9); g.lineTo(bx, by); }
    g.globalAlpha = a.s * 0.65 * (0.4 + 0.6 * kk); g.lineWidth = 0.9; g.strokeStyle = '#46ffa0'; g.stroke();
  }
  glow(1, head, y0, 22, a.s * 0.7);
  return head;
}

function ambient(a: Act, time: number): void {
  const g = ctx!, r = a.r, tp = TONE[a.tone];
  switch (a.v) {
    case 'torch': {
      // Base larga e contida: leito de línguas baixas colado na borda inferior.
      const cols = clamp(Math.round(r.w / 48), 6, 9) * 2;
      const pulse = a.tone === 'flaw' ? 0.78 + 0.22 * Math.sin(time * 1.5) : 1;
      for (let i = 0; i < cols; i++) {
        const f = 0.6 + 0.4 * Math.sin(time * 11 + i * 2.3 + a.seed) * Math.sin(time * 5.3 + i * 1.1);
        const hv = 0.6 + 0.8 * hash(i + a.seed); // alturas irregulares: evita o ar de fileira de gotas
        const w = (r.w / cols) * (1.7 + hv * 0.8), h = (14 + 24 * f * hv) * tp.h;
        const lean = Math.sin(time * 3 + i) * 0.15;
        tongue(i % 3, 2 + (a.tone === 'flaw' ? 2 : 0), r.x + (i + 0.5 + (hash(i * 3 + a.seed) - 0.5) * 0.6) * (r.w / cols), r.y + r.h + 2 - h / 2, w, h, lean, 0.26 * a.s * pulse * tp.al);
      }
      break;
    }
    case 'halo': {
      // 3 cometas com cauda alongada seguindo o perímetro (segmentos que afinam e escurecem). Interior limpo.
      const per = 2 * (r.w + r.h);
      const L = clamp(per * 0.2, 90, 300), SEG = 16;
      g.lineCap = 'butt'; // caps redondos sobrepostos somem em branco no modo aditivo
      for (let i = 0; i < 3; i++) {
        const base = a.head + (i * per) / 3;
        perim(r, base);
        const hx = pX, hy = pY;
        g.beginPath(); g.moveTo(hx, hy);
        for (let j = 1; j <= SEG; j++) { perim(r, base - L * (j / SEG)); g.lineTo(pX, pY); }
        // UM path contínuo com gradiente ao longo do comprimento (sem círculos espaçados).
        const gr = g.createLinearGradient(hx, hy, pX, pY);
        gr.addColorStop(0, 'rgba(216,255,233,0.95)'); gr.addColorStop(0.2, 'rgba(70,255,160,0.8)');
        gr.addColorStop(0.65, 'rgba(31,122,84,0.35)'); gr.addColorStop(1, 'rgba(10,61,39,0)');
        g.strokeStyle = gr; g.lineCap = 'round'; g.lineJoin = 'round';
        g.globalAlpha = a.s * 0.18; g.lineWidth = 14; g.stroke();
        g.globalAlpha = a.s * 0.4 * tp.al; g.lineWidth = 6; g.stroke();
        g.globalAlpha = a.s * tp.al; g.lineWidth = 2.2; g.stroke();
        glow(1, hx, hy, 18, 0.6 * a.s);
      }
      g.lineCap = 'round';
      break;
    }
    case 'vortex': {
      // Glow vertical estreito no eixo do cursor ancorado no terço inferior + núcleo na base.
      const Hh = Math.min(r.h * 0.34, 108) * tp.h, by = r.y + r.h - 6;
      const gr = g.createLinearGradient(0, by, 0, by - Hh);
      gr.addColorStop(0, 'rgba(70,255,160,0.14)'); gr.addColorStop(1, 'rgba(31,122,84,0)');
      g.globalAlpha = a.s * tp.al; g.fillStyle = gr;
      g.fillRect(a.tx - 14, by - Hh, 28, Hh);
      glow(1, a.tx, by, 32, 0.3 * a.s * tp.al);
      break;
    }
    case 'surge': {
      const ph = (time * 0.55 + a.seed) % 2;
      const ph2 = (time * 0.55 + a.seed + 0.5) % 2;
      a.fx = bolt(a, r.y, ph < 1 ? ph : 2 - ph, ph < 1, time, 1);
      a.fy = bolt(a, r.y + r.h, ph2 < 1 ? ph2 : 2 - ph2, ph2 < 1, time, 9);
      break;
    }
    case 'wisp': {
      // 4 fios contínuos sutis (1 path + gradiente por fio = ~8 strokes/frame) inclinados pela inércia do mouse.
      const lean = clamp(-a.vx * 0.1, -48, 48);
      const room = a.ty - (r.y - a.mt) - 6;
      const SEG = 14;
      for (let f = 0; f < 4; f++) {
        const len = Math.min((78 + 32 * hash(f + a.seed)) * tp.h, room) * a.s;
        if (len < 8) continue;
        const ph = f * 1.57 + a.seed;
        let lastX = a.tx, lastY = a.ty;
        g.beginPath();
        g.moveTo(a.tx, a.ty);
        for (let i = 1; i <= SEG; i++) {
          const kk = i / SEG;
          const x = a.tx + Math.sin(kk * 4.4 + time * 1.8 * (0.75 + f * 0.14) + ph) * (15 + f * 6) * kk + (f - 1.5) * 5 * kk + lean * kk * kk;
          const y = a.ty - kk * len;
          g.lineTo(x, y);
          lastX = x; lastY = y;
        }
        const gr = g.createLinearGradient(a.tx, a.ty, lastX, lastY);
        gr.addColorStop(0, 'rgba(216,255,233,0.9)');
        gr.addColorStop(0.28, 'rgba(70,255,160,0.8)');
        gr.addColorStop(0.7, 'rgba(31,122,84,0.4)');
        gr.addColorStop(1, 'rgba(10,61,39,0)');
        g.strokeStyle = gr;
        g.lineWidth = 5; g.globalAlpha = 0.16 * a.s; g.stroke();
        g.lineWidth = 1.8; g.globalAlpha = 0.72 * tp.al * a.s; g.stroke();
      }
      glow(2, a.tx, a.ty, 22, 0.16 * a.s);
      break;
    }
    default: break; // ember: só partículas
  }
}

/* ---------- Física das partículas (calcula também os parâmetros de desenho) ---------- */
function stepParticles(dt: number, time: number): void {
  for (let i = 0; i < POOL; i++) {
    const p = pool[i];
    if (!p.on) continue;
    p.age += dt;
    const u = p.age / p.max;
    if (u >= 1) { kill(p); continue; }
    p.ox = p.x; p.oy = p.y;
    let stage = u, al = p.a, len = p.size, wid = p.size * p.str;
    switch (p.k) {
      case K_TONGUE:
        p.vy += p.p2 * dt; p.vy *= Math.pow(0.5, dt);
        p.y += p.vy * dt;
        p.x = p.p1 + nz(p.p1 + p.p3, time + p.age) * p.p4 * (0.3 + u) * 2;
        stage = u * 0.9;
        // Flicker rápido por partícula; encolhe e escurece ao longo da vida (afina na ponta).
        al *= Math.min(u * 8, 1) * Math.pow(1 - u, 1.1) * (0.75 + 0.25 * Math.sin(p.age * 34 + p.p3));
        len *= 1 - u * 0.5; wid *= 1 - u * 0.65;
        break;
      case K_SPARK:
        p.vx += p.p1 * dt;
        p.x += (p.vx + nz(p.x + p.p3, time) * p.p4) * dt; p.y += p.vy * dt;
        p.vy *= Math.pow(0.7, dt);
        stage = 0.05 + u * 0.5;
        al *= (1 - u) * (0.6 + 0.4 * Math.sin(p.age * 40 + p.p3));
        len = p.size * 0.7 + Math.hypot(p.x - p.ox, p.y - p.oy) * 5; wid = p.size * 0.5;
        break;
      case K_FLY:
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.pow(0.25, dt); p.vy *= Math.pow(0.25, dt);
        stage = u * 0.9; al *= Math.pow(1 - u, 1.2); len *= 1 - u * 0.4; wid *= 1 - u * 0.6;
        break;
      case K_VORTEX: {
        const o = p.own!;
        const ph = p.p1 + p.p3 * p.age * (1 + 1.8 * u) + nz(p.p1 * 10, time) * 0.3; // gira mais rápido com a altura
        const rad = p.p2 * (1 - 0.85 * u);
        const rise = 1 - Math.pow(1 - u, 1.4);
        p.hT += dt;
        if (p.hT > 0.04) { p.hT = 0; p.hx2 = p.hx1; p.hy2 = p.hy1; p.hx1 = p.ox; p.hy1 = p.oy; }
        p.x = o.tx + Math.cos(ph) * rad;
        p.y = o.r.y + o.r.h - 6 - p.p4 * rise + Math.sin(ph) * rad * 0.22;
        stage = u * 0.9; al *= Math.min(u * 6, 1) * Math.pow(1 - u, 1.2); len *= 1 - u * 0.5; wid *= 1 - u * 0.6;
        break;
      }
      case K_SMOKE:
        p.x += p.vx * dt; p.y += p.vy * dt;
        stage = 0.85; al *= Math.sin(u * Math.PI); len = wid = p.size * (1 + u * 1.6);
        break;
    }
    p.rs = clamp(Math.round((stage + p.ts) * (N_ST - 1)), 0, N_ST - 1);
    p.rw = wid; p.rh = len; p.ra = al;
    p.rang = p.k === K_SMOKE ? 0 : Math.atan2(p.x - p.ox, -(p.y - p.oy) + (p.k === K_TONGUE ? 0.4 : 0));
    if (p.k === K_TONGUE) p.rang = clamp(p.rang, -0.8, 0.8);
    if (p.k === K_VORTEX) { // tangente orbital atenuada + subida forte
      p.rang = clamp(Math.atan2((p.x - p.ox) / dt * 0.3, -(p.y - p.oy) / dt + p.vy * 2), -1.1, 1.1);
    }
  }
}

function drawParticles(a: Act): void {
  if (a.n <= 0) return;
  for (let i = 0; i < POOL; i++) {
    const p = pool[i];
    if (!p.on || p.own !== a || p.ra < 0.01 || p.rh < 1) continue;
    if (p.k === K_SMOKE) glow(p.rs, p.x, p.y, p.rw, p.ra);
    else if (p.k === K_SPARK) { glow(p.rs + 2, p.x, p.y, p.rw * 5, p.ra * 0.35); tongue(p.shape, p.rs, p.x, p.y, p.rw, p.rh, p.rang, p.ra); }
    else if (p.k === K_VORTEX) {
      tongue(p.shape, p.rs, p.x, p.y, p.rw, p.rh, p.rang, p.ra);
      tongue(p.shape, Math.min(N_ST - 1, p.rs + 1), p.hx1, p.hy1, p.rw * 0.9, p.rh * 0.9, p.rang, p.ra * 0.5);
      tongue(p.shape, Math.min(N_ST - 1, p.rs + 2), p.hx2, p.hy2, p.rw * 0.8, p.rh * 0.8, p.rang, p.ra * 0.25);
    }
    else tongue(p.shape, p.rs, p.x, p.y, p.rw, p.rh, p.rang, p.ra);
  }
}

/* ---------- Loop ---------- */
// Passo 1 (somente leitura DOM): atualiza geometria e alvo sem escrever estilos inline.
function readAct(a: Act, dt: number): boolean {
  if (a.off) { a.s -= dt * 2.2; if (a.s <= 0 && a.n <= 0) return false; if (a.s < 0) a.s = 0; } else a.s = Math.min(1, a.s + dt * 4);
  const b = a.reg.getBoundingClientRect();
  a.r.x = b.left; a.r.y = b.top; a.r.w = b.width; a.r.h = b.height;
  // Alvo: ponteiro preso ao retângulo; sem ponteiro (foco por teclado), o centro.
  const follow = a.ptr || a.touch;
  const gx = follow ? clamp(px, b.left, b.right) : b.left + b.width / 2;
  const gy = follow ? clamp(py, b.top, b.bottom) : b.top + b.height / 2;
  const kk = Math.min(1, dt * 12), ox = a.tx;
  a.tx += (gx - a.tx) * kk; a.ty += (gy - a.ty) * kk;
  a.vx += ((a.tx - ox) / Math.max(dt, 0.001) - a.vx) * 0.2;
  if (!a.off) {
    const be = a.reg === a.el ? b : a.el.getBoundingClientRect();
    a.nextFx = a.tx - be.left;
    a.nextFy = a.ty - be.top;
  }
  return true;
}

// Recorte: retângulo do elemento + margem pequena (topo maior para as chamas subirem), menos barra de progresso e switch.
function applyClip(g: CanvasRenderingContext2D, a: Act): void {
  const r = a.r, m = 12;
  const x0 = r.x - m, y0 = r.y - a.mt, x1 = r.x + r.w + m, y1 = r.y + r.h + m;
  g.beginPath();
  g.rect(x0, y0, x1 - x0, y1 - y0);
  for (const h of holes) {
    if (h.w < 1) continue;
    const ix0 = Math.max(x0, h.x), iy0 = Math.max(y0, h.y), ix1 = Math.min(x1, h.x + h.w), iy1 = Math.min(y1, h.y + h.h);
    if (ix1 > ix0 && iy1 > iy0) g.rect(ix0, iy0, ix1 - ix0, iy1 - iy0);
  }
  g.clip('evenodd');
}

function updateHoles(): void {
  const sel = ['.progress', '[data-spoiler-switch]'];
  for (let i = 0; i < 2; i++) {
    let e = holeEls[i];
    if (!e || !e.isConnected) e = holeEls[i] = document.querySelector<HTMLElement>(sel[i]);
    const h = holes[i];
    if (!e) { h.w = 0; continue; }
    const b = e.getBoundingClientRect();
    h.x = b.left; h.y = b.top; h.w = b.width; h.h = b.height;
  }
}

// Surge precisa da posição das cabeças antes de emitir faíscas; calculada aqui sem desenhar.
function ambientPrep(a: Act, time: number): void {
  if (a.v !== 'surge') return;
  const ph = (time * 0.55 + a.seed) % 2, ph2 = (time * 0.55 + a.seed + 0.5) % 2;
  a.fx = a.r.x + a.r.w * (ph < 1 ? ph : 2 - ph);
  a.fy = a.r.x + a.r.w * (ph2 < 1 ? ph2 : 2 - ph2);
}

function tick(now: number): void {
  raf = 0;
  const g = ctx;
  if (!g || !canvas) return;
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  fit();
  g.setTransform(cdpr, 0, 0, cdpr, 0, 0);
  g.clearRect(0, 0, cw, ch);
  const time = now / 1000;

  // Passo 1 (só leituras DOM)
  for (const [el, a] of actives) {
    if (!readAct(a, dt)) actives.delete(el);
  }

  // Passo 2 (só escritas DOM, evitando layout thrashing e writes redundantes)
  for (const a of actives.values()) {
    if (a.off) continue;
    if (Math.abs(a.nextFx - a.lastFx) > 0.5 || Math.abs(a.nextFy - a.lastFy) > 0.5 || Number.isNaN(a.lastFx)) {
      a.lastFx = a.nextFx;
      a.lastFy = a.nextFy;
      a.el.style.setProperty('--fx', a.nextFx.toFixed(1) + 'px');
      a.el.style.setProperty('--fy', a.nextFy.toFixed(1) + 'px');
    }
  }

  // Passo 3 (física e canvas)
  for (const a of actives.values()) {
    if (a.r.y + a.r.h < -50 || a.r.y > ch + 50 || a.r.w < 1) continue;
    if (!a.off) { ambientPrep(a, time); emit(a, dt, time); }
  }
  stepParticles(dt, time);
  for (const a of actives.values()) {
    if (a.r.w < 1) continue;
    g.save();
    applyClip(g, a);
    ambient(a, time);
    drawParticles(a);
    g.restore();
  }
  g.globalAlpha = 1;
  if (actives.size > 0 || live > 0) raf = requestAnimationFrame(tick);
  else canvas.style.display = 'none';
}

function start(): void {
  if (raf || document.hidden || rm.matches || !ensureCanvas() || !canvas) return;
  canvas.style.display = 'block';
  fit();
  updateHoles();
  last = performance.now();
  raf = requestAnimationFrame(tick);
}

/* ---------- Ativação ---------- */
function activate(el: HTMLElement): Act {
  let a = actives.get(el);
  if (!a) {
    // Galeria: o fogo fica dentro do quadro/mídia para não cobrir a legenda.
    const reg = el.querySelector<HTMLElement>('.scene__frame, .scene__media') ?? el;
    const b = reg.getBoundingClientRect();
    const v = (el.dataset.flame as Variant) || 'torch';
    const t = el.dataset.tone as Tone;
    const top = v === 'surge' || v === 'halo' ? 14 : Math.min(b.height * 0.28, 64);
    const tx = clamp(px, b.left, b.right);
    const ty = clamp(py, b.top, b.bottom);
    const be = reg === el ? b : el.getBoundingClientRect();
    const fx0 = tx - be.left;
    const fy0 = ty - be.top;
    a = {
      el, reg, v, tone: t === 'praise' || t === 'flaw' ? t : 'neutral', ptr: false, foc: false, touch: false, touchTimer: 0, off: false,
      s: 0, r: { x: b.left, y: b.top, w: b.width, h: b.height }, mt: top, tx, ty,
      vx: 0, seed: rnd() * 10, acc: 0, acc2: 0, head: rnd() * 1000, fx: 0, fy: 0, n: 0,
      lastFx: fx0, lastFy: fy0, nextFx: fx0, nextFy: fy0,
    };
    actives.set(el, a);
    el.style.setProperty('--fx', fx0.toFixed(1) + 'px');
    el.style.setProperty('--fy', fy0.toFixed(1) + 'px');
  }
  if (a.off) a.off = false;
  el.setAttribute('data-flame-on', '');
  start();
  return a;
}

function release(a: Act): void {
  if (a.ptr || a.foc || a.touch) return;
  a.off = true;
  a.el.removeAttribute('data-flame-on');
  if (rm.matches) actives.delete(a.el); // sem canvas: nada para desvanecer
}

const find = (t: EventTarget | null): HTMLElement | null =>
  t instanceof Element ? t.closest<HTMLElement>('[data-flame]') : null;

function onPointerEnter(e: PointerEvent): void {
  px = e.clientX; py = e.clientY;
  const el = find(e.target);
  if (!el) return;
  const a = activate(el);
  if (e.pointerType === 'touch') {
    a.touch = true; // sem hover: acende por ~1.2s
    window.clearTimeout(a.touchTimer);
    a.touchTimer = window.setTimeout(() => { a.touch = false; release(a); }, 1200);
  } else a.ptr = true;
}

function onPointerOut(e: PointerEvent): void {
  if (e.pointerType === 'touch') return;
  const from = find(e.target);
  if (!from || from === find(e.relatedTarget)) return;
  const a = actives.get(from);
  if (a) { a.ptr = false; release(a); }
}

function onFocusIn(e: FocusEvent): void {
  const el = find(e.target);
  if (!el) return;
  try { if (!(e.target as Element).matches(':focus-visible')) return; } catch { /* seletor não suportado: segue */ }
  activate(el).foc = true;
}

function onFocusOut(e: FocusEvent): void {
  const from = find(e.target);
  if (!from || from === find(e.relatedTarget)) return;
  const a = actives.get(from);
  if (a) { a.foc = false; release(a); }
}

function reset(): void {
  for (const a of actives.values()) { window.clearTimeout(a.touchTimer); a.el.removeAttribute('data-flame-on'); }
  actives.clear();
  for (const p of pool) { p.on = false; p.own = null; }
  live = 0;
  if (raf) { cancelAnimationFrame(raf); raf = 0; }
  if (canvas) canvas.style.display = 'none';
}

function onResizeDebounced(): void {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    fit();
    updateHoles();
  }, 150);
}

export function initFlame(): void {
  if (inited || typeof document === 'undefined') return;
  inited = true;
  rm = window.matchMedia('(prefers-reduced-motion: reduce)');
  document.addEventListener('pointerover', onPointerEnter, { passive: true });
  document.addEventListener('pointerdown', onPointerEnter, { passive: true });
  document.addEventListener('pointerout', onPointerOut, { passive: true });
  document.addEventListener('pointermove', (e) => { px = e.clientX; py = e.clientY; }, { passive: true });
  document.addEventListener('focusin', onFocusIn);
  document.addEventListener('focusout', onFocusOut);
  window.addEventListener('resize', onResizeDebounced, { passive: true });
  document.addEventListener('spoilers:change', () => requestAnimationFrame(updateHoles));
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); }); // aba oculta: para tudo
  rm.addEventListener('change', () => { if (rm.matches) reset(); });
}
