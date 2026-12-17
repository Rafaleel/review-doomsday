# avengers-doomsday: arquitetura e contrato entre módulos

Review em scrollytelling de *Avengers: Doomsday*. Astro (estático) + Tailwind v4 + GSAP (ScrollTrigger, SplitText) + Lenis + OGL. Idioma do conteúdo e dos comentários: português do Brasil.

## Regra de ouro: cada arquivo tem um dono
Subagentes só criam/editam os arquivos da sua lista. Os arquivos do integrador (`src/pages/index.astro`, `src/layouts/Base.astro`, `src/styles/global.css`, `src/scripts/main.ts`, `src/data/review.ts`, `src/components/Dual.astro`, `astro.config.mjs`, `package.json`) **não** podem ser editados. Se precisar de algo neles, descreva o pedido no relatório final.
Não instale dependências novas. Já estão instalados: `astro`, `tailwindcss`, `@tailwindcss/vite`, `gsap` (inclui SplitText e ScrollTrigger), `lenis`, `ogl`, fontes `@fontsource-variable/archivo` (eixo wdth), `@fontsource/instrument-serif`, `@fontsource-variable/jetbrains-mono`.

## Estado de spoilers
- `<html data-spoilers="off|on">`. Padrão `off` (versão sem spoilers).
- Todo texto vem em duas versões (`Dual`): `<span data-safe>` e `<span data-spoiler>`. O `global.css` esconde um dos dois. Nunca duplique essa regra.
- Ao mudar o estado, `spoilers.ts` faz: atualiza `data-spoilers`, grava nada em storage, dispara `document.dispatchEvent(new CustomEvent('spoilers:change', { detail: { on: boolean } }))` e chama `ScrollTrigger.refresh()` depois de um frame (o layout muda de altura).
- Modal de aviso: aparece ao ativar o switch (off -> on). Se o usuário cancelar, o switch volta para off.

## Marcação compartilhada (contrato)
Cada seção: `<section data-section="hero|act-1|...|act-5|gallery|verdict" data-bg="#hex" data-glow="#hex">`.
- O módulo de scroll interpola `--bg` e `--glow` em `:root` conforme a seção ativa (lendo `data-bg`/`data-glow`).
- O fundo WebGL lê `--glow` via `getComputedStyle(document.documentElement)`.
- Cards de item: `<article data-item data-flame="torch|ember|surge|halo|vortex|wisp" data-tone="praise|flaw|neutral">` (componente `ItemCard.astro`, props `{ item: Item; index: number }`).
- Títulos que entram com linhas mascaradas: atributo `data-split-lines`.
- Camadas de parallax: `data-depth="0.2"` (valor relativo, positivo anda mais devagar).
- Imagens com velocity skew: atributo `data-skew`.
- Marcadores de ato: `data-act-code` com o texto `ACT 01 // ...`.

## Variáveis de tema (global.css)
`--bg`, `--glow`, `--fg`, `--hair`, cores `obsidian, graphite, steel, brushed, bone, doom, doom-glow`, fontes `--font-display` (Archivo, eixo wdth), `--font-serif` (Instrument Serif), `--font-mono` (JetBrains Mono), `--ease-cine`.

## Donos e arquivos
| Módulo | Arquivos |
|---|---|
| Scroll + Hero + chrome | `scripts/scroll.ts`, `scripts/hero.ts`, `scripts/cursor.ts`, `components/Hero.astro`, `components/Progress.astro`, `styles/hero.css`, `styles/chrome.css` |
| Atos | `components/Acts.astro` (e componentes `components/act/*.astro`), `scripts/acts.ts`, `styles/acts.css` |
| Spoilers + fogo | `components/SpoilerSwitch.astro`, `components/SpoilerModal.astro`, `components/ItemCard.astro`, `scripts/spoilers.ts`, `scripts/flame.ts`, `styles/spoiler.css`, `styles/flame.css` |
| Atmosfera | `components/Atmosphere.astro`, `scripts/atmosphere.ts`, `scripts/shaders/*.ts`, `styles/atmosphere.css` |
| Galeria + Veredito | `components/Gallery.astro`, `components/Verdict.astro`, `scripts/gallery.ts`, `styles/gallery.css`, `styles/verdict.css`, `public/images/scenes/*`, `public/images/hero/*`, `IMAGES.md` |

Estilos de cada módulo ficam no próprio `.css` e são importados no frontmatter do componente dono (`import '../styles/x.css'`).

## Ordem de inicialização (`scripts/main.ts`)
`initSpoilers -> initScroll -> initAtmosphere -> initHero -> initActs -> initGallery -> initCursor`. Cada função é independente e exportada com esse nome exato. `initScroll` cria o Lenis e registra `ScrollTrigger`/`SplitText`; cada módulo que usa o plugin chama `gsap.registerPlugin(...)` de novo (é idempotente).

## Regras de animação (todos)
- Só `transform`, `opacity`, `clip-path`, `filter` leve. Nada de animar `top/left/width/height`.
- Easing: `expo.out`, `power4.out`, `power3.inOut`, ou `cubic-bezier(0.16,1,0.3,1)`.
- `gsap.matchMedia()` com `(prefers-reduced-motion: reduce)`: sem Lenis, sem scrub, sem pin, sem parallax; conteúdo visível e estático.
- Mobile (`max-width: 768px`): sem pin horizontal; pilha vertical.
- Nunca deixar conteúdo invisível se o JS falhar: o estado inicial oculto deve ser aplicado por JS (classe `js` no `<html>` adicionada pelo próprio módulo) e não por CSS puro.
- Limpeza: use `gsap.context()` e `ctx.revert()` quando fizer sentido.

## Direção de arte
Dark editorial: grafite/obsidiana, aço escovado, verde-esmeralda sóbrio (`--color-doom #1f7a54`); o verde vivo (`--color-doom-glow #46ffa0`) é reservado ao fogo do hover. Sem neon, sem emojis, sem gradientes de template. Hairlines de 1px (`--hair`). Marcadores `ACT 01 // PREMISSA` e timecode em mono. Film grain 35mm fixo, vinheta, névoa volumétrica discreta.

## Verificação
Cada subagente roda `npx astro build --outDir dist-<seu-módulo>` e apaga o diretório depois. Erros em arquivos que não são seus: reporte e não corrija.

## Contrato adicional (eventos, helpers, delegação)
- **Caminhos de imagem**: sempre `import { asset } from '../lib/url'` e `asset('/images/...')`. Nunca `/images/...` cru (quebra no GitHub Pages com base). Em `.ts` de browser, use a mesma função (`src/lib/url.ts`).
- **Eventos em `document`**:
  - `spoilers:change` `{ detail: { on: boolean } }` (disparado por `spoilers.ts`).
  - `scroll:lock` `{ detail: { locked: boolean } }`: `scroll.ts` para/retoma o Lenis (usado pelo modal).
  - `scroll:to` `{ detail: { target: number | string | HTMLElement, immediate?: boolean } }`: `scroll.ts` chama `lenis.scrollTo`; sem Lenis usa `window.scrollTo`.
- **Gatilhos delegados** (um único listener em `document`, nada de listener por elemento):
  - `[data-spoiler-trigger]`: clique pede para ativar os spoilers (abre o modal). Quem trata: `spoilers.ts`.
  - `[data-flame]`: qualquer elemento com esse atributo ganha o fogo verde no hover/foco (variantes `torch|ember|surge|halo|vortex|wisp`). Quem trata: `flame.ts`. Cards `ItemCard` e frames da galeria usam isso.
  - `[data-magnetic]`: botão magnético leve. Quem trata: `cursor.ts`.
  - `[data-cursor="texto"]`: o cursor mostra esse rótulo ao passar. Quem trata: `cursor.ts`.
- **Arquivos extras**: cada módulo pode criar arquivos novos desde que usem o prefixo/pasta do próprio módulo (ex.: `scripts/chrome-*.ts`, `components/act/*.astro`, `scripts/shaders/*`). Nunca crie arquivo com o nome de um arquivo de outro módulo.
- **Fontes**: já importadas em `Base.astro`. Archivo tem eixo largura: `font-stretch: 62%..125%` + `font-weight` (use `font-variation-settings` se precisar). Instrument Serif só tem peso 400 (normal e italic).
