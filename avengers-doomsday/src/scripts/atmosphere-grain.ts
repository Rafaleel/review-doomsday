// Film grain 35mm: N tiles de ruído monocromático (canvas 2D) expostos como custom properties; o CSS alterna entre eles com steps().
const FRAMES = 5;

export function initGrain(): void {
  const el = document.querySelector<HTMLElement>('[data-grain]');
  if (!el || el.dataset.ready) return;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  const img = ctx.createImageData(size, size);
  for (let f = 0; f < FRAMES; f++) {
    for (let i = 0; i < img.data.length; i += 4) {
      // soma de 3 uniformes ~ gaussiana
      const g = ((Math.random() + Math.random() + Math.random()) / 3) * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = g;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    el.style.setProperty(`--g${f}`, `url(${c.toDataURL('image/png')})`);
  }
  el.dataset.ready = '1';
}
