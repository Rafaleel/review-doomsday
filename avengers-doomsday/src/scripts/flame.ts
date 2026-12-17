// Fogo verde (Doctor Doom) no hover/foco/toque de qualquer [data-flame].
// Um único canvas 2D de viewport, partículas em pool fixo, loop que só roda enquanto há alvo ativo ou partícula viva.
// Eventos delegados em document (nenhum listener por elemento). Complemento em CSS: styles/flame.css.

type Variant = 'torch' | 'ember' | 'surge' | 'halo' | 'vortex' | 'wisp';
type Tone = 'praise' | 'flaw' | 'neutral';
interface Rect { x: number; y: number; w: number; h: number }
interface Act {
  el: HTMLElement; v: Variant; tone: Tone;
  ptr: boolean; foc: boolean; touch: boolean; touchTimer: number; off: boolean;
  s: number; r: Rect; tx: number; ty: number; vx: number; seed: number;
  acc: number; acc2: number; head: number; fx: number; fy: number;
}
interface P {
  on: boolean; k: number; x: number; y: number; vx: number; vy: number; age: number; max: number;
  size: number; str: number; a: number; ts: number; p1: number; p2: number; p3: number; p4: number; own: Act | null;
}

// Tipos de partícula
const K_TONGUE = 0, K_EMBER = 1, K_ORBIT = 2, K_VORTEX = 3, K_SMOKE = 4, K_SPARK = 5;
const POOL = 500;           // teto de partículas vivas no total (spec)
const N_SPR = 14;           // estágios de cor pré-renderizados (quente -> frio)
const TAU = Math.PI * 2;

// Paleta do fogo: núcleo -> verde vivo -> esmeralda -> base escura. t=0 quente (jovem), t=1 frio (morrendo).
const STOPS: number[][] = [[0, 216, 255, 233], [0.3, 70, 255, 160], [0.65, 31, 122, 84], [1, 10, 61, 39]];

// Parâmetros por tom: praise mais alto/brilhante, flaw mais baixo, escuro e fumacento.
const TONE = {
  praise: { e: 1.3, h: 1.25, ts: -0.1, al: 1, smoke: 0 },
  neutral: { e: 1, h: 1, ts: 0, al: 0.85, smoke: 0.25 },
  flaw: { e: 0.72, h: 0.8, ts: 0.2, al: 0.7, smoke: 1 },
} as const;

const pool: P[] = Array.from({ length: POOL }, () => ({
  on: false, k: 0, x: 0, y: 0, vx: 0, vy: 0, age: 0, max: 1, size: 1, str: 1, a: 1, ts: 0, p1: 0, p2: 0, p3: 0, p4: 0, own: null,
}));
let live = 0;
let poolCursor = 0;

const actives = new Map<HTMLElement, Act>();
let inited = false;
let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let sprites: HTMLCanvasElement[] = [];
let cw = 0, ch = 0, cdpr = 0;
let raf = 0, last = 0;
let px = 0, py = 0;
let rm: MediaQueryList;

const rnd = Math.random;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
// Hash determinístico barato para o jitter dos raios (sem alocar).
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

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
  // Sprites de brilho: gradiente radial por estágio de cor, desenhados com drawImage (muito mais barato que gradiente por partícula).
  sprites = [];
  for (let i = 0; i < N_SPR; i++) {
    const s = document.createElement('canvas');
    s.width = s.height = 64;
    const sg = s.getContext('2d');
    if (!sg) continue;
    const [r, gr, b] = palette(i / (N_SPR - 1)).map(Math.round);
    const grad = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, `rgba(${r},${gr},${b},1)`);
    grad.addColorStop(0.35, `rgba(${r},${gr},${b},0.5)`);
    grad.addColorStop(1, `rgba(${r},${gr},${b},0)`);
    sg.fillStyle = grad;
    sg.fillRect(0, 0, 64, 64);
    sprites.push(s);
  }
  return sprites.length === N_SPR;
}

function fit(): void {
  if (!canvas || !ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth, h = window.innerHeight;
  if (w === cw && h === ch && dpr === cdpr) return;
  cw = w; ch = h; cdpr = dpr;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = 'lighter'; // aditivo: o brilho soma, como fogo
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
}

function alloc(k: number): P | null {
  for (let i = 0; i < POOL; i++) {
    const j = (poolCursor + i) % POOL;
    const p = pool[j];
    if (!p.on) {
      poolCursor = (j + 1) % POOL;
      p.on = true; p.k = k; p.age = 0; p.str = 1; p.a = 1; p.ts = 0; p.p1 = p.p2 = p.p3 = p.p4 = 0; p.vx = p.vy = 0; p.own = null;
      live++;
      return p;
    }
  }
  return null;
}

// Ponto/normal no perímetro do retângulo (valores em variáveis de módulo para não alocar)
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
  g.drawImage(sprites[clamp(stage, 0, N_SPR - 1)], x - size / 2, y - size / 2, size, size);
}

/* ---------- Emissão por variante ---------- */
function emit(a: Act, dt: number, time: number): void {
  const r = a.r, tp = TONE[a.tone];
  const pulse = a.tone === 'flaw' ? 0.78 + 0.22 * Math.sin(time * 1.5) : 1; // flaw: pulsação lenta
  const k = a.s * tp.e * pulse;
  switch (a.v) {
    case 'torch': {
      // Colunas ao longo da borda inferior; cada coluna emite línguas que tremulam lateralmente.
      const cols = clamp(Math.round(r.w / 26), 4, 22);
      a.acc += cols * 5 * k * dt;
      const H = Math.min(r.h * 0.9, 240) * tp.h + 40;
      for (let n = 0; a.acc >= 1 && n < 12; n++, a.acc -= 1) {
        const p = alloc(K_TONGUE); if (!p) break;
        const col = (rnd() * cols) | 0;
        p.max = 0.8 + rnd() * 0.7;
        p.p1 = r.x + (col + 0.5 + (rnd() - 0.5) * 0.8) * (r.w / cols);
        p.x = p.p1; p.y = r.y + r.h - 2;
        p.vy = -H / (p.max * 0.72); // a velocidade decai (0.55^t), este fator compensa para alcançar a altura H
        p.p2 = 5 + rnd() * 5; p.p3 = rnd() * TAU; p.p4 = 4 + rnd() * 9;
        p.size = 26 + rnd() * 18; p.str = 1.7 + rnd() * 0.8; p.a = 0.34 * tp.al; p.ts = tp.ts;
        // Brasas na ponta: 1 em 7 sobe mais rápido que a língua e passa da altura dela.
        if (rnd() < 0.14) {
          const e = alloc(K_EMBER);
          if (e) {
            e.x = p.x; e.y = p.y; e.vy = -H * 1.1 / 1.1; e.max = 1.1 + rnd(); e.p1 = (rnd() - 0.5) * 50;
            e.p2 = 3 + rnd() * 4; e.p3 = rnd() * TAU; e.p4 = 10 + rnd() * 14; e.size = 4 + rnd() * 3; e.a = 0.9; e.ts = tp.ts;
          }
        }
        if (tp.smoke > 0 && rnd() < 0.3 * tp.smoke) {
          const s = alloc(K_SMOKE);
          if (s) { s.x = p.x; s.y = p.y - H * 0.4; s.vx = (rnd() - 0.5) * 16; s.vy = -(24 + rnd() * 24); s.max = 1.6 + rnd(); s.size = 40 + rnd() * 30; s.a = 0.16; s.ts = 0.3; }
        }
      }
      break;
    }
    case 'ember': {
      // Quase só partículas: brasas que se soltam do corpo do card, derivam para o lado e somem.
      const area = clamp((r.w * r.h) / 50000, 0.7, 2);
      a.acc += 26 * area * k * dt;
      for (let n = 0; a.acc >= 1 && n < 10; n++, a.acc -= 1) {
        const p = alloc(K_EMBER); if (!p) break;
        p.x = r.x + rnd() * r.w; p.y = r.y + r.h * (0.35 + 0.65 * rnd());
        p.vy = -(40 + rnd() * 70); p.p1 = (rnd() < 0.5 ? -1 : 1) * (15 + rnd() * 30); // aceleração lateral = vento
        p.p2 = 3 + rnd() * 5; p.p3 = rnd() * TAU; p.p4 = 10 + rnd() * 18;
        p.max = 1.3 + rnd() * 1.3; p.size = 3 + rnd() * 4; p.a = 0.9 * tp.al + 0.1; p.ts = tp.ts;
        if (tp.smoke > 0 && rnd() < 0.12 * tp.smoke) {
          const s = alloc(K_SMOKE);
          if (s) { s.x = p.x; s.y = p.y; s.vx = p.p1 * 0.3; s.vy = -20; s.max = 2; s.size = 36; s.a = 0.12; s.ts = 0.3; }
        }
      }
      break;
    }
    case 'halo': {
      // Dois cometas percorrem o perímetro; deixam rastro que se solta para fora e sobe.
      const per = 2 * (r.w + r.h);
      const speed = per / 2.4;
      a.head = (a.head + speed * dt) % per;
      a.acc += 160 * k * dt;
      for (let n = 0; a.acc >= 1 && n < 16; n++, a.acc -= 1) {
        const p = alloc(K_ORBIT); if (!p) break;
        p.p1 = a.head + (n & 1 ? per / 2 : 0) - rnd() * 16; p.vx = speed * 0.7;
        p.vy = 14 + rnd() * 26; p.p2 = 10 + rnd() * 20; p.max = 0.35 + rnd() * 0.35;
        p.size = 12 + rnd() * 12; p.a = 0.5 * tp.al + 0.1; p.ts = tp.ts; p.own = a;
      }
      break;
    }
    case 'vortex': {
      // Partículas em espiral ao redor do cursor, fechando o raio enquanto sobem.
      a.acc += 90 * k * dt;
      const sc = clamp(r.w / 320, 0.6, 1.2);
      for (let n = 0; a.acc >= 1 && n < 12; n++, a.acc -= 1) {
        const p = alloc(K_VORTEX); if (!p) break;
        const r0 = (22 + rnd() * 70) * sc;
        p.p1 = rnd() * TAU; p.p2 = r0; p.p3 = 3 + 120 / r0; // menor raio gira mais rápido
        p.vy = (70 + rnd() * 80) * tp.h; p.max = 0.7 + rnd() * 0.6;
        p.size = 14 + rnd() * 14; p.a = 0.4 * tp.al + 0.05; p.ts = tp.ts; p.own = a;
      }
      break;
    }
    case 'wisp': {
      // Fumaça leve saindo do cursor; os fios são desenhados em ambient().
      a.acc += 6 * k * dt;
      for (; a.acc >= 1; a.acc -= 1) {
        const p = alloc(K_SMOKE); if (!p) break;
        p.x = a.tx + (rnd() - 0.5) * 14; p.y = a.ty; p.vx = (rnd() - 0.5) * 20; p.vy = -(20 + rnd() * 25);
        p.max = 1.8 + rnd(); p.size = 30 + rnd() * 20; p.a = 0.1; p.ts = 0.15;
      }
      break;
    }
    case 'surge': {
      // Faíscas saindo da cabeça dos raios (posição calculada em ambient, guardada em a.fx/a.fy).
      a.acc += 50 * a.s * tp.e * dt;
      for (let n = 0; a.acc >= 1 && n < 8; n++, a.acc -= 1) {
        const p = alloc(K_SPARK); if (!p) break;
        const ang = rnd() * TAU, sp = 60 + rnd() * 100;
        const top = (n & 1) === 0;
        p.x = top ? a.fx : a.fy; // fx = x da cabeça superior, fy = x da inferior
        p.y = top ? a.r.y : a.r.y + a.r.h;
        p.vx = Math.cos(ang) * sp; p.vy = Math.sin(ang) * sp; p.max = 0.25 + rnd() * 0.25;
        p.size = 6 + rnd() * 5; p.a = 0.9; p.ts = tp.ts;
      }
      break;
    }
  }
}

/* ---------- Elementos contínuos (não partículas): brilhos de base, raios, fios ---------- */
function bolt(a: Act, y0: number, headU: number, dirR: boolean, time: number, salt: number): number {
  const g = ctx!, r = a.r;
  const len = r.w * 0.45;
  const head = r.x + r.w * headU;
  const tail = clamp(dirR ? head - len : head + len, r.x, r.x + r.w);
  const n = clamp(Math.ceil(Math.abs(head - tail) / 14) + 1, 2, 64);
  const bucket = Math.floor(time * 26) * 131 + salt; // o raio "treme" ~26x/s
  const grad = g.createLinearGradient(tail, 0, head, 0);
  grad.addColorStop(0, 'rgba(70,255,160,0)'); grad.addColorStop(0.7, 'rgba(70,255,160,0.7)'); grad.addColorStop(1, 'rgba(216,255,233,1)');
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const kk = i / (n - 1);
    const x = tail + (head - tail) * kk;
    const y = y0 + (hash(i + bucket) - 0.5) * 2 * (4 + 5 * kk) * (i === 0 ? 0 : 1);
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.strokeStyle = grad;
  g.globalAlpha = a.s * 0.28; g.lineWidth = 7; g.stroke();   // halo largo
  g.globalAlpha = a.s * 0.6; g.lineWidth = 3; g.stroke();    // corpo verde
  g.globalAlpha = a.s; g.lineWidth = 1.2; g.stroke();        // núcleo claro
  // micro-descarga: ramal curto para dentro do card, aparece em ~metade dos "frames" de tremor
  if (hash(bucket * 0.37 + salt) < 0.5) {
    const dir = y0 <= r.y + 1 ? 1 : -1;
    g.beginPath(); g.moveTo(head, y0);
    let bx = head, by = y0;
    for (let i = 0; i < 3; i++) { bx += (hash(bucket + i * 7) - 0.5) * 22; by += dir * (7 + hash(bucket + i * 3) * 8); g.lineTo(bx, by); }
    g.globalAlpha = a.s * 0.7; g.lineWidth = 1; g.strokeStyle = '#46ffa0'; g.stroke();
  }
  glow(1, head, y0, 46, a.s * 0.8);
  return head;
}

function ambient(a: Act, time: number): void {
  const g = ctx!, r = a.r, tp = TONE[a.tone];
  switch (a.v) {
    case 'torch': {
      // Base mais densa: manchas de brilho ao longo da borda inferior.
      const cols = clamp(Math.round(r.w / 40), 3, 14);
      const pulse = a.tone === 'flaw' ? 0.78 + 0.22 * Math.sin(time * 1.5) : 1;
      for (let i = 0; i < cols; i++) {
        glow(3 + (a.tone === 'flaw' ? 2 : 0), r.x + (i + 0.5) * (r.w / cols), r.y + r.h, 80 * tp.h, 0.26 * a.s * pulse * tp.al);
      }
      break;
    }
    case 'halo': {
      // Cabeças dos cometas
      const per = 2 * (r.w + r.h);
      for (let i = 0; i < 2; i++) { perim(r, a.head + i * per / 2); glow(0, pX, pY, 38, 0.8 * a.s); glow(2, pX, pY, 90, 0.25 * a.s); }
      break;
    }
    case 'vortex': {
      const pu = 1 + 0.12 * Math.sin(time * 6);
      glow(3, a.tx, a.ty - 10, 150 * pu * tp.h, 0.3 * a.s);
      glow(0, a.tx, a.ty - 10, 46 * pu, 0.55 * a.s * tp.al);
      break;
    }
    case 'surge': {
      const ph = (time * 0.55 + a.seed) % 2;
      const u = ph < 1 ? ph : 2 - ph, right = ph < 1;
      const ph2 = (time * 0.55 + a.seed + 0.5) % 2;
      const u2 = ph2 < 1 ? ph2 : 2 - ph2, right2 = ph2 < 1;
      a.fx = bolt(a, r.y, u, right, time, 1);
      a.fy = bolt(a, r.y + r.h, u2, right2, time, 9);
      break;
    }
    case 'wisp': {
      // Cinco fios finos que se curvam a partir do cursor; a inércia do ponteiro os inclina.
      const lean = clamp(-a.vx * 0.12, -60, 60);
      for (let f = 0; f < 5; f++) {
        const len = (110 + 70 * hash(f + a.seed)) * tp.h * a.s;
        if (len < 4) continue;
        const ph = f * 1.37 + a.seed;
        const grad = g.createLinearGradient(0, a.ty, 0, a.ty - len);
        grad.addColorStop(0, 'rgba(216,255,233,0.8)'); grad.addColorStop(0.4, 'rgba(70,255,160,0.45)'); grad.addColorStop(1, 'rgba(31,122,84,0)');
        g.beginPath();
        for (let i = 0; i <= 18; i++) {
          const k = i / 18;
          const x = a.tx + Math.sin(k * 4.2 + time * 1.8 * (0.7 + f * 0.15) + ph) * (14 + f * 5) * k + (f - 2) * 6 * k + lean * k * k;
          const y = a.ty - k * len;
          if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.strokeStyle = grad;
        g.globalAlpha = 0.16 * a.s; g.lineWidth = 5; g.stroke();
        g.globalAlpha = 0.85 * a.s * tp.al; g.lineWidth = 1.1; g.stroke();
      }
      glow(2, a.tx, a.ty, 50, 0.3 * a.s);
      break;
    }
    default: break; // ember: só partículas
  }
}

/* ---------- Partículas: atualiza e desenha no mesmo passe ---------- */
function stepParticles(dt: number): void {
  const g = ctx!;
  for (let i = 0; i < POOL; i++) {
    const p = pool[i];
    if (!p.on) continue;
    p.age += dt;
    const u = p.age / p.max;
    if (u >= 1) { p.on = false; p.own = null; live--; continue; }
    let tt = u, al = p.a, sz = p.size;
    switch (p.k) {
      case K_TONGUE:
        p.y += p.vy * dt; p.vy *= Math.pow(0.55, dt);
        p.x = p.p1 + Math.sin(p.age * p.p2 + p.p3) * p.p4 * (0.25 + u); // tremula mais perto da ponta
        tt = u * 0.85; al *= Math.min(u * 7, 1) * Math.pow(1 - u, 1.3); sz *= Math.pow(1 - u, 0.7);
        break;
      case K_EMBER:
        p.vx += p.p1 * dt;
        p.x += (p.vx + Math.sin(p.age * p.p2 + p.p3) * p.p4) * dt; p.y += p.vy * dt;
        tt = 0.05 + u * 0.55; al *= (1 - u) * (0.65 + 0.35 * Math.sin(p.age * 28 + p.p3)); sz *= 1 - u * 0.4;
        break;
      case K_ORBIT: {
        if (!p.own) { p.on = false; live--; continue; }
        p.p1 += p.vx * dt;
        perim(p.own.r, p.p1);
        const off = p.vy * p.age;
        p.x = pX + nX * off; p.y = pY + nY * off - p.age * p.p2;
        tt = u * 0.9; al *= Math.pow(1 - u, 1.4); sz *= 1 - u * 0.6;
        break;
      }
      case K_VORTEX: {
        if (!p.own) { p.on = false; live--; continue; }
        p.p1 += p.p3 * dt;
        const rr = p.p2 * (1 - 0.75 * u), s = Math.sin(p.p1);
        p.x = p.own.tx + Math.cos(p.p1) * rr;
        p.y = p.own.ty - p.vy * p.age + s * rr * 0.4; // elipse achatada: leitura de profundidade
        tt = u * 0.9; al *= Math.min(u * 6, 1) * (1 - u); sz *= (1 - u * 0.5) * (1 + s * 0.25);
        break;
      }
      case K_SMOKE:
        p.x += p.vx * dt; p.y += p.vy * dt;
        tt = 0.85; al *= Math.sin(u * Math.PI); sz *= 1 + u * 1.6;
        break;
      case K_SPARK:
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.pow(0.02, dt); p.vy *= Math.pow(0.02, dt);
        tt = u * 0.5; al *= 1 - u; sz *= 1 - u * 0.5;
        break;
    }
    if (sz < 0.6 || al < 0.01) continue;
    const idx = clamp(Math.round((tt + p.ts) * (N_SPR - 1)), 0, N_SPR - 1);
    g.globalAlpha = al > 1 ? 1 : al;
    const h = sz * p.str;
    g.drawImage(sprites[idx], p.x - sz / 2, p.y - h / 2, sz, h);
  }
}

/* ---------- Loop ---------- */
function updateAct(a: Act, dt: number): boolean {
  if (a.off) { a.s -= dt * 2.2; if (a.s <= 0) return false; } else a.s = Math.min(1, a.s + dt * 4);
  const b = a.el.getBoundingClientRect();
  a.r.x = b.left; a.r.y = b.top; a.r.w = b.width; a.r.h = b.height;
  // Alvo: ponteiro preso ao retângulo; sem ponteiro (foco por teclado), o centro.
  const follow = a.ptr || a.touch;
  const gx = follow ? clamp(px, b.left, b.right) : b.left + b.width / 2;
  const gy = follow ? clamp(py, b.top, b.bottom) : b.top + b.height / 2;
  const kk = Math.min(1, dt * 12), ox = a.tx;
  a.tx += (gx - a.tx) * kk; a.ty += (gy - a.ty) * kk;
  a.vx += ((a.tx - ox) / Math.max(dt, 0.001) - a.vx) * 0.2;
  if (!a.off) {
    const fx = a.tx - b.left, fy = a.ty - b.top;
    a.el.style.setProperty('--fx', fx.toFixed(1) + 'px');
    a.el.style.setProperty('--fy', fy.toFixed(1) + 'px');
  }
  return true;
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
  for (const [el, a] of actives) {
    if (!updateAct(a, dt)) { actives.delete(el); continue; }
    if (a.r.y + a.r.h < -50 || a.r.y > ch + 50 || a.r.w < 1) continue; // fora da tela: não emite nem desenha
    ambient(a, time);
    if (!a.off) emit(a, dt, time);
  }
  stepParticles(dt);
  g.globalAlpha = 1;
  if (actives.size > 0 || live > 0) raf = requestAnimationFrame(tick);
  else canvas.style.display = 'none';
}

function start(): void {
  if (raf || document.hidden || rm.matches || !ensureCanvas() || !canvas) return;
  canvas.style.display = 'block';
  fit();
  last = performance.now();
  raf = requestAnimationFrame(tick);
}

/* ---------- Ativação ---------- */
function activate(el: HTMLElement): Act {
  let a = actives.get(el);
  if (!a) {
    const b = el.getBoundingClientRect();
    const v = (el.dataset.flame as Variant) || 'torch';
    const t = el.dataset.tone as Tone;
    a = {
      el, v, tone: t === 'praise' || t === 'flaw' ? t : 'neutral', ptr: false, foc: false, touch: false, touchTimer: 0, off: false,
      s: 0, r: { x: b.left, y: b.top, w: b.width, h: b.height }, tx: clamp(px, b.left, b.right), ty: clamp(py, b.top, b.bottom),
      vx: 0, seed: rnd() * 10, acc: 0, acc2: 0, head: rnd() * 1000, fx: 0, fy: 0,
    };
    actives.set(el, a);
    // Posição inicial do brilho CSS (também vale em reduced-motion, onde ele não segue o cursor).
    el.style.setProperty('--fx', (a.tx - b.left).toFixed(1) + 'px');
    el.style.setProperty('--fy', (a.ty - b.top).toFixed(1) + 'px');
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
    // Touch não tem hover: acende por ~1.2s.
    a.touch = true;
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
  // Aba oculta: para o loop e descarta tudo (estados de ponteiro ficam velhos).
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
  // Mudança de reduced-motion em tempo real: desliga o canvas.
  rm.addEventListener('change', () => { if (rm.matches) reset(); });
}
