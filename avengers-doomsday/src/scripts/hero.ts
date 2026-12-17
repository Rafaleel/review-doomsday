// Hero: entrada coreografada + pin/scrub de abertura. Estados escondidos só via JS.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

let mm: gsap.MatchMedia | null = null;

const pad = (n: number) => String(n).padStart(2, '0');
const tcOf = (ms: number) => {
  const f = Math.floor((ms / 1000) * 24);
  const s = Math.floor(f / 24);
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(f % 24)}`;
};

export function initHero(): void {
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  if (!hero) return;
  gsap.registerPlugin(ScrollTrigger, SplitText);
  mm?.revert();
  mm = gsap.matchMedia();

  const $ = <T extends HTMLElement>(s: string) => hero.querySelector<T>(s);
  const stage = $('[data-hero-stage]');
  const clip = $('[data-hero-clip]');
  const img = $('[data-hero-img]');
  const zoom = $('[data-hero-zoom]');
  const vignette = $('[data-hero-vignette]');
  const meta = $('[data-hero-meta]');
  const tcEl = $('[data-hero-tc]');
  const lineUp = $('[data-hero-line="up"]');
  const lineDown = $('[data-hero-line="down"]');
  const scan = $('[data-hero-scan]');
  const bars = gsap.utils.toArray<HTMLElement>('[data-hero-bar]', hero);
  const items = gsap.utils.toArray<HTMLElement>('[data-hero-item]', hero);
  const depthLayers = gsap.utils.toArray<HTMLElement>('[data-depth]', hero);

  mm.add({ motion: '(prefers-reduced-motion: no-preference)', desktop: '(min-width: 768px)' }, (ctx) => {
    const { motion, desktop } = ctx.conditions as { motion: boolean; desktop: boolean };
    if (!motion) return; // reduced-motion: conteúdo final estático, sem relógio

    /* --- estado inicial (só JS) --- */
    const [preSplit, mainSplit] = gsap.utils
      .toArray<HTMLElement>('[data-split-chars]', hero)
      .map((el) => SplitText.create(el, { type: 'chars' }));
    const preChars = (preSplit?.chars ?? []) as HTMLElement[];
    const mainChars = (mainSplit?.chars ?? []) as HTMLElement[];
    gsap.set(preChars, { yPercent: 130, opacity: 0 });
    gsap.set(mainChars, { yPercent: 60, rotateX: -80, transformPerspective: 900, transformOrigin: '50% 100%', opacity: 0, filter: 'blur(14px)' });
    if (clip) gsap.set(clip, { clipPath: 'inset(50% 0% 50% 0%)' });
    if (img) gsap.set(img, { scale: 1.25 });
    gsap.set(bars, { scaleY: 1 });
    gsap.set(items, { opacity: 0, y: 14 });

    /* --- entrada --- */
    const intro = gsap.timeline({ paused: true });
    intro
      .to(bars, { scaleY: 0.18, duration: 1.6, ease: 'expo.inOut' }, 0)
      .to(clip ?? [], { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.6, ease: 'expo.out' }, 0.5)
      .to(img ?? [], { scale: 1, duration: 2.2, ease: 'expo.out' }, 0.5)
      .to(preChars, { yPercent: 0, opacity: 1, duration: 1, stagger: { each: 0.05, from: 'edges' }, ease: 'expo.out' }, 1.0)
      .to(mainChars, { yPercent: 0, rotateX: 0, opacity: 1, filter: 'blur(0px)', duration: 1.5, stagger: { each: 0.07, from: 'center' }, ease: 'expo.out' }, 1.1)
      .fromTo(scan ?? [], { xPercent: -120, opacity: 1 }, { xPercent: 420, duration: 2, ease: 'power2.inOut' }, 1.2)
      .to(mainChars, { keyframes: { opacity: [1, 0.5, 1, 0.8, 1], easeEach: 'none' }, duration: 0.6, stagger: { each: 0.04, from: 'random' } }, 2.8)
      .to(items, { opacity: 1, y: 0, duration: 1, stagger: 0.08, ease: 'power4.out' }, 1.7);

    // Espera as fontes (o layout do título depende delas), com teto para não travar a entrada.
    let dead = false;
    Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]).then(() => {
      if (dead) return;
      ScrollTrigger.refresh();
      intro.play();
    });

    /* --- scroll: pin + scrub (só desktop) --- */
    if (desktop && stage) {
      // Sem pinSpacing: os atos (margin-top 80svh no CSS) sobem por cima do hero. Fase 1 (0.8 vh) = scrub;
      // fase 2 (1.0 vh) = corte, com a borda inferior do clip acompanhando o topo dos atos.
      const scrub = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: hero, start: 'top top', end: () => `+=${innerHeight * 1.8}`, pin: true, pinSpacing: false,
          scrub: true, anticipatePin: 1, invalidateOnRefresh: true,
        },
      });
      const D = 0.8;
      if (zoom) scrub.to(zoom, { scale: 1.35, duration: D }, 0);
      if (lineUp) scrub.to(lineUp, { yPercent: -70, duration: D }, 0);
      if (lineDown) scrub.to(lineDown, { yPercent: 70, duration: D }, 0);
      if (vignette) scrub.to(vignette, { scale: 0.75, duration: D }, 0);
      if (meta) scrub.to(meta, { opacity: 0, ease: 'power1.in', duration: 0.35 }, 0);
      // Camadas de parallax: data-depth maior sobe menos.
      scrub.to(depthLayers, { y: (_i, el: HTMLElement) => -(1 - parseFloat(el.dataset.depth ?? '0')) * innerHeight * 0.25, duration: D }, 0);
      scrub.to(stage, { clipPath: 'inset(0% 0% 100% 0%)', duration: 1 }, D);
    }

    /* --- timecode correndo (só enquanto o hero está visível) --- */
    let tick: (() => void) | null = null;
    if (tcEl) {
      const t0 = performance.now();
      let last = '';
      tick = () => {
        const t = tcOf(performance.now() - t0);
        if (t !== last) { last = t; tcEl.textContent = t; }
      };
      ScrollTrigger.create({
        trigger: hero, start: 'top bottom', end: 'bottom top',
        onToggle: (self) => { if (self.isActive) gsap.ticker.add(tick!); else gsap.ticker.remove(tick!); },
      });
    }

    return () => {
      dead = true;
      if (tick) gsap.ticker.remove(tick);
    };
  });

  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}
