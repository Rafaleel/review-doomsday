# AGENTS.md — contexto do projeto (leia antes de editar qualquer coisa)

Este arquivo existe para que qualquer agente (Claude Code, Antigravity, outro) entenda o projeto sem depender de conversa anterior. O arquivo `CLAUDE.md` aponta para este.

## O que é
Uma página de **review do filme *Avengers: Doomsday*** (estreia 18.12.2026), feita como peça editorial/cinematográfica de **scrollytelling** no padrão visual de sites premiados (Awwwards). Não é um blog. O autor assina como **Rafaleel**. Nota final: **8 / 10**.

- Código e documentação: **português do Brasil**. Textos da interface: português do Brasil.
- Repositório (alvo): `review-doomsday` no GitHub. URL de publicação: `https://<usuario>.github.io/review-doomsday/`.
- A pasta do projeto é `avengers-doomsday/` dentro da raiz do repositório (`C:\github\Filmes`). Os comandos abaixo rodam dentro dela.

## Stack (já instalada, não adicionar dependência sem pedir)
Astro 7 (estático) · Tailwind CSS v4 (plugin do Vite) · GSAP 3.15 (ScrollTrigger e SplitText, gratuitos no pacote `gsap`) · Lenis (`lenis`) · OGL (WebGL leve) · fontes via Fontsource (Archivo Variable com eixo de largura, Instrument Serif, JetBrains Mono).

## Comandos
```powershell
cd avengers-doomsday
npm install
npm run dev                 # servidor local
npx astro check             # tipos: deve dar 0 erros
$env:BASE='/review-doomsday'; $env:SITE='https://<usuario>.github.io'; npx astro build --outDir dist-teste
```
- No **PowerShell** a variável `BASE` funciona. No Git Bash o `/review-doomsday` vira um caminho do Windows e quebra o build.
- Apague `dist-*` depois de testar (está no `.gitignore`).
- Deploy: `.github/workflows/deploy.yml` (GitHub Actions + `withastro/action`), com `path: ./avengers-doomsday`. No GitHub: Settings → Pages → Source: **GitHub Actions**. O `BASE` do deploy vem do nome do repositório.

## Arquitetura (resumo; detalhes e contrato em `avengers-doomsday/ARCHITECTURE.md`)
Cada arquivo tem um módulo dono. Não misture responsabilidades.

| Módulo | Arquivos |
|---|---|
| Scroll, Hero, barra de progresso, cursor | `src/scripts/scroll.ts`, `hero.ts`, `cursor.ts`, `chrome-progress.ts`, `src/components/Hero.astro`, `Progress.astro`, `src/styles/hero.css`, `chrome.css` |
| Atos 01–05 | `src/components/Acts.astro`, `src/components/act/*`, `src/scripts/acts.ts`, `src/styles/acts.css`, `public/images/acts/*` |
| Spoilers + cards + fogo verde | `SpoilerSwitch.astro`, `SpoilerModal.astro`, `ItemCard.astro`, `src/scripts/spoilers.ts`, `flame.ts`, `src/styles/spoiler*.css`, `flame.css` |
| Atmosfera (névoa WebGL, grain, vinheta) | `Atmosphere.astro`, `src/scripts/atmosphere*.ts`, `shaders/fog.ts`, `src/styles/atmosphere.css` |
| Galeria + Veredito + imagens | `Gallery.astro`, `Verdict.astro`, `src/scripts/gallery.ts`, `verdict-init.ts`, `src/styles/gallery.css`, `verdict.css`, `public/images/scenes/*`, `public/images/hero/*`, `IMAGES.md` |
| Integração | `src/pages/index.astro`, `src/layouts/Base.astro`, `src/styles/global.css`, `src/scripts/main.ts`, `src/data/review.ts`, `src/lib/url.ts`, `Dual.astro` |

Ordem de inicialização (`main.ts`): spoilers → scroll → atmosphere → hero → acts → gallery → cursor. Cada `init*` é independente, idempotente e não pode lançar erro.

Eventos em `document`: `spoilers:change` `{on}`, `scroll:lock` `{locked}`, `scroll:to` `{target, immediate?}`. Atributos delegados: `[data-spoiler-trigger]`, `[data-flame]`, `[data-magnetic]`, `[data-cursor="rótulo"]`. Seções: `data-section`, `data-bg`, `data-glow` (o scroll interpola `--bg` e `--glow`; o fundo WebGL lê `--glow`).

## Regras que NÃO podem ser quebradas
1. **Spoilers.** Todo texto tem duas versões (`Dual`: `safe` e `spoiler`), ambas no HTML; o CSS (`html[data-spoilers="off|on"]`) mostra uma. O padrão é `off` (sem spoilers), sem `localStorage`. Ativar abre um modal de aviso. **Nada que revele morte, personagem surpresa ou cena pode aparecer no modo `off`**, incluindo títulos, `alt`, `aria-label`, nomes de arquivo carregados e legendas. Se um título revelar algo, use `labelSafe` (ver `ItemCard.astro` e `review.ts`). Após qualquer mudança de conteúdo, procure por vazamento: com spoilers desligados, o `innerText` visível não pode conter nomes como Ciclope, Noturno, Loki, Fera, Homem-Formiga, Gambit, Shang-Chi, Magneto, Wolverine, Deadpool, Homem-Aranha, "O capitão", "O trovão", "A despedida". Limitação aceita: o texto de spoiler está no HTML-fonte, escondido por CSS.
2. **Cenas censuradas** (`spoilerOnly: true` em `review.ts`) não carregam a imagem no modo `off` (`src` só é definido quando os spoilers são ligados; ao desligar, o `src` é removido). Os nomes dos arquivos são neutros (`cena-03.svg`…), não use nomes que entreguem a cena.
3. **Opinião é do autor.** O texto da review vem da transcrição do dono (Rafaleel). Não invente opiniões, notas nem fatos do filme. Redação sua em `review.ts` está marcada `[proposta]`.
4. **Caminhos de imagem**: sempre `asset('/images/...')` de `src/lib/url.ts` (o deploy usa um `base`). Nunca `/images/...` cru.
5. **Animação**: só `transform`, `opacity`, `clip-path`, `filter` leve. Respeitar `prefers-reduced-motion` (sem Lenis, sem pin, sem scrub, conteúdo visível e estático) e mobile (<768px: sem pin). Estados iniciais escondidos devem ser aplicados por JS, nunca por CSS puro (o site deve funcionar sem JS). Easings: `expo.out`, `power4.out`, `cubic-bezier(0.16,1,0.3,1)`.
6. **Direção de arte**: dark editorial (obsidiana/grafite, aço escovado, verde-esmeralda sóbrio `#1f7a54`). O verde vivo `#46ffa0` é reservado ao fogo do hover. Sem neon, sem emojis, sem gradientes de template. Hairlines de 1px, marcadores `ACT 01 // …` e timecodes em mono, film grain, vinheta.
7. Imagens e direitos: usar **somente fontes oficiais** (marvel.com, Disney) ou material do próprio autor. Registrar cada imagem em `avengers-doomsday/IMAGES.md` (fonte, resolução, crédito). A linha de crédito Marvel Studios / Disney fica no Veredito. O dono confirmou que os termos permitem o uso.

## Estado atual
- Funcionando e verificado: hero pinado, ACT 01–05, galeria horizontal, veredito, switch + modal de spoilers, fogo verde (6 variantes), atmosfera WebGL, grain, barra de progresso, cursor customizado, build com base path sem 404.
- Imagens oficiais em uso: hero (`public/images/hero/hero-doom.jpg`), cena 01 (heróis reunidos) e cena 02 (Doom), as duas com baixa resolução. Cenas 03–07 ainda são placeholders SVG.
- Nada foi enviado ao GitHub ainda (só commits locais na branch `feat/avengers-doomsday`).

## Backlog / pedidos do dono (em andamento)
1. Imagens em **alta qualidade**; as atuais da galeria são ruins e mal centralizadas, e só há duas.
2. **Ocultar o cursor nativo** em toda a página: só a bolinha/anel customizado deve aparecer (manter o nativo em campos de texto e quando o modal está aberto, por acessibilidade).
3. Hero: **outra imagem de alta qualidade** e o título "AVENGERS: DOOMSDAY" escrito de forma diferente, com **animação mais marcante**.
4. Os **cards de itens estão vazios demais**: enriquecer (conteúdo visual, hierarquia, detalhes) sem inventar opinião.
5. As **transições entre atos** devem usar imagens/mudar de linguagem visual.
6. **Galeria**: mais imagens, boa resolução, bem centralizadas no frame.

## Como trabalhar aqui
- **Git**: uma branch por parte do trabalho (`feat/…`, `fix/…`); nunca commitar direto na `main`; commits pequenos e frequentes, mensagens em português; **push, PR e merge só com autorização explícita do dono**.
- Antes de dizer que algo está pronto: `npx astro check` (0 erros), build com `BASE` (sem caminho cru e sem 404) e olhar a página de verdade (desktop 1440×900, mobile 390×844, spoilers desligados e ligados, reduced-motion).
- Teste o ciclo de spoilers inteiro (off → modal → on → off) e a corrida (ligar, desligar e religar rápido: as cenas devem carregar).
- Não commitar capturas de tela, logs nem `dist-*`.
- Se uma mudança exigir tocar em módulo de outro dono, faça-a de forma mínima e mantenha o contrato de `ARCHITECTURE.md`.
