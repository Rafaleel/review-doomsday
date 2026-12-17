// Orquestrador (dono: integrador). Cada módulo exporta uma função init* e só mexe nos próprios arquivos.
import { initSpoilers } from './spoilers';
import { initScroll } from './scroll';
import { initAtmosphere } from './atmosphere';
import { initHero } from './hero';
import { initActs } from './acts';
import { initGallery } from './gallery';
import { initCursor } from './cursor';

const safe = (name: string, fn: () => void) => {
  try { fn(); } catch (e) { console.error(`[init:${name}]`, e); }
};

const run = () => {
  safe('spoilers', initSpoilers);
  safe('scroll', initScroll);
  safe('atmosphere', initAtmosphere);
  safe('hero', initHero);
  safe('acts', initActs);
  safe('gallery', initGallery);
  safe('cursor', initCursor);
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
else run();
