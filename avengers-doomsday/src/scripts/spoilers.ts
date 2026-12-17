// Estado de spoilers + modal de aviso + wipe de revelação. Sem localStorage: toda visita começa em "off".
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { initFlame } from './flame';

gsap.registerPlugin(ScrollTrigger);

let ready = false;
let on = false;
let busy = false; // wipe/confirmação em andamento
let modalOpen = false;
let closing: Promise<void> | null = null;
let opener: HTMLElement | null = null;
let modalTl: gsap.core.Timeline | null = null;
let wipe: { root: HTMLDivElement; panel: HTMLDivElement; edge: HTMLDivElement } | null = null;

const reduced = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const q = <T extends Element>(sel: string): T | null => document.querySelector<T>(sel);
const getSwitch = () => q<HTMLElement>('[data-spoiler-switch]');
const getDialog = () => q<HTMLDialogElement>('dialog[data-spoiler-modal]');

function setSpoilers(next: boolean): void {
  on = next;
  document.documentElement.dataset.spoilers = next ? 'on' : 'off';
  getSwitch()?.setAttribute('aria-checked', String(next));
  const live = q<HTMLElement>('[data-spoiler-live]');
  if (live) live.textContent = next ? 'Spoilers ativados' : 'Spoilers desativados';
  document.dispatchEvent(new CustomEvent('spoilers:change', { detail: { on: next } }));
  // A altura do conteúdo muda; espera o layout assentar (dois frames) antes de recalcular os triggers.
  requestAnimationFrame(() => requestAnimationFrame(() => ScrollTrigger.refresh()));
}

/* ---------- Wipe ---------- */
function ensureWipe() {
  if (wipe) return wipe;
  const root = document.createElement('div');
  root.className = 'spoiler-wipe';
  root.setAttribute('aria-hidden', 'true');
  const panel = document.createElement('div');
  panel.className = 'spoiler-wipe-panel';
  const edge = document.createElement('div');
  edge.className = 'spoiler-wipe-edge';
  root.append(panel, edge);
  document.body.appendChild(root);
  wipe = { root, panel, edge };
  return wipe;
}

/** Cobre a tela, troca o estado no meio (tela coberta) e descobre. */
function runWipe(next: boolean): Promise<void> {
  if (reduced()) { setSpoilers(next); return Promise.resolve(); }
  const { root, panel, edge } = ensureWipe();
  const vw = window.innerWidth;
  return new Promise((resolve) => {
    gsap.set(root, { display: 'block' });
    const tl = gsap.timeline({
      onComplete: () => { gsap.set(root, { display: 'none' }); gsap.set(edge, { scaleX: 1 }); resolve(); },
    });
    if (next) {
      // Revelar: ~600ms. A borda incandescente empurra o preenchimento esmeralda para a direita e depois o varre.
      gsap.set(panel, { clipPath: 'inset(0 100% 0 0)', opacity: 1 });
      gsap.set(edge, { x: 0, xPercent: -100, scaleX: 1, opacity: 1 });
      tl.to(panel, { clipPath: 'inset(0 0% 0 0)', duration: 0.3, ease: 'power3.in' }, 0)
        .to(edge, { x: vw, duration: 0.3, ease: 'power3.in' }, 0)
        .call(() => setSpoilers(true))
        .set(edge, { scaleX: -1, xPercent: 0, x: 0 }, '+=0.04')
        .to(panel, { clipPath: 'inset(0 0 0 100%)', duration: 0.3, ease: 'power3.out' })
        .to(edge, { x: vw, duration: 0.3, ease: 'power3.out' }, '<');
    } else {
      // Desligar: fade curto e discreto.
      gsap.set(panel, { clipPath: 'inset(0 0 0 0)', opacity: 0 });
      gsap.set(edge, { opacity: 0 });
      tl.to(panel, { opacity: 0.85, duration: 0.16, ease: 'power2.out' })
        .call(() => setSpoilers(false))
        .to(panel, { opacity: 0, duration: 0.24, ease: 'power2.in' });
    }
  });
}

/* ---------- Modal ---------- */
function lock(locked: boolean): void {
  document.dispatchEvent(new CustomEvent('scroll:lock', { detail: { locked } }));
}

function openModal(from: HTMLElement | null): void {
  const d = getDialog();
  if (!d || d.open || busy || on) return;
  opener = from;
  if (typeof d.showModal !== 'function') {
    // Navegador sem <dialog>: confirmação nativa simples.
    if (window.confirm('Esta versão contém spoilers de Avengers: Doomsday. Revelar?')) void runWipe(true).then(() => { busy = false; });
    return;
  }
  closing = null;
  d.removeAttribute('data-closing');
  d.showModal();
  modalOpen = true;
  lock(true);
  if (reduced()) return;
  const panel = d.querySelector<HTMLElement>('[data-sm-panel]');
  if (!panel) return;
  const scans = d.querySelectorAll<HTMLElement>('[data-sm-scan]');
  const lines = d.querySelectorAll<HTMLElement>('[data-sm-line]');
  const fades = d.querySelectorAll<HTMLElement>('[data-sm-fade]');
  modalTl?.kill();
  const h = panel.offsetHeight;
  modalTl = gsap.timeline({ onComplete: () => { gsap.set(panel, { clearProps: 'clipPath' }); } })
    .fromTo(panel, { clipPath: 'inset(50% 0% 50% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.7, ease: 'power4.out' }, 0)
    .fromTo(scans, { y: 0, opacity: 0.95 }, { y: h, duration: 0.9, ease: 'power2.inOut', stagger: 0.14 }, 0.05)
    .to(scans, { opacity: 0, duration: 0.2 }, 0.8)
    .fromTo(lines, { yPercent: 110 }, { yPercent: 0, duration: 0.85, ease: 'expo.out', stagger: 0.09 }, 0.25)
    .fromTo(fades, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out', stagger: 0.08 }, 0.4);
}

function closeModal(restoreFocus = true): Promise<void> {
  const d = getDialog();
  if (!d || !d.open) return Promise.resolve();
  if (closing) return closing;
  const finish = () => {
    d.close();
    d.removeAttribute('data-closing');
    modalOpen = false;
    closing = null;
    lock(false);
    const panel = d.querySelector<HTMLElement>('[data-sm-panel]');
    if (panel) gsap.set(panel, { clearProps: 'all' });
    if (restoreFocus) (opener && opener.isConnected && opener.offsetParent !== null ? opener : getSwitch())?.focus();
  };
  modalTl?.kill();
  const panel = d.querySelector<HTMLElement>('[data-sm-panel]');
  if (reduced() || !panel) { finish(); return Promise.resolve(); }
  d.setAttribute('data-closing', '');
  closing = new Promise<void>((resolve) => {
    gsap.to(panel, { clipPath: 'inset(50% 0% 50% 0%)', opacity: 0, duration: 0.28, ease: 'power3.in', onComplete: () => { finish(); resolve(); } });
  });
  return closing;
}

async function confirmModal(): Promise<void> {
  if (busy) return;
  busy = true;
  try {
    await closeModal(false);
    await runWipe(true);
    getSwitch()?.focus();
  } finally {
    busy = false;
  }
}

async function turnOff(): Promise<void> {
  if (busy) return;
  busy = true;
  try { await runWipe(false); } finally { busy = false; }
}

/* ---------- Eventos ---------- */
function onClick(e: MouseEvent): void {
  const t = e.target;
  if (!(t instanceof Element)) return;
  if (t.closest('[data-sm-confirm]')) { void confirmModal(); return; }
  if (t.closest('[data-sm-cancel]')) { void closeModal(); return; }
  if (t === getDialog() && modalOpen) { void closeModal(); return; } // clique no backdrop
  const sw = t.closest<HTMLElement>('[data-spoiler-switch]');
  if (sw) { e.preventDefault(); if (on) void turnOff(); else openModal(sw); return; }
  const trig = t.closest<HTMLElement>('[data-spoiler-trigger]');
  if (trig) { e.preventDefault(); if (!on) openModal(trig); }
}

export function initSpoilers(): void {
  if (ready) return;
  ready = true;
  on = document.documentElement.dataset.spoilers === 'on';
  getSwitch()?.setAttribute('aria-checked', String(on));
  document.addEventListener('click', onClick);

  const d = getDialog();
  if (d) {
    // ESC: cancela com animação em vez do fechamento nativo seco.
    d.addEventListener('cancel', (e) => { e.preventDefault(); void closeModal(); });
    // Fechamento por qualquer outro meio: garante que o scroll volte.
    d.addEventListener('close', () => { if (modalOpen) { modalOpen = false; lock(false); } });
    // Atrás do modal a página não rola.
    d.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
    d.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  }
  try { initFlame(); } catch (err) { console.error('[flame]', err); }
}
