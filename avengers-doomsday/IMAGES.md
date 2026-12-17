# Manifesto de imagens

Todas as imagens são **oficiais da Marvel Studios / Disney**, baixadas de `cdn.marvel.com` (a partir de marvel.com/movies/avengers-doomsday e dos artigos oficiais ligados a ela) e de `lumiere-a.akamaihd.net` (site oficial da Disney). O dono confirmou que os termos permitem o uso. Crédito exibido no Veredito.

| Arquivo | Resolução | Uso | Fonte | Spoiler |
|---|---|---|---|---|
| `public/images/hero/hero-vitral.jpg` | 2400×1029 | Fundo do hero, fundo recortado dos cards, faixa entre os atos 4 e 5 | https://lumiere-a.akamaihd.net/v1/images/pp_avengersdoomsday_marvel_banner_desktop_3c5198a2_fa1b616a.jpeg | não |
| `public/images/hero/hero-doom.jpg` | 2000×667 | Cena 06 da galeria, placa do ato 4, faixa entre os atos 1 e 2 | https://cdn.marvel.com/content/2x/avengersdoomsday_lob_mas_dsk_03.webp | não |
| `public/images/scenes/cena-01.webp` | 1396×784 | Cena 01 (incursão), placa do ato 1 | https://cdn.marvel.com/content/2x/avengers_doomsday_incursions.webp | não |
| `public/images/scenes/cena-02.webp` | 1560×876 | Cena 02 (Doom), placa do ato 2 | https://cdn.marvel.com/content/2x/avengers_doomsday_doom_card_russos.webp | não |
| `public/images/scenes/cena-03.webp` | 1560×876 | Cena 03 (Thor), placa do ato 3 (Elenco), faixa entre os atos 2 e 3 | https://cdn.marvel.com/content/2x/avengers_doomsday_thor.webp | não |
| `public/images/scenes/cena-04.webp` | 1560×876 | Cena 04 (grupo) | https://cdn.marvel.com/content/2x/avengers_doomsday_reed_shangchi_yelena_sam.webp | **sim** (`spoilerOnly`) |
| `public/images/scenes/cena-05.webp` | 1560×876 | Cena 05 (Thor e Steve Rogers) | https://cdn.marvel.com/content/2x/avengers_doomsday_steve_thor.webp | **sim** (`spoilerOnly`) |
| `public/images/acts/vitral-doom.jpg` | 1086×610 | Cena 07 (vitral), placa do ato 5, faixa entre os atos 3 e 4 | https://cdn.marvel.com/content/2x/infinity_vision_avengers_doomsday_card.webp | não |

> Além dos usos principais na tabela, as imagens oficiais não-spoiler (`cena-01.webp`, `cena-02.webp`, `cena-03.webp`, `hero-doom.jpg` e `hero-vitral.jpg`) também compõem recortes sutis de fundo dos cards por ato.

## Como trocar ou acrescentar uma imagem
1. Coloque o arquivo em `public/images/scenes/` (ou `hero/`, `acts/`), de preferência 16:9 e com pelo menos 1500 px de largura.
2. Em `src/data/review.ts`, ajuste `src` e `pos` (o `object-position`, para centralizar o assunto) da cena. O componente passa o caminho por `asset()`.
3. O quadro da galeria é 16:9 (`aspect-ratio` em `gallery.css`), então imagens 16:9 aparecem sem corte. O tratamento de cor é uniforme (`.scene__img` e pseudo-elementos de `.scene__media`).
4. Cenas com `spoilerOnly: true` só carregam o arquivo quando os spoilers são ligados; use nome neutro e legenda que não revele nada no modo `safe`.
5. Atualize esta tabela.

## Sem imagem oficial (não inventar)
Não encontramos stills oficiais das cenas do Ciclope, Magneto, Shang-Chi contra Gambit, luta final de Thor e despedida do Homem-Formiga. Essas cenas não têm quadro na galeria: nenhuma legenda descreve uma cena que a imagem não mostre.
