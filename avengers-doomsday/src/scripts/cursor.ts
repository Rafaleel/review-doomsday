// Cursor customizado (ponto + anel) e botões magnéticos. Tudo por delegação em document.
import gsap from 'gsap';

let mm: gsap.MatchMedia | null = null;

const INTERACTIVE = 'a, button, [role="button"], summary, label, [data-magnetic]';
const TEXT_FIELD = 'input, textarea, select, [contenteditable="true"]';
const STRENGTH = 0.25;

export function initCursor(): void {
  mm?.revert();
  mm = gsap.matchMedia();
  mm.add('(pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
    const root = document.documentElement;
    const dot = Object.assign(document.createElement('div'), { className: 'cursor-dot' });
    const ring = Object.assign(document.createElement('div'), { className: 'cursor' });
    ring.innerHTML = '<span class="cursor__disc"></span><span class="cursor__label"></span>';
    dot.setAttribute('aria-hidden', 'true');
    ring.setAttribute('aria-hidden', 'true');
    document.body.append(ring, dot);
    const label = ring.querySelector<HTMLElement>('.cursor__label')!;
    root.classList.add('has-cursor');

    const dx = gsap.quickTo(dot, 'x', { duration: 0.08, ease: 'power3.out' });
    const dy = gsap.quickTo(dot, 'y', { duration: 0.08, ease: 'power3.out' });
    const rx = gsap.quickTo(ring, 'x', { duration: 0.55, ease: 'power3.out' });
    const ry = gsap.quickTo(ring, 'y', { duration: 0.55, ease: 'power3.out' });

    let px = 0, py = 0, shown = false, raf = 0;
    let hover: Element | null = null; // elemento interativo sob o ponteiro (anel é puxado até ele)
    let hoverCenter: [number, number] | null = null;

    /* Magnetismo: rects em cache, invalidados em scroll/resize (leitura fora do pointermove). */
    type Mag = { el: HTMLElement; cx: number; cy: number; r: number; on: boolean; qx?: (v: number) => unknown; qy?: (v: number) => unknown };
    let mags: Mag[] = [];
    let dirty = true;
    const measure = () => {
      mags = gsap.utils.toArray<HTMLElement>('[data-magnetic]').map((el) => {
        const b = el.getBoundingClientRect();
        const old = mags.find((m) => m.el === el);
        // Com a posição transladada pelo próprio efeito, o centro "natural" é rect - translate atual.
        const tx = Number(gsap.getProperty(el, 'x')) || 0;
        const ty = Number(gsap.getProperty(el, 'y')) || 0;
        return { el, cx: b.left + b.width / 2 - tx, cy: b.top + b.height / 2 - ty, r: Math.max(b.width, b.height) / 2 + 70, on: old?.on ?? false, qx: old?.qx, qy: old?.qy };
      });
      dirty = false;
    };

    const frame = () => {
      raf = 0;
      if (dirty) {
        measure();
        if (hover && hover.isConnected && !hoverCenter) {
          const b = hover.getBoundingClientRect();
          hoverCenter = [b.left + b.width / 2, b.top + b.height / 2];
        }
      }
      for (const m of mags) {
        const ddx = px - m.cx, ddy = py - m.cy;
        if (Math.hypot(ddx, ddy) < m.r) {
          m.qx ??= gsap.quickTo(m.el, 'x', { duration: 0.4, ease: 'power3.out' });
          m.qy ??= gsap.quickTo(m.el, 'y', { duration: 0.4, ease: 'power3.out' });
          m.qx(ddx * STRENGTH); m.qy(ddy * STRENGTH);
          m.on = true;
        } else if (m.on) {
          m.on = false; m.qx = m.qy = undefined; // quickTo morre com o gsap.to: recria na próxima vez
          gsap.to(m.el, { x: 0, y: 0, duration: 1, ease: 'elastic.out(1,.4)', overwrite: true });
        }
      }
    };

    const setState = (target: Element | null) => {
      const field = target?.closest(TEXT_FIELD);
      const flame = !field && target?.closest('[data-flame]');
      const txt = !field && target?.closest<HTMLElement>('[data-cursor]');
      const link = !field && target?.closest(INTERACTIVE);
      const state = field ? '' : txt ? 'label' : flame ? 'flame' : link ? 'link' : '';
      if (state) ring.dataset.state = state; else delete ring.dataset.state;
      label.textContent = state === 'label' ? (txt as HTMLElement).dataset.cursor ?? '' : '';
      // Em campos de texto o customizado some e o nativo (auto) assume.
      ring.toggleAttribute('data-on', shown && !field);
      dot.toggleAttribute('data-on', shown && !field);
      const nextHover = state === 'link' ? (link as Element) : null;
      if (nextHover !== hover) {
        hover = nextHover;
        if (hover) {
          const b = hover.getBoundingClientRect();
          hoverCenter = [b.left + b.width / 2, b.top + b.height / 2];
        } else {
          hoverCenter = null;
        }
      } else if (hover && !hoverCenter) {
        const b = hover.getBoundingClientRect();
        hoverCenter = [b.left + b.width / 2, b.top + b.height / 2];
      }
    };

    const onMove = (e: PointerEvent) => {
      px = e.clientX; py = e.clientY;
      if (!shown) {
        shown = true;
        gsap.set([dot, ring], { x: px, y: py });
        setState(e.target as Element);
      }
      dx(px); dy(py);
      // Sobre links/botões o anel é puxado ~30% em direção ao centro do elemento.
      if (hoverCenter) { rx(px + (hoverCenter[0] - px) * 0.3); ry(py + (hoverCenter[1] - py) * 0.3); }
      else { rx(px); ry(py); }
      if (!raf && (dirty || mags.length > 0)) raf = requestAnimationFrame(frame);
    };
    const onOver = (e: PointerEvent) => { if (e.pointerType === 'mouse' || e.pointerType === 'pen') setState(e.target as Element); };
    const onLeave = () => { shown = false; ring.removeAttribute('data-on'); dot.removeAttribute('data-on'); };
    const onDirty = () => { dirty = true; hoverCenter = null; };

    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerover', onOver, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('scroll', onDirty, { passive: true });
    window.addEventListener('resize', onDirty);
    document.addEventListener('spoilers:change', onDirty);

    return () => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerover', onOver);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('scroll', onDirty);
      window.removeEventListener('resize', onDirty);
      document.removeEventListener('spoilers:change', onDirty);
      cancelAnimationFrame(raf);
      mags.forEach((m) => gsap.set(m.el, { x: 0, y: 0 }));
      root.classList.remove('has-cursor');
      ring.remove(); dot.remove();
    };
  });
}
