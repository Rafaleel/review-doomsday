// Atos 01-05: pin+scrub, linhas mascaradas, clip-path, parallax e transições.
// Só roda a experiência completa em desktop sem prefers-reduced-motion; o resto fica estático e legível.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

const q = <T extends Element = HTMLElement>(sel: string, from: ParentNode) => Array.from(from.querySelectorAll<T>(sel));

export function initActs(): void {
  const root = document.querySelector<HTMLElement>('[data-acts]');
  if (!root) return;
  gsap.registerPlugin(ScrollTrigger, SplitText);

  const ctxCleanups: Array<() => void> = [];
  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference) and (min-width: 769px)', () => {
    const ctx = gsap.context(() => {
      const st = (trigger: Element, vars: ScrollTrigger.Vars = {}): ScrollTrigger.Vars => ({
        trigger, invalidateOnRefresh: true, ...vars,
      });

      // Títulos: linhas mascaradas (autoSplit refaz a divisão quando a fonte carrega ou a largura muda).
      q('[data-split-lines]', root).forEach((h) => {
        SplitText.create(h, {
          type: 'lines', mask: 'lines', autoSplit: true,
          onSplit: (self) => gsap.from(self.lines, {
            yPercent: 110, duration: 1.3, stagger: 0.09, ease: 'expo.out',
            scrollTrigger: st(h, { start: 'top 85%', toggleActions: 'play none none none' }),
          }),
        });
      });

      // Parallax multi-camadas: data-depth positivo anda mais devagar que a página.
      q('[data-depth]', root).forEach((el) => {
        const d = parseFloat(el.dataset.depth || '0');
        const sec = el.closest('section') ?? el;
        gsap.fromTo(el, { y: -d * 160 }, {
          y: d * 160, ease: 'none',
          scrollTrigger: st(sec, { start: 'top bottom', end: 'bottom top', scrub: true }),
        });
      });

      // Entradas de itens: vários estilos por ato.
      const enter = (el: Element, vars: gsap.TweenVars, start = 'top 88%') =>
        gsap.from(el, { duration: 1.1, ease: 'power4.out', ...vars, scrollTrigger: st(el, { start, toggleActions: 'play none none none' }) });

      // ACT 01: cena pinada
      const stage = root.querySelector<HTMLElement>('[data-a1-stage]');
      if (stage) {
        const numeral = stage.querySelector('[data-a1-numeral]');
        const plate = stage.querySelector('[data-a1-plate]');
        const img = plate?.querySelector('img');
        const words = q('[data-lead] > span', stage).flatMap((s) => SplitText.create(s, { type: 'words' }).words);
        const tl = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: st(stage, { start: 'top top', end: '+=150%', pin: true, pinSpacing: true, anticipatePin: 1, scrub: 0.6 }),
        });
        if (numeral) tl.fromTo(numeral, { scale: 1.18, opacity: 0.2 }, { scale: 1, opacity: 1, duration: 3 }, 0);
        if (words.length) tl.fromTo(words, { opacity: 0.15 }, { opacity: 1, stagger: 0.1, duration: 0.4 }, 0.4);
        if (plate) tl.fromTo(plate, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'power3.inOut', duration: 1.4 }, 0.3);
        if (img) tl.fromTo(img, { scale: 1.35 }, { scale: 1.05, duration: 3 }, 0);

        q('.a1-row', root).forEach((row) => {
          const rule = row.querySelector('.a1-rule');
          if (rule) gsap.fromTo(rule, { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: st(row, { start: 'top 92%', end: 'top 55%', scrub: true }) });
          const item = row.querySelector('.act-item');
          if (item) enter(item, { y: 40, opacity: 0 });
        });
      }

      // ACT 02: revelação diagonal + itens
      const a2plate = root.querySelector('[data-a2-plate]');
      if (a2plate) gsap.fromTo(a2plate,
        { clipPath: 'polygon(0% 0%, 0% 0%, -25% 100%, -25% 100%)' },
        { clipPath: 'polygon(0% 0%, 125% 0%, 100% 100%, 0% 100%)', duration: 1.6, ease: 'expo.out',
          scrollTrigger: st(a2plate, { start: 'top 80%', toggleActions: 'play none none none' }) });
      q('.a2-item', root).forEach((el) => enter(el, { x: 40, opacity: 0 }));

      // ACT 03: placa do Thor + cards escalonados com y + clip-path
      const a3plate = root.querySelector('[data-a3-plate]');
      if (a3plate) gsap.fromTo(a3plate,
        { clipPath: 'polygon(0% 0%, 0% 0%, -25% 100%, -25% 100%)' },
        { clipPath: 'polygon(0% 0%, 125% 0%, 100% 100%, 0% 100%)', duration: 1.5, ease: 'expo.out',
          scrollTrigger: st(a3plate, { start: 'top 82%', toggleActions: 'play none none none' }) });
      q('.a3-cell', root).forEach((cell, i) => {
        const item = cell.querySelector('.act-item');
        if (item) enter(item, { y: 90 + (i % 3) * 30, clipPath: 'inset(14% 0% 0% 0%)', opacity: 0, duration: 1.3, ease: 'expo.out' }, 'top 90%');
      });

      // ACT 04: letterbox pinado + edit list
      const scene = root.querySelector<HTMLElement>('[data-a4-scene]');
      const frame = scene?.querySelector('[data-a4-frame]');
      if (scene && frame) {
        const tl = gsap.timeline({
          scrollTrigger: st(scene, { start: 'top top', end: '+=90%', pin: true, pinSpacing: true, anticipatePin: 1, scrub: 0.6 }),
        });
        tl.fromTo(frame, { clipPath: 'inset(50% 0% 50% 0%)' }, {
          clipPath: () => {
            const pct = Math.max(0, (1 - Math.min(1, scene.clientWidth / 2.39 / scene.clientHeight)) / 2 * 100);
            return `inset(${pct}% 0% ${pct}% 0%)`;
          },
          ease: 'power3.inOut', duration: 1,
        }, 0);
        const img = frame.querySelector('img');
        if (img) tl.fromTo(img, { scale: 1.3 }, { scale: 1, ease: 'none', duration: 1.2 }, 0);
      }
      q('.a4-row', root).forEach((row) => {
        const clip = row.querySelector('.a4-track i');
        if (clip) gsap.from(clip, { scaleX: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: st(row, { start: 'top 88%', toggleActions: 'play none none none' }) });
        const item = row.querySelector('.act-item');
        if (item) enter(item, { x: 60, opacity: 0 });
      });

      // ACT 05: eixo central desenhado + cards alternados + contadores
      const axis = root.querySelector('.a5-axis');
      const grid = root.querySelector<HTMLElement>('.a5-grid');
      if (axis && grid) gsap.fromTo(axis, { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: st(grid, { start: 'top 70%', end: 'bottom 60%', scrub: true }) });
      q('.a5-col', root).forEach((col) => {
        const counter = col.querySelector<HTMLElement>('[data-count]');
        const full = counter?.textContent ?? '';
        const items = q('.a5-item', col);
        const set = (n: number) => { if (counter) counter.textContent = String(n).padStart(2, '0'); };
        set(0);
        items.forEach((el, i) => {
          const dir = el.dataset.side === 'l' ? -1 : 1;
          gsap.from(el, {
            x: 70 * dir, opacity: 0, duration: 1.2, ease: 'expo.out', delay: (i % 2) * 0.08,
            scrollTrigger: st(el, { start: 'top 90%', toggleActions: 'play none none none', onEnter: () => set(Math.max(+(counter?.textContent ?? 0), i + 1)) }),
          });
        });
        // Ao reverter o contexto o texto volta ao total.
        ctxCleanups.push(() => { if (counter) counter.textContent = full; });
      });

      // Transições entre atos
      q('[data-cut]', root).forEach((cut) => {
        const panel = cut.querySelector('.act-cut__panel');
        const flash = cut.querySelector('.act-cut__flash');
        if (cut.dataset.cut === 'wipe' && panel) {
          gsap.timeline({ scrollTrigger: st(cut, { start: 'top 90%', end: 'bottom 10%', scrub: true }) })
            .fromTo(panel, { opacity: 1, clipPath: 'polygon(0% 0%, 0% 0%, -20% 100%, -20% 100%)' }, { clipPath: 'polygon(0% 0%, 120% 0%, 100% 100%, 0% 100%)', ease: 'power3.inOut', duration: 1 })
            .to(panel, { clipPath: 'polygon(120% 0%, 120% 0%, 100% 100%, 100% 100%)', ease: 'power3.inOut', duration: 1 });
        } else if (flash) {
          if (panel) {
            gsap.timeline({ scrollTrigger: st(cut, { start: 'top 85%', end: 'bottom 15%', scrub: true }) })
              .fromTo(panel, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'power2.out' })
              .to(panel, { opacity: 0, duration: 0.7, ease: 'power2.in' }, 0.5);
          }
          gsap.timeline({ scrollTrigger: st(cut, { start: 'top 65%', end: 'bottom 35%', scrub: true }) })
            .fromTo(flash, { opacity: 0 }, { opacity: 1, duration: 0.08, ease: 'none' })
            .to(flash, { opacity: 0, duration: 0.5, ease: 'power4.out' });
        }
        // Parallax da imagem dentro da faixa.
        const im = cut.querySelector('.act-cut__img');
        if (im) gsap.fromTo(im, { yPercent: -7 }, { yPercent: 7, ease: 'none', scrollTrigger: st(cut, { start: 'top bottom', end: 'bottom top', scrub: true }) });
      });
    }, root);

    return () => { ctxCleanups.splice(0).forEach((f) => f()); ctx.revert(); };
  });
}
