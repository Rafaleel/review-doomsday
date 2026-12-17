// Atmosfera: fundo de névoa em shader (OGL), reagindo a --glow/--bg, scroll e mouse. Fallback: CSS.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Renderer, Program, Mesh, Triangle, Vec2, Color } from 'ogl';
import { vertex, fragment } from './shaders/fog';
import { initGrain } from './atmosphere-grain';

gsap.registerPlugin(ScrollTrigger);

let teardown: (() => void) | null = null;

// Converte string hex (#rgb/#rrggbb) ou rgb()/rgba() em [r,g,b] 0..1; devolve null se inválido.
function parseColor(v: string): [number, number, number] | null {
  const s = v.trim();
  let m = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (m) {
    let h = m[1];
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
  }
  m = s.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  if (m) return [+m[1] / 255, +m[2] / 255, +m[3] / 255];
  return null;
}

// Lê uma variável CSS do :root como [r,g,b] 0..1; usar apenas na inicialização (nunca no loop).
function readColor(name: string): [number, number, number] | null {
  return parseColor(getComputedStyle(document.documentElement).getPropertyValue(name));
}

function start(): (() => void) | null {
  const host = document.querySelector<HTMLElement>('[data-atmosphere]');
  if (!host) return null;
  const html = document.documentElement;
  const grainEl = document.querySelector<HTMLElement>('[data-grain]');

  let renderer: Renderer;
  let program: Program;
  try {
    renderer = new Renderer({ dpr: 0.4, alpha: false, antialias: false, powerPreference: 'low-power' });
  } catch (e) {
    console.warn('[atmosphere] WebGL indisponível, usando fallback CSS', e);
    return null;
  }
  const gl = renderer.gl;
  const canvas = gl.canvas as HTMLCanvasElement;
  if (!gl) return null;

  const glow = new Color(0.12, 0.48, 0.33);
  const bg = new Color(0.024, 0.035, 0.04);
  const glowT = new Color(glow.r, glow.g, glow.b);
  const bgT = new Color(bg.r, bg.g, bg.b);
  const mouse = new Vec2(0, 0);
  const mouseT = new Vec2(0, 0);
  let scroll = 0;
  let scrollT = 0;
  let maxScroll = 0;

  try {
    program = new Program(gl, {
      vertex,
      fragment,
      uniforms: {
        uTime: { value: 0 },
        uRes: { value: new Vec2(1, 1) },
        uGlow: { value: glow },
        uBg: { value: bg },
        uScroll: { value: 0 },
        uMouse: { value: mouse },
      },
    });
  } catch (e) {
    console.warn('[atmosphere] shader não compilou, usando fallback CSS', e);
    return null;
  }
  if (!gl.getProgramParameter(program.program, gl.LINK_STATUS)) {
    console.warn('[atmosphere] programa não linkou:', gl.getProgramInfoLog(program.program));
    return null;
  }

  const mesh = new Mesh(gl, { geometry: new Triangle(gl), program });
  canvas.setAttribute('data-fog', '');
  host.prepend(canvas);
  html.classList.add('has-webgl');

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

  const updateMaxScroll = () => {
    maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    scrollT = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
  };

  const snapTargets = () => {
    glow.copy(glowT);
    bg.copy(bgT);
    scroll = scrollT;
    mouse.copy(mouseT);
  };

  const sampleInitial = () => {
    const g = readColor('--glow');
    const b = readColor('--bg');
    if (g) glowT.set(g[0], g[1], g[2]);
    if (b) bgT.set(b[0], b[1], b[2]);
    updateMaxScroll();
    snapTargets();
  };

  let time = 0;
  let acc = 0;
  const draw = () => {
    program.uniforms.uTime.value = time;
    program.uniforms.uScroll.value = scroll;
    renderer.render({ scene: mesh });
  };

  const resize = () => {
    renderer.setSize(window.innerWidth, window.innerHeight); // buffer = 0.4x (dpr)
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    (program.uniforms.uRes.value as Vec2).set(window.innerWidth, window.innerHeight);
    if (reduce.matches || !running) draw();
  };

  // Frame pacing ~31fps (32ms) e interpolação exponencial independente da taxa de atualização.
  const tick = (_t: number, dtMs: number) => {
    acc += Math.min(dtMs, 100);
    if (acc < 32) return;
    const dt = acc / 1000;
    acc = 0;
    time += dt;

    const kc = 1 - Math.exp(-2.6 * dt);
    const ks = 1 - Math.exp(-4.0 * dt);
    glow.set(lerp(glow.r, glowT.r, kc), lerp(glow.g, glowT.g, kc), lerp(glow.b, glowT.b, kc));
    bg.set(lerp(bg.r, bgT.r, kc), lerp(bg.g, bgT.g, kc), lerp(bg.b, bgT.b, kc));
    scroll = lerp(scroll, scrollT, ks);
    mouse.set(lerp(mouse.x, mouseT.x, ks), lerp(mouse.y, mouseT.y, ks));
    draw();
  };

  let running = false;
  const play = () => {
    if (running || reduce.matches || document.hidden) return;
    acc = 0;
    running = true;
    gsap.ticker.add(tick);
  };
  const stop = () => {
    if (!running) return;
    running = false;
    acc = 0;
    gsap.ticker.remove(tick);
  };
  const sync = () => {
    if (reduce.matches || document.hidden) {
      grainEl?.setAttribute('data-paused', '');
      stop();
      snapTargets();
      if (!document.hidden) draw(); // um frame estático
    } else {
      grainEl?.removeAttribute('data-paused');
      play();
    }
  };

  const onTarget = (e: Event) => {
    const detail = (e as CustomEvent<{ bg?: string; glow?: string }>).detail;
    if (!detail) return;
    const b = detail.bg ? parseColor(detail.bg) : null;
    const g = detail.glow ? parseColor(detail.glow) : null;
    if (b) bgT.set(b[0], b[1], b[2]);
    if (g) glowT.set(g[0], g[1], g[2]);
  };

  const onScroll = () => {
    scrollT = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
  };

  const onMove = (e: PointerEvent) => {
    mouseT.set(e.clientX / window.innerWidth - 0.5, 0.5 - e.clientY / window.innerHeight);
  };

  let rt = 0;
  const onResize = () => {
    window.clearTimeout(rt);
    rt = window.setTimeout(() => {
      resize();
      updateMaxScroll();
    }, 150);
  };

  let spoilersRaf1 = 0;
  let spoilersRaf2 = 0;
  const onSpoilersChange = () => {
    window.cancelAnimationFrame(spoilersRaf1);
    window.cancelAnimationFrame(spoilersRaf2);
    spoilersRaf1 = window.requestAnimationFrame(() => {
      spoilersRaf2 = window.requestAnimationFrame(updateMaxScroll);
    });
  };

  const onLost = (e: Event) => { e.preventDefault(); stop(); };
  const onRestored = () => { cleanup(); teardown = start(); };

  window.addEventListener('resize', onResize);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('atmosphere:target', onTarget);
  document.addEventListener('spoilers:change', onSpoilersChange);
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener('change', sync);
  ScrollTrigger.addEventListener('refresh', updateMaxScroll);
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  function cleanup() {
    stop();
    window.clearTimeout(rt);
    window.cancelAnimationFrame(spoilersRaf1);
    window.cancelAnimationFrame(spoilersRaf2);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('pointermove', onMove);
    document.removeEventListener('atmosphere:target', onTarget);
    document.removeEventListener('spoilers:change', onSpoilersChange);
    document.removeEventListener('visibilitychange', sync);
    reduce.removeEventListener('change', sync);
    ScrollTrigger.removeEventListener('refresh', updateMaxScroll);
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', onRestored);
    grainEl?.removeAttribute('data-paused');
    canvas.remove();
    html.classList.remove('has-webgl');
  }

  sampleInitial();
  resize();
  sync();
  return cleanup;
}

export function initAtmosphere(): void {
  try {
    teardown?.();
    teardown = null;
    initGrain();
    teardown = start();
  } catch (e) {
    console.warn('[atmosphere] falha, usando fallback CSS', e);
    document.documentElement.classList.remove('has-webgl');
  }
}
