// Galeria: trilho horizontal pinado (desktop com movimento) + censura de cenas spoilerOnly.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { initVerdict } from './verdict-init';

gsap.registerPlugin(ScrollTrigger, SplitText);

let mm: gsap.MatchMedia | null = null;
let listening = false;
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Mostra/oculta a imagem real das cenas spoilerOnly. Só carrega o arquivo quando `on` for true. */
function setSpoilers(on: boolean, animate: boolean) {
  document.querySelectorAll<HTMLElement>('#gallery [data-scene][data-censored]').forEach((fig) => {
    const img = fig.querySelector<HTMLImageElement>('.scene__img');
    const bars = fig.querySelectorAll<HTMLElement>('.censor__bar, .censor__label');
    if (!img) return;
    if (on) {
      if (fig.classList.contains('is-revealed') && img.getAttribute('src')) return;
      if (!img.getAttribute('src')) img.src = img.dataset.src ?? '';
      img.alt = img.dataset.alt ?? '';
      img.removeAttribute('aria-hidden');
      if (!animate || reduced()) { fig.classList.add('is-revealed'); return; }
      gsap.to(bars, { clipPath: 'inset(0 0 0 100%)', duration: 0.8, ease: 'power3.inOut', stagger: 0.08, onComplete: () => { if (document.documentElement.dataset.spoilers === 'on') fig.classList.add('is-revealed'); } });
    } else {
      gsap.killTweensOf(bars);
      gsap.set(bars, { clearProps: 'clipPath' });
      fig.classList.remove('is-revealed');
      img.removeAttribute('src');
      img.alt = 'Cena oculta';
      img.setAttribute('aria-hidden', 'true');
    }
  });
}

export function initGallery(): void {
  initVerdict(); // o veredito pega carona neste init (main.ts não é nosso)
  try {
    const root = document.querySelector<HTMLElement>('#gallery');
    if (!root) return;

    if (!listening) {
      listening = true;
      document.addEventListener('spoilers:change', (e) => setSpoilers(!!(e as CustomEvent).detail?.on, true));
    }
    setSpoilers(document.documentElement.dataset.spoilers === 'on', false);

    mm?.revert();
    mm = gsap.matchMedia();
    mm.add('(min-width: 768px) and (prefers-reduced-motion: no-preference)', () => {
      const pin = root.querySelector<HTMLElement>('[data-gallery-pin]');
      const track = root.querySelector<HTMLElement>('[data-gallery-track]');
      const figures = gsap.utils.toArray<HTMLElement>('[data-scene]', root);
      if (!pin || !track || !figures.length) return;
      const cur = root.querySelector<HTMLElement>('[data-gallery-current]');
      const head = root.querySelector<HTMLElement>('.gallery__progress');
      const playhead = root.querySelector<HTMLElement>('[data-gallery-playhead]');
      const dist = () => Math.max(0, track.scrollWidth - window.innerWidth);

      // título com linhas mascaradas
      const title = root.querySelector<HTMLElement>('[data-split-lines]');
      if (title) {
        const split = SplitText.create(title, { type: 'lines', mask: 'lines' });
        gsap.from(split.lines, { yPercent: 110, duration: 1.2, ease: 'expo.out', stagger: 0.1, scrollTrigger: { trigger: title, start: 'top 85%', once: true } });
      }

      const setX = playhead ? gsap.quickSetter(playhead, 'x', 'px') : null;
      const skewTo = gsap.quickTo(figures, 'skewX', { duration: 0.6, ease: 'power3.out' });
      const onEnd = () => skewTo(0);
      ScrollTrigger.addEventListener('scrollEnd', onEnd);

      const h = gsap.to(track, {
        x: () => -dist(),
        ease: 'none',
        scrollTrigger: {
          trigger: pin,
          pin: true,
          start: 'top top',
          end: () => '+=' + dist(),
          scrub: 1,
          invalidateOnRefresh: true,
          anticipatePin: 1,
          onUpdate: (self) => {
            if (cur) cur.textContent = String(Math.round(self.progress * (figures.length - 1)) + 1).padStart(2, '0');
            if (setX && head) setX(self.progress * head.clientWidth);
            skewTo(gsap.utils.clamp(-4, 4, self.getVelocity() / -400));
          },
        },
      });

      figures.forEach((fig) => {
        const frame = fig.querySelector('[data-scene-frame]');
        const img = fig.querySelector('.scene__img');
        if (frame) {
          gsap.fromTo(frame, { clipPath: 'inset(0 100% 0 0)' }, {
            clipPath: 'inset(0 0% 0 0)', duration: 1.2, ease: 'expo.out',
            scrollTrigger: { trigger: fig, containerAnimation: h, start: 'left 92%', once: true },
          });
        }
        if (img) {
          gsap.fromTo(img, { scale: 1.15, xPercent: 8 }, {
            xPercent: -8, ease: 'none',
            scrollTrigger: { trigger: fig, containerAnimation: h, start: 'left right', end: 'right left', scrub: true },
          });
        }
      });

      return () => { ScrollTrigger.removeEventListener('scrollEnd', onEnd); gsap.set(figures, { clearProps: 'skewX' }); };
    });

    document.fonts?.ready.then(() => ScrollTrigger.refresh());
  } catch (e) {
    console.error('[gallery]', e);
  }
}
