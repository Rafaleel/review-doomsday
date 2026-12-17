// Veredito: contagem da nota, anel film leader, título mascarado, revelação da citação e "voltar ao início".
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

let mm: gsap.MatchMedia | null = null;
let bound = false;

export function initVerdict(): void {
  try {
    const root = document.querySelector<HTMLElement>('#verdict');
    if (!root) return;

    if (!bound) {
      bound = true;
      document.addEventListener('click', (e) => {
        if ((e.target as Element).closest?.('[data-verdict-top]'))
          document.dispatchEvent(new CustomEvent('scroll:to', { detail: { target: 0 } }));
      });
    }

    mm?.revert();
    mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const scoreEl = root.querySelector<HTMLElement>('[data-verdict-score]');
      const ring = root.querySelector<SVGElement>('[data-verdict-ring]');
      const num = root.querySelector<HTMLElement>('[data-verdict-num]');
      const head = root.querySelector<HTMLElement>('[data-verdict-lines]');
      const quote = root.querySelector<HTMLElement>('[data-verdict-quote]');

      if (ring && scoreEl) {
        gsap.fromTo(
          ring,
          { rotate: -25, opacity: 0 },
          {
            rotate: 0,
            opacity: 1,
            duration: 2.2,
            ease: 'expo.out',
            svgOrigin: '200 200',
            scrollTrigger: { trigger: scoreEl, start: 'top 75%', once: true },
          }
        );
      }

      if (num) {
        const final = parseFloat((num.dataset.final ?? '0').replace(',', '.'));
        const proxy = { v: 0 };
        const decimals = (num.dataset.final ?? '').includes(',') ? 1 : 0;
        num.textContent = decimals ? '0,0' : '0';
        gsap.to(proxy, {
          v: final, duration: 2, ease: 'power4.out',
          scrollTrigger: { trigger: scoreEl, start: 'top 70%', once: true },
          onUpdate: () => { num.textContent = proxy.v.toFixed(decimals).replace('.', ','); },
          onComplete: () => { num.textContent = num.dataset.final ?? ''; },
        });
      }

      let split: SplitText | null = null;
      const doSplit = (animate: boolean) => {
        split?.revert();
        if (!head) return;
        split = SplitText.create(head, { type: 'lines', mask: 'lines', aria: 'none' });
        if (animate) gsap.from(split.lines, { yPercent: 110, duration: 1.2, ease: 'expo.out', stagger: 0.1, scrollTrigger: { trigger: head, start: 'top 85%', once: true } });
      };
      doSplit(true);
      // o texto visível muda de span: refaz as linhas, sem animar
      const onChange = () => requestAnimationFrame(() => doSplit(false));
      document.addEventListener('spoilers:change', onChange);

      if (quote) gsap.fromTo(quote, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1.4, ease: 'power3.inOut', scrollTrigger: { trigger: quote, start: 'top 80%', once: true } });

      return () => { document.removeEventListener('spoilers:change', onChange); split?.revert(); if (num) num.textContent = num.dataset.final ?? ''; };
    });
  } catch (e) {
    console.error('[verdict]', e);
  }
}
