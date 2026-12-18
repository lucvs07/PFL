# Documentação do PFL (Pokémon Football League)

Índice vivo da documentação do repositório `/Volumes/workspace/PFL`.  
Novos documentos seguem `kebab-case` minúsculo sem acentos nem espaços, preservando `AUDIO.md`, `DEPLOY.md` e o histórico em `superpowers/`.

---

## Guias operacionais (raiz de `docs/`)

- [AUDIO.md](AUDIO.md): Arquitetura do motor de áudio 8-bit sintetizado (Web Audio), receitas, partituras e testes.
- [DEPLOY.md](DEPLOY.md): Guia de deploy em produção (Render + GitHub Pages), variáveis de ambiente, ordem de publicação e diagnóstico.

---

## Especificações de produto (`docs/specs/`)

- [2026-12-18-replay-compartilhavel-e-historico-spec.md](specs/2026-12-18-replay-compartilhavel-e-historico-spec.md): Issue [#13](https://github.com/lucvs07/PFL/issues/13): replay compartilhável 100% cliente (payload versionado compatível com `rhythm`, `#replay=` e código) e histórico local em `localStorage`.
- [2026-12-18-draft-alinhamento-v1-4-spec.md](specs/2026-12-18-draft-alinhamento-v1-4-spec.md): Issue [#9](https://github.com/lucvs07/PFL/issues/9): adendo de alinhamento do plano de Refatoração da Room + Draft snake frente à `v1.4.0`, `#16`, sons do Draft (`#10`), fluxo com `Designer Web` e recorte em PR 4A / PR 4B.

---

## Especificações visuais e de interação (`docs/design/`)

- [2026-12-18-replay-historico-ui.md](design/2026-12-18-replay-historico-ui.md): Issue [#13](https://github.com/lucvs07/PFL/issues/13): decisão visual do painel expansível "Histórico e replays" na `HomeScreen`, fluxo de importação/estados, cabeçalho da tela `REPLAY`, contraste AA e mobile `390×800`.
- [2026-12-18-draft-snake-ui.md](design/2026-12-18-draft-snake-ui.md): Issue [#9](https://github.com/lucvs07/PFL/issues/9): especificação visual do seletor de modo no Lobby, `DraftScreen` (desktop e abas mobile `390×800`), tela `BUILD` integrada aos Capitães/X-Factors (`#16`) e QA de acessibilidade (substitui a antiga Task 11 `/impeccable`).

---

## Pastas padronizadas (criadas sob demanda)

| Pasta | Finalidade | Padrão de nome |
| --- | --- | --- |
| `docs/specs/` | Especificações de produto e escopo | `YYYY-MM-DD-<tema>-spec.md` |
| `docs/planos/` | Planos de execução | `YYYY-MM-DD-<tema>-plano.md` |
| `docs/adr/` | Decisões arquiteturais numeradas | `NNNN-<decisao>.md` |
| `docs/pesquisa/` | Pesquisas técnicas com fontes e data | `YYYY-MM-DD-<tema>.md` |
| `docs/balanceamento/` | Relatórios e análises de simulação (`test:gate`) | `YYYY-MM-DD-<tema>.md` |
| `docs/design/` | Auditorias e especificações de UI/UX | `YYYY-MM-DD-<tema>.md` |
| `docs/guias/` | Guias operacionais vivos | `<tema>.md` |

---

## Histórico preservado (`docs/superpowers/`)

Documentos originais de design e planos mantidos intactos para rastreabilidade. Em caso de atualização posterior, verifique sempre `docs/specs/` acima.

### Specs (`docs/superpowers/specs/`)

- [2026-10-10-pfl-core-design.md](superpowers/specs/2026-10-10-pfl-core-design.md): Design do núcleo do PFL (7v7, cartas, teto salarial, resolução e roadmap).
- [2026-10-12-infra-docker-ci-deploy-design.md](superpowers/specs/2026-10-12-infra-docker-ci-deploy-design.md): Infraestrutura Docker, CI e deploy (Render + GitHub Pages).
- [2026-10-12-pfl-proximos-passos-issues.md](superpowers/specs/2026-10-12-pfl-proximos-passos-issues.md): Diagnóstico pós-PR #8, épico D (Experiência) e spec original do Draft snake.
- [2026-10-13-a11y-e-celular-design.md](superpowers/specs/2026-10-13-a11y-e-celular-design.md): Design de acessibilidade WCAG AA e layout mobile-first (`v1.4.0`).
- [2026-10-13-a11y-e-celular-verificacao.md](superpowers/specs/2026-10-13-a11y-e-celular-verificacao.md): Relatório de verificação de acessibilidade e celular.
- [2026-10-13-animacoes-motor-design.md](superpowers/specs/2026-10-13-animacoes-motor-design.md): Design das animações dirigidas pelos eventos do motor (`v1.3.0`).
- [2026-10-13-som-e-musica-8bit-design.md](superpowers/specs/2026-10-13-som-e-musica-8bit-design.md): Design do motor de som e música 8-bit (`v1.2.0`).
- [2026-10-14-animacoes-dinamicas-design.md](superpowers/specs/2026-10-14-animacoes-dinamicas-design.md): Design das animações dinâmicas (issue [#19](https://github.com/lucvs07/PFL/issues/19)).
- [2026-10-14-ritmo-pulse-xfactor-regras-design.md](superpowers/specs/2026-10-14-ritmo-pulse-xfactor-regras-design.md): Design de regras de Battle Rhythm, Stadium Pulse e Ace X-Factors (issue [#16](https://github.com/lucvs07/PFL/issues/16), Parte 1).
- [2026-10-14-ritmo-pulse-xfactor-apresentacao-design.md](superpowers/specs/2026-10-14-ritmo-pulse-xfactor-apresentacao-design.md): Design de apresentação de Battle Rhythm, Stadium Pulse e Ace X-Factors (issue [#16](https://github.com/lucvs07/PFL/issues/16), Parte 2).

### Planos (`docs/superpowers/plans/`)

- [2026-10-10-pfl-contracts.md](superpowers/plans/2026-10-10-pfl-contracts.md): Contratos entre engine, protocolo, servidor e cliente.
- [2026-10-10-pfl-plan-1-engine.md](superpowers/plans/2026-10-10-pfl-plan-1-engine.md): Plano 1: motor determinístico (`packages/engine`).
- [2026-10-10-pfl-plan-2-sim.md](superpowers/plans/2026-10-10-pfl-plan-2-sim.md): Plano 2: simulador estatístico e portão (`packages/sim`).
- [2026-10-10-pfl-plan-3-server.md](superpowers/plans/2026-10-10-pfl-plan-3-server.md): Plano 3: servidor autoritativo (`apps/server`).
- [2026-10-10-pfl-plan-4-client.md](superpowers/plans/2026-10-10-pfl-plan-4-client.md): Plano 4: cliente React + Phaser (`apps/client`).
- [2026-10-12-draft-snake-room-refactor.md](superpowers/plans/2026-10-12-draft-snake-room-refactor.md): Plano original da issue [#9](https://github.com/lucvs07/PFL/issues/9) (ler junto do [adendo de alinhamento v1.4.0](specs/2026-12-18-draft-alinhamento-v1-4-spec.md)).
- [2026-10-12-infra-docker-ci-deploy.md](superpowers/plans/2026-10-12-infra-docker-ci-deploy.md): Plano de Docker, CI e deploy.
- [2026-10-13-a11y-e-celular.md](superpowers/plans/2026-10-13-a11y-e-celular.md): Plano de acessibilidade e celular.
- [2026-10-13-animacoes-motor.md](superpowers/plans/2026-10-13-animacoes-motor.md): Plano de animações dirigidas pelo motor.
- [2026-10-13-som-e-musica-8bit.md](superpowers/plans/2026-10-13-som-e-musica-8bit.md): Plano de som e música 8-bit.
- [2026-10-14-animacoes-dinamicas.md](superpowers/plans/2026-10-14-animacoes-dinamicas.md): Plano da issue [#19](https://github.com/lucvs07/PFL/issues/19) (animações dinâmicas).
- [2026-10-14-ritmo-pulse-xfactor-regras.md](superpowers/plans/2026-10-14-ritmo-pulse-xfactor-regras.md): Plano da issue [#16](https://github.com/lucvs07/PFL/issues/16) Parte 1 (regras).
- [2026-10-14-ritmo-pulse-xfactor-apresentacao.md](superpowers/plans/2026-10-14-ritmo-pulse-xfactor-apresentacao.md): Plano da issue [#16](https://github.com/lucvs07/PFL/issues/16) Parte 2 (apresentação).
