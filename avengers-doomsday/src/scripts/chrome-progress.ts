// Barra de progresso estilo timeline: playhead, marcadores de ato e timecode.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const FPS = 24;
const TOTAL_FRAMES = (2 * 3600 + 25 * 60) * FPS; // runtime fictício 02:25:00:00
const pad = (n: number) => String(n).padStart(2, '0');

function timecode(p: number): string {
  let f = Math.round(p * TOTAL_FRAMES);
  const ff = f % FPS; f = (f - ff) / FPS;
  const ss = f % 60; f = (f - ss) / 60;
  return `${pad(Math.floor(f / 60))}:${pad(f % 60)}:${pad(ss)}:${pad(ff)}`;
}

let done = false;

export function initChromeProgress(): void {
  const root = document.querySelector<HTMLElement>('[data-progress]');
  const bar = root?.querySelector<HTMLElement>('[data-p-bar]');
  const fill = root?.querySelector<HTMLElement>('[data-p-fill]');
  const head = root?.querySelector<HTMLElement>('[data-p-head]');
  const tc = root?.querySelector<HTMLElement>('[data-p-tc]');
  if (done || !root || !bar || !fill || !head) return;
  done = true;

  const setX = gsap.quickSetter(head, 'x', 'px') as (v: number) => void;
  const setScale = gsap.quickSetter(fill, 'scaleX') as (v: number) => void;
  const marks = [...root.querySelectorAll<HTMLElement>('[data-p-mark]')].map((el) => ({
    el,
    link: el.firstElementChild,
    pos: 0,
    visible: false,
  }));

  let width = bar.clientWidth;
  let progress = 0;
  let lastPct = -1;
  let lastTc = '';
  let active = -1;

  // Apenas valores cacheados (zero leitura de DOM).
  const paint = () => {
    setX(progress * width);
    setScale(progress);
    const pct = Math.round(progress * 100);
    if (pct !== lastPct) { lastPct = pct; bar.setAttribute('aria-valuenow', String(pct)); }
    const t = timecode(progress);
    if (tc && t !== lastTc) { lastTc = t; tc.textContent = t; }
    let a = -1;
    for (let i = 0; i < marks.length; i++) {
      const m = marks[i];
      if (m.visible && m.pos <= progress + 0.0005) a = i;
    }
    if (a !== active) {
      marks[active]?.el.removeAttribute('data-active');
      marks[active]?.link?.removeAttribute('aria-current');
      marks[a]?.el.setAttribute('data-active', '');
      marks[a]?.link?.setAttribute('aria-current', 'true');
      active = a;
    }
  };

  // Posição real de cada seção, medida em lote no refresh (pins já aplicados).
  const layout = () => {
    width = bar.clientWidth;
    const max = ScrollTrigger.maxScroll(window) || 1;
    const sy = window.scrollY;
    const measurements = marks.map((m) => {
      const id = m.el.dataset.pMark ?? '';
      const sec = document.querySelector<HTMLElement>(`[data-section="${id}"]`);
      const pos = sec ? gsap.utils.clamp(0, 1, (sec.getBoundingClientRect().top + sy) / max) : 0;
      return { visible: !!sec, pos };
    });
    marks.forEach((m, i) => {
      const { visible, pos } = measurements[i];
      m.visible = visible;
      m.el.hidden = !visible;
      if (!visible) return;
      m.pos = pos;
      m.el.style.setProperty('--x', pos.toFixed(4));
    });
    paint();
  };

  ScrollTrigger.create({
    start: 0,
    end: 'max',
    refreshPriority: -1,
    onUpdate: (self) => { progress = self.progress; paint(); },
  });
  ScrollTrigger.addEventListener('refresh', layout);
  // Spoilers mudam a altura; o refresh do colega chega no frame seguinte, este é só reforço.
  document.addEventListener('spoilers:change', () => requestAnimationFrame(() => requestAnimationFrame(layout)));
  layout();
}
