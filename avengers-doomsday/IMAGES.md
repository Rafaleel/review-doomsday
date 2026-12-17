# Manifesto de imagens

Três slots já usam **imagens oficiais da Marvel Studios** (baixadas de cdn.marvel.com, a partir de marvel.com/movies/avengers-doomsday). As cenas 03 a 07 seguem como **frames provisórios** em SVG (2.39:1, 2390×1000), sem personagens, porque não existem stills oficiais dessas cenas.

| Slot | Arquivo atual | Conteúdo pretendido | Proporção | Tamanho recomendado | Fonte / URL | Crédito exigido | Status |
|---|---|---|---|---|---|---|---|
| Hero | `public/images/hero/hero-doom.jpg` (2000×667) | Arte promocional do Doutor Destino de costas | ~3:1, recortada em 2.39:1 por CSS | já adequado | https://cdn.marvel.com/content/2x/avengersdoomsday_lob_mas_dsk_03.webp | Marvel Studios / Disney | oficial |
| `cena-01` | `public/images/scenes/cena-01.webp` (698×392) | Os heróis reunidos diante da ameaça das incursões | 16:9, recortada em 2.39:1 por CSS | baixa resolução; trocar se houver versão maior | https://cdn.marvel.com/content/1x/avengers_doomsday_incursions.webp | Marvel Studios / Disney | oficial (baixa res.) |
| `cena-02` | `public/images/scenes/cena-02.webp` (780×438) | O Doutor Destino, centro do filme | 16:9, recortada em 2.39:1 por CSS | baixa resolução; trocar se houver versão maior | https://cdn.marvel.com/content/1x/avengers_doomsday_doom_card_russos.webp | Marvel Studios / Disney | oficial (baixa res.) |
| `cena-03` | `public/images/scenes/cena-03.svg` | Cena do Ciclope (spoiler) | 2.39:1 | 2400×1004, AVIF/WebP ≤ 300KB | pendente | Marvel Studios / Disney | provisório |
| `cena-04` | `public/images/scenes/cena-04.svg` | Magneto e o peso de dois mundos (spoiler) | 2.39:1 | 2400×1004, AVIF/WebP ≤ 300KB | pendente | Marvel Studios / Disney | provisório |
| `cena-05` | `public/images/scenes/cena-05.svg` | Shang-Chi contra Gambit (spoiler) | 2.39:1 | 2400×1004, AVIF/WebP ≤ 300KB | pendente | Marvel Studios / Disney | provisório |
| `cena-06` | `public/images/scenes/cena-06.svg` | Thor contra o Doutor Destino (spoiler) | 2.39:1 | 2400×1004, AVIF/WebP ≤ 300KB | pendente | Marvel Studios / Disney | provisório |
| `cena-07` | `public/images/scenes/cena-07.svg` | Despedida do Homem-Formiga e da filha (spoiler) | 2.39:1 | 2400×1004, AVIF/WebP ≤ 300KB | pendente | Marvel Studios / Disney | provisório |

## Como trocar uma imagem
1. Corte o still em 2.39:1 e exporte em AVIF ou WebP (ou JPG) com até 300KB, por exemplo 2400×1004.
2. Coloque o arquivo em `public/images/scenes/` (ou `public/images/hero/`).
3. Em `src/data/review.ts`, troque só o campo `src` da cena (`'/images/scenes/cena-02.svg'` para `'/images/scenes/cena-02.avif'`). O componente passa o caminho por `asset()`, então o deploy no GitHub Pages continua certo.
4. O hero usa `hero-doom.jpg` direto no componente do Hero; troque a extensão lá.
5. Não precisa editar CSS: o tratamento de cor é uniforme e fica na classe `.scene__img` e nos pseudo-elementos de `.scene__media` em `src/styles/gallery.css` (dessaturação leve, contraste, tinta esmeralda em `soft-light` e vinheta). Assim stills de origens diferentes parecem da mesma família.
6. As cenas marcadas como spoiler só carregam o arquivo quando os spoilers são ativados.
7. Atualize a coluna "Status" desta tabela e preencha fonte/URL.

## Nota
As imagens oficiais pertencem à Marvel/Disney. O dono do projeto confirmou que os termos permitem o uso. Os créditos aparecem no rodapé do site (bloco de créditos do Veredito).
