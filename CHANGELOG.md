# Changelog

Todas as mudanças relevantes do **PFL (Pokémon Football League)** são registradas neste arquivo.

O projeto segue [Versionamento Semântico](https://semver.org/lang/pt-BR/) (`MAJOR.MINOR.PATCH`) sincronizado entre o `package.json` da raiz e os 6 workspaces do monorepo (`packages/data`, `packages/engine`, `packages/protocol`, `packages/sim`, `apps/client` e `apps/server`).

## [1.5.0] - 2026-12-18

### Adicionado
- **Animações dinâmicas nos momentos raros e polimento da UI** ([PR #21](https://github.com/lucvs07/PFL/pull/21), fecha `#19`, deploy GitHub Pages):
  - Espetáculo visual no `FieldScene` com hit-stop de 70 ms, partículas (confete, faíscas, poeira e estilhaços), zoom e inclinação no tackle, com limpeza de ciclo de vida e metade das partículas em dispositivos de toque.
  - Barras de stat no Pokédex animadas com `scaleX`, entrada escalonada da mão, carta jogada com FLIP (WAAPI) até o `RevealBanner` (preservando o lado pré-jogada em turnovers), piscar do placar e down/distância ao assentar e View Transition entre `HOME` e `BUILDER`.
  - Cobertura completa de `prefers-reduced-motion` e contraste WCAG AA preservado.
- **Documentação e especificações da Onda 1** ([PR #20](https://github.com/lucvs07/PFL/pull/20)):
  - Especificação 100% cliente de replay compartilhável e histórico local (`#13`), adendo de alinhamento do Draft Snake à `v1.4.0` (`#9`) e índice vivo em `docs/README.md`.

## [1.4.0] - 2026-10-14

### Adicionado
- **Acessibilidade WCAG AA e experiência mobile-first** ([PR #18](https://github.com/lucvs07/PFL/pull/18), deploy Render + GitHub Pages):
  - Alvos de toque com mínimo de 44 px e navegação completa por teclado (setas, `Home`, `End` e cartas com `aria-disabled` focáveis).
  - Banner global de conexão (`acordando`, `reconectando`, `pausada`) integrado ao ping em `GET /health`.
  - Layout CSS mobile-first em retrato e paisagem com tooltip por toque.

## [1.3.0] - 2026-10-14

### Adicionado
- **Animações dirigidas pelos eventos do motor** ([PR #17](https://github.com/lucvs07/PFL/pull/17), deploy GitHub Pages):
  - Coreografia por categoria de carta (`choreography.ts`) cobrindo corridas, passes, play-action, screen e blitz.
  - Efeitos visuais de efetividade de `4x` a `0x` no momento do `CLASH` e carimbo da leitura tática no banner de revelação.
  - Suporte completo a `prefers-reduced-motion`.

## [1.2.0] - 2026-10-14

### Adicionado
- **Motor de som e música em 8 bits** ([PR #15](https://github.com/lucvs07/PFL/pull/15)):
  - Síntese de áudio em código com Web Audio API (`apps/client/src/audio/`) e efeitos sonoros sincronizados à timeline da partida.
  - Faixas originais para menu e partida, jingles de vitória/derrota, controle global de volume persistido em `localStorage` e reprodução de áudio no replay.

## [1.1.0] - 2026-10-14

### Adicionado
- **Identidade visual, lobby e novo layout de partida** ([PR #8](https://github.com/lucvs07/PFL/pull/8), deploy Render + GitHub Pages):
  - Logo bola/Pokébola, sprite da bola, favicon e ícones da aplicação.
  - Pokédex com GIFs animados e fallback automático para PNG.
  - Lobby exibindo elenco e custo do adversário (`RoomPlayer` com `roster`, `lead` e `cost` no `@pfl/protocol`).
  - Novo layout de partida em grade e campo estilizado.

## [1.0.0] - 2026-10-12

### Adicionado
- **Primeira versão em produção** ([PR #7](https://github.com/lucvs07/PFL/pull/7)):
  - Configuração de `CORS_ORIGIN`, endpoint `GET /health` e ambiente Docker Compose (servidor + cliente).
  - Pipeline de CI no GitHub Actions com portão de balanceamento, configuração `render.yaml`, deploy do cliente no GitHub Pages e guia operacional em `docs/DEPLOY.md`.

## [0.3.0] - 2026-10-12

### Adicionado
- **Servidor autoritativo e cliente jogável** ([PR #5](https://github.com/lucvs07/PFL/pull/5) e [PR #6](https://github.com/lucvs07/PFL/pull/6)):
  - Servidor Node + Socket.IO (`apps/server`), protocolo compartilhado (`@pfl/protocol`) e ação `SET_DEPTH` no motor.
  - Cliente Vite + React 19 + Phaser 3 (`apps/client`) com sprites Gen 5 Black/White, campo vertical e 5 telas completas.

## [0.2.0] - 2026-10-11

### Adicionado
- **Simulador estatístico e portão de balanceamento** ([PR #4](https://github.com/lucvs07/PFL/pull/4)):
  - Pacote `@pfl/sim`, CLI `npm run sim` e portão determinístico `npm run test:gate`.
  - Catálogo completo com 85 cartas (60 de tipo, 20 de assinatura e cartas base) e 6 times sugeridos rebalanceados.

## [0.1.0] - 2026-10-11

### Adicionado
- **Fundação do monorepo e motor de regras** ([PR #1](https://github.com/lucvs07/PFL/pull/1)):
  - Estrutura de monorepo com npm workspaces, dados estáticos dos 151 Pokémon da 1ª geração (`@pfl/data`) e motor puro e determinístico (`@pfl/engine`) com 40 cartas iniciais, fadiga, máquina de estados e `replay`.
