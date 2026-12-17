@AGENTS.md

# Notas específicas para Claude Code
- Todo o contexto, as regras e o backlog estão em `AGENTS.md` (importado acima). Contrato técnico detalhado: `avengers-doomsday/ARCHITECTURE.md`. Manifesto de imagens: `avengers-doomsday/IMAGES.md`.
- Subagentes que escrevem código devem usar o modelo Sonnet e receber prompts longos e técnicos (arquivos dos quais são donos, contrato de eventos, critérios de verificação). Subagentes em paralelo não podem tocar nos mesmos arquivos.
- Navegador: para ver a página use o servidor local (`npm run dev`) e capture screenshots; o navegador embutido do app é o padrão. Subagentes que compartilham o mesmo navegador atrapalham uns aos outros: prefira um Chromium headless próprio ou builds estáticos em porta própria.
- Antes de concluir: rodar `npx astro check`, o build com `BASE`, e a checagem de vazamento de spoilers descrita em `AGENTS.md`.
