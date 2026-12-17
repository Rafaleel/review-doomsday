// Atmosfera: fundo de névoa em shader (OGL), reagindo a --glow/--bg, scroll e mouse. Fallback: CSS.
import { gsap } from 'gsap';
import { Renderer, Program, Mesh, Triangle, Vec2, Color } from 'ogl';
import { vertex, fragment } from './shaders/fog';
import { initGrain } from './atmosphere-grain';

let teardown: (() => void) | null = null;

// Lê uma variável CSS (hex ou rgb()) como [r,g,b] 0..1; devolve null se não entender.
function readColor(name: string): [number, number, number] | null {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  let m = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (m) {
    let h = m[1];
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
  }
  m = v.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  if (m) return [+m[1] / 255, +m[2] / 255, +m[3] / 255];
  return null;
}

function start(): (() => void) | null {
  const host = document.querySelector<HTMLElement>('[data-atmosphere]');
  if (!host) return null;
  const html = document.documentElement;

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

  const resize = () => {
    renderer.setSize(window.innerWidth, window.innerHeight); // buffer = 0.4x (dpr)
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    (program.uniforms.uRes.value as Vec2).set(window.innerWidth, window.innerHeight);
    if (reduce.matches || !running) draw();
  };

  const sample = (snap: boolean) => {
    const g = readColor('--glow');
    const b = readColor('--bg');
    if (g) glowT.set(g[0], g[1], g[2]);
    if (b) bgT.set(b[0], b[1], b[2]);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    scrollT = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    if (snap) {
      glow.copy(glowT); bg.copy(bgT); scroll = scrollT; mouse.copy(mouseT);
    }
  };

  let time = 0;
  const draw = () => {
    program.uniforms.uTime.value = time;
    program.uniforms.uScroll.value = scroll;
    renderer.render({ scene: mesh });
  };

  const tick = (_t: number, dtMs: number) => {
    time += Math.min(dtMs, 100) / 1000;
    sample(false);
    const k = 0.04;
    glow.set(lerp(glow.r, glowT.r, k), lerp(glow.g, glowT.g, k), lerp(glow.b, glowT.b, k));
    bg.set(lerp(bg.r, bgT.r, k), lerp(bg.g, bgT.g, k), lerp(bg.b, bgT.b, k));
    scroll = lerp(scroll, scrollT, 0.06);
    mouse.set(lerp(mouse.x, mouseT.x, 0.05), lerp(mouse.y, mouseT.y, 0.05));
    draw();
  };

  let running = false;
  const play = () => {
    if (running || reduce.matches || document.hidden) return;
    running = true;
    gsap.ticker.add(tick);
  };
  const stop = () => {
    if (!running) return;
    running = false;
    gsap.ticker.remove(tick);
  };
  const sync = () => {
    if (reduce.matches || document.hidden) {
      stop();
      sample(true);
      if (!document.hidden) draw(); // um frame estático
    } else play();
  };

  const onMove = (e: PointerEvent) => {
    mouseT.set(e.clientX / window.innerWidth - 0.5, 0.5 - e.clientY / window.innerHeight);
  };
  let rt = 0;
  const onResize = () => { window.clearTimeout(rt); rt = window.setTimeout(resize, 150); };
  const onLost = (e: Event) => { e.preventDefault(); stop(); };
  const onRestored = () => { cleanup(); teardown = start(); };

  window.addEventListener('resize', onResize);
  window.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener('change', sync);
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  function cleanup() {
    stop();
    window.clearTimeout(rt);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointermove', onMove);
    document.removeEventListener('visibilitychange', sync);
    reduce.removeEventListener('change', sync);
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', onRestored);
    canvas.remove();
    html.classList.remove('has-webgl');
  }

  resize();
  sample(true);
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
