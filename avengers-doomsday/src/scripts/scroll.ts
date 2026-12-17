// Espinha dorsal de scroll: Lenis sincronizado com GSAP, morphing de atmosfera, velocity skew.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { initChromeProgress } from './chrome-progress';

let lenis: Lenis | null = null;
let started = false;
let reduced = false;
let tick: ((t: number) => void) | null = null;

export const getLenis = (): Lenis | null => lenis;

const ease = (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t));

function startLenis(): void {
  if (lenis) return;
  lenis = new Lenis({ autoRaf: false, duration: 1.15, easing: ease, smoothWheel: true, syncTouch: false });
  lenis.on('scroll', ScrollTrigger.update);
  tick = (t: number) => lenis?.raf(t * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
}

function stopLenis(): void {
  if (tick) gsap.ticker.remove(tick);
  tick = null;
  lenis?.destroy();
  lenis = null;
}

/* ---------- scroll:to / scroll:lock ---------- */
type Target = number | string | HTMLElement;

function topOf(target: Target): number | null {
  if (typeof target === 'number') return target;
  const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
  return el ? el.getBoundingClientRect().top + window.scrollY : null;
}

function scrollToTarget(target: Target, immediate = false): void {
  if (lenis) {
    lenis.scrollTo(target, { duration: 1.6, easing: ease, immediate });
    return;
  }
  const top = topOf(target);
  if (top !== null) window.scrollTo({ top, behavior: 'auto' });
}

let prevOverflow = '';
function lock(locked: boolean): void {
  const root = document.documentElement;
  if (locked) {
    prevOverflow = root.style.overflow;
    root.style.overflow = 'hidden';
    lenis?.stop();
  } else {
    root.style.overflow = prevOverflow;
    lenis?.start();
  }
}

/* ---------- Atmosphere morphing (--bg / --glow) ---------- */
const hex = (h: string): [number, number, number] => {
  const n = parseInt(h.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (c: number[]) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

let morph: gsap.core.Tween | null = null;
const current = { bg: '#06090a', glow: '#1f7a54' };

function morphTo(bg: string, glow: string): void {
  const root = document.documentElement;
  const from = { bg: hex(current.bg), glow: hex(current.glow) };
  const to = { bg: hex(bg), glow: hex(glow) };
  const p = { t: 0 };
  morph?.kill();
  morph = gsap.to(p, {
    t: 1,
    duration: reduced ? 0 : 1.4,
    ease: 'power2.out',
    onUpdate() {
      // Grava hex (não rgb) para o WebGL ler um formato estável.
      current.bg = toHex(from.bg.map((v, i) => v + (to.bg[i] - v) * p.t));
      current.glow = toHex(from.glow.map((v, i) => v + (to.glow[i] - v) * p.t));
      root.style.setProperty('--bg', current.bg);
      root.style.setProperty('--glow', current.glow);
    },
  });
}

function setupAtmosphere(): void {
  document.querySelectorAll<HTMLElement>('[data-section]').forEach((el) => {
    const { bg, glow } = el.dataset;
    if (!bg || !glow) return;
    ScrollTrigger.create({
      trigger: el,
      start: 'top 55%',
      end: 'bottom 55%',
      // Prioridade menor: mede depois do pin do hero (senão as posições ficam sem o espaçador).
      refreshPriority: -1,
      invalidateOnRefresh: true,
      onToggle: (self) => { if (self.isActive) morphTo(bg, glow); },
    });
  });
}

/* ---------- Velocity skew ---------- */
export function setupVelocitySkew(selector = '[data-skew]'): void {
  let els: HTMLElement[] = [];
  const setters = new WeakMap<HTMLElement, (v: number) => unknown>();
  const collect = () => { els = gsap.utils.toArray<HTMLElement>(selector); };
  const apply = (v: number) => {
    els.forEach((el) => {
      let set = setters.get(el);
      if (!set) { set = gsap.quickTo(el, 'skewY', { duration: 0.6, ease: 'power3.out' }); setters.set(el, set); }
      set(v);
    });
  };
  const idle = gsap.delayedCall(0.12, () => apply(0)).pause();
  collect();
  ScrollTrigger.addEventListener('refresh', collect);
  ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate: (self) => {
      if (reduced || !els.length) return;
      apply(gsap.utils.clamp(-3, 3, -self.getVelocity() / 450));
      idle.restart(true);
    },
  });
}

/* ---------- init ---------- */
export function initScroll(): void {
  if (started) return;
  started = true;
  document.documentElement.classList.add('js');
  gsap.registerPlugin(ScrollTrigger, SplitText);

  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  reduced = mq.matches;
  if (!reduced) startLenis();
  mq.addEventListener('change', (e) => {
    reduced = e.matches;
    if (reduced) stopLenis(); else startLenis();
  });

  document.addEventListener('scroll:lock', (e) => lock(!!(e as CustomEvent<{ locked: boolean }>).detail?.locked));
  document.addEventListener('scroll:to', (e) => {
    const d = (e as CustomEvent<{ target: Target; immediate?: boolean }>).detail;
    if (d && d.target !== undefined) scrollToTarget(d.target, d.immediate);
  });

  // Âncoras: #id resolve também por [data-section="id"] (os ids reais não existem).
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!a) return;
    const id = decodeURIComponent((a.getAttribute('href') ?? '').slice(1));
    const el = id
      ? document.getElementById(id) ?? document.querySelector<HTMLElement>(`[data-section="${CSS.escape(id)}"]`)
      : null;
    if (id && !el) return;
    e.preventDefault();
    scrollToTarget(el ?? 0);
  });

  let rt = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(rt);
    rt = window.setTimeout(() => ScrollTrigger.refresh(), 200);
  });

  setupAtmosphere();
  setupVelocitySkew();
  initChromeProgress();
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}
