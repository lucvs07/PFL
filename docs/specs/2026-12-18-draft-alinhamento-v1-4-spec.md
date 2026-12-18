# Adendo de alinhamento: Refatoração da Room e Draft snake frente à v1.4.0 (issue #9)

> **Data:** 2026-12-18  
> **Issue:** [#9](https://github.com/lucvs07/PFL/issues/9) (atribuída a `@lucvs07`, não iniciada)  
> **Base original preservada:** [`docs/superpowers/specs/2026-10-12-pfl-proximos-passos-issues.md`](../superpowers/specs/2026-10-12-pfl-proximos-passos-issues.md) e [`docs/superpowers/plans/2026-10-12-draft-snake-room-refactor.md`](../superpowers/plans/2026-10-12-draft-snake-room-refactor.md)  
> **Base atual do código:** `main` em `v1.4.0` (com dependências explícitas sobre a Onda 1B / issue [#16](https://github.com/lucvs07/PFL/issues/16))

---

## 1. Objetivo

Registrar todas as derivas surgidas entre 2026-10-12 (data do plano original da issue #9) e a `v1.4.0` (incluindo os PRs #8, #15, #17, #18 e a entrada iminente da issue #16), definindo ajustes obrigatórios de contrato, cliente, áudio, design e recorte de entrega em dois PRs (**PR 4A** e **PR 4B**) antes do início da codificação na Onda 4.

Os documentos originais em `docs/superpowers/` permanecem intactos como histórico; em caso de conflito entre o plano de 2026-10-12 e este adendo, **prevalece este adendo**.

## 2. Contexto e escopo do adendo

Entre o plano original da #9 e a `v1.4.0`, o repositório recebeu quatro entregas relevantes:
- `v1.1.0` (PR #8): `RoomPlayer` ganhou `roster`, `lead` e `cost` no protocolo e no lobby.
- `v1.2.0` (PR #15 / issue #10): motor de áudio 8-bit (`AudioControl`, `useGameAudio`, `docs/AUDIO.md`), deixando pendentes os sons do Draft.
- `v1.3.0` (PR #17): coreografia de animações no campo.
- `v1.4.0` (PR #18): acessibilidade WCAG AA, layout mobile-first (`390×800`), `useArrowNav`, `tapAction`, `ConnectionBanner` e `useConnectionState`.
- Onda 1B (issue #16 Parte 1, executada antes da Onda 4): adiciona `Team.captains` e atualiza `normalizeTeam(team)` no servidor.

**Fora de escopo deste adendo:** alterar regras de jogo já fechadas do Draft (pool exclusivo, 34 picks em snake, teto de 120 pontos com reserva conjunta, 30 s por pick, fase `BUILD` de 3 min, máximo 1 lendário). Todas essas regras permanecem exatamente como definidas na spec original.

---

## 3. Alinhamentos obrigatórios

### 3.1 `LobbyEntry` e `RoomPlayer` (`roster`, `lead`, `cost`) na Etapa 1 (Tasks 2 e 3)

**Deriva encontrada:** na Task 2 do plano original, `LobbyEntry` e o mapeamento de `Room.stateFor()` omitem os campos `roster`, `lead` e `cost` adicionados a `RoomPlayer` no PR #8 (`v1.1.0`) e hoje preenchidos em `apps/server/src/room.ts` (`leadSpecies`, `teamCost`).

**Regra de alinhamento:**
- `Lobby` (`apps/server/src/lobby.ts`) e `Room.stateFor()` (`apps/server/src/room.ts`) devem continuar preenchendo `RoomPlayer` exatamente como na `v1.4.0`:
  - `roster`: `entry.team ? [...entry.team.roster] : []`
  - `lead`: `leadSpecies(entry.team)`
  - `cost`: `entry.team ? teamCost(entry.team) : null`
- **Regra de ouro mantida na Etapa 1:** `apps/server/test/room.test.ts`, `match-session.test.ts`, `match-session-retry.test.ts` e `integration.test.ts` devem passar **sem nenhuma alteração** após a extração de `SeatRegistry`, `Lobby` e `RoomPhase`. Se algum teste existente quebrar, a refatoração precisa ser corrigida antes de avançar para a Etapa 2.

### 3.2 Preservação de `Team.captains` em `normalizeTeam` e na fase `BUILD` (integração com #16)

**Deriva encontrada:** a issue #16 (Parte 1, Onda 1B) adiciona `captains?: Captains` ao tipo `Team` e corrige `normalizeTeam(team)` em `apps/server/src/room.ts` para não descartar capitães. O plano original da #9 move `normalizeTeam` para `apps/server/src/lobby.ts` copiando apenas os 7 campos antigos.

**Regra de alinhamento:**
- Ao mover `normalizeTeam(team)` para `apps/server/src/lobby.ts` (Task 2), preservar integralmente o campo opcional `captains` (`offense` e `defense`, quando presentes), sem copiar propriedades desconhecidas.
- Incluir teste unitário em `apps/server/test/lobby.test.ts` confirmando que `Lobby.submit` preserva `team.captains` após normalização.
- **Na fase `BUILD` (Tasks 5, 8 e 14):**
  - O servidor continua travando o elenco nos 17 Pokémon draftados (`ROSTER_NOT_DRAFTED`), mas permite ao jogador definir ou alterar `captains` dentro do `BuilderScreen` em modo `BUILD` (reaproveitando o seletor de capitães da #16 Parte 2), validado por `validateTeam` (`CAPTAIN_NOT_IN_ROSTER` e `XFACTOR_POSITION_MISMATCH`).
  - `suggestBuild` (Task 5) gera time válido compatível com `Team` (com `captains` opcional; caso omitido na sugestão inicial, o time sugerido continua válido para entrar na partida se o prazo de 3 min expirar).

### 3.3 Integração no cliente com a `v1.4.0` (áudio, conexão, roteamento, mobile e a11y)

**Deriva encontrada:** o plano original (Tasks 12 a 15) foi escrito antes de `AudioControl`, `useGameAudio`, `ConnectionBanner`, `useConnectionState`, `useArrowNav`, `tapAction` e das suítes `contrast.test.ts` e `mobile-first.test.ts`.

**Regras de alinhamento:**
1. **`App.tsx` e `screenFor` (`apps/client/src/app/screen.ts`):**
   - Preservar `AudioControl`, `ConnectionBanner`, `useConnectionState` e `useGameAudio` no topo do `App.tsx`.
   - Ao adicionar `'DRAFT' | 'BUILD'` ao tipo `Screen`, preservar `LocalScreen` existente (incluindo `'REPLAY'` caso a Onda 3 já esteja na `main`).
2. **Banner de conexão (`apps/client/src/net/connectionState.ts`):**
   - Estender o estado `paused` para também reconhecer desconexão do adversário quando `room.status` for `'DRAFTING'` ou `'BUILDING'` (hoje só verifica `'PAUSED'` e `'IN_MATCH'`), exibindo aviso claro de pausa/tolerância de 60 s.
3. **Contrato mobile-first (`390×800`, retrato e paisagem):**
   - Sem rolagem horizontal em nenhuma tela do fluxo (`LobbyScreen` com seletor de modo, `DraftScreen`, `BuilderScreen` em modo `BUILD`).
   - Em `390 px`, a `DraftScreen` usa abas **`Pool | Meu time | Adversário`** com barra fixa no topo exibindo vez, barra de tempo e orçamento (livre + reserva).
   - Alvos de toque >= 44 px em todos os botões, abas, filtros e itens da grade; interação por toque usando `tapAction` (`apps/client/src/components/tapAction.ts`) onde houver detalhe/tooltip.
   - Cobrir as novas folhas de estilo e telas na suíte `apps/client/test/mobile-first.test.ts`.
4. **Contrato de acessibilidade (WCAG AA):**
   - Navegação por teclado na grade do pool e nas abas usando `useArrowNav` (`apps/client/src/app/useArrowNav.ts`), com `Enter`/`Espaço` para selecionar e foco visível.
   - Estados de espécie (disponível, minha, adversário, bloqueada) e indicador de vez/tempo sempre acompanhados de texto e forma/ícone, nunca apenas cor.
   - Anúncios de mudança de vez, pick realizado e pick automático via região `aria-live="polite"`.
   - Contraste mínimo AA validado em `apps/client/test/contrast.test.ts` para todos os novos tokens/estados.
   - `prefers-reduced-motion` respeitado na animação de pick (troca instantânea quando ativo).

### 3.4 Sons do Draft (pendência da issue #10) e atualização de `docs/AUDIO.md`

**Deriva encontrada:** a issue fechada #10 (`v1.2.0`) registrou os sons do Draft como pendência para entrar junto da #9, mas o plano original apenas citava o som de passagem sem especificar cues nem integração com `useGameAudio`.

**Regra de alinhamento:**
- Implementar dois efeitos curtos sintetizados em Web Audio (`apps/client/src/audio/recipes.ts`, `cues.ts`, `gameAudio.ts` e `useGameAudio.ts`), sem arquivos externos de áudio:
  1. **Som de pick (`draft-pick`):** toca uma vez quando `draft.last` muda (pick manual ou automático), distinto dos sons de erro.
  2. **Som de sua vez (`draft-turn`):** toca uma vez quando o turno passa a ser do jogador local (`draft.turn === room.you` em novo `turnId`), sem repetir em re-renderizações.
- **Música de fundo:** `musicForScreen(screen)` mantém a faixa `menu` durante `DRAFT` e `BUILD`.
- **Regras herdadas:** respeitar gesto inicial do usuário, controles de volume/mudo em `pfl.audio.v1` e funcionamento completo sem áudio.
- **Documentação:** atualizar `docs/AUDIO.md` listando os novos cues do Draft.

### 3.5 Substituição da Task 11 (`/impeccable`) pelo fluxo do time (`Designer Web`)

**Deriva encontrada:** a Task 11 do plano original instruía rodar `/impeccable init`, `/impeccable document` e `/impeccable shape` criando `apps/client/PRODUCT.md` e `apps/client/DESIGN.md`, e a Task 15 referenciava revisões via `/impeccable`.

**Regra de alinhamento:**
- **Não executar `/impeccable`** e **não criar** `apps/client/PRODUCT.md` nem `apps/client/DESIGN.md`.
- Substituir a Task 11 por uma especificação visual e de interação produzida pelo **`Designer Web`** em `docs/design/YYYY-MM-DD-draft-snake-ui.md` antes do início do PR 4B, tomando como autoridade:
  - `apps/client/src/styles/tokens.css` (sistema visual GBC ativo);
  - `docs/superpowers/specs/2026-10-13-a11y-e-celular-design.md` (contrato mobile/a11y);
  - Seção "Direção de interface do Draft" em `docs/superpowers/specs/2026-10-12-pfl-proximos-passos-issues.md`.
- Substituir a Task 15 por revisão conjunta de QA visual/a11y (`Designer Web` + `Revisor de Código`) em desktop e `390×800` (retrato e paisagem), incluindo `prefers-reduced-motion`.

### 3.6 Recorte de entrega em 2 PRs (PR 4A e PR 4B)

Para reduzir risco de conflito, isolar a mudança de protocolo e garantir ordem segura de deploy, a issue #9 será entregue em **dois PRs sequenciais**:

| PR | Etapas do plano original | Camadas tocadas | Portões e deploy |
| --- | --- | --- | --- |
| **PR 4A** | **Etapas 1 a 3** (Tasks 1 a 10): `SeatRegistry`, `Lobby`, `RoomPhase`, `Room`, `draft.ts`, `suggestBuild`, `@pfl/protocol`, `DraftSession`, `BuildSession`, integração Socket.IO | `packages/engine`, `packages/protocol`, `apps/server` | `npm run typecheck`, `npm test`, `npm run build:client` (compatibilidade de tipos). **Deploy obrigatório: Render antes do GitHub Pages** (altera `@pfl/protocol`). |
| **PR 4B** | **Etapas 4 a 5** (Task 11 substituída pelo `Designer Web`, Tasks 12 a 18): cliente Draft/Build, sons do Draft, `docs/AUDIO.md`, bot de draft e relatório de equilíbrio | `apps/client`, `packages/sim`, `docs/` | `npm run typecheck`, `npm test`, `npm run build:client`, `npm run sim`, **`npm run test:gate`**, revisão visual/a11y (`Designer Web`) e QA (`Revisor de Código`). **Deploy: GitHub Pages** (servidor já atualizado pelo PR 4A). |

**Compatibilidade entre PR 4A e PR 4B:**
- Após o merge e deploy do PR 4A no Render, o modo padrão das salas continua sendo `PREBUILT`. Clientes ainda na versão anterior ignoram campos adicionais em `room:state` (`mode`) e seguem jogando normalmente até o PR 4B subir no GitHub Pages.

---

## 4. Critérios de aceite objetivos do alinhamento

1. **Etapa 1 intacta (PR 4A):** os testes pré-existentes de `apps/server` passam sem edição, e `room:state` mantém `roster`, `lead` e `cost` preenchidos em `RoomPlayer`.
2. **Integração com #16 (PR 4A e PR 4B):** `normalizeTeam` em `apps/server/src/lobby.ts` preserva `team.captains`; na fase `BUILD`, capitães válidos do elenco draftado são aceitos e capitães fora do elenco ou em posição incompatível são rejeitados.
3. **Conexão e telas (PR 4B):** `ConnectionBanner` exibe estado `paused` quando o adversário desconecta durante `DRAFTING` ou `BUILDING`; `screenFor` roteia `DRAFT` e `BUILD` sem quebrar `HOME`, `BUILDER` ou `REPLAY`.
4. **Áudio do Draft (PR 4B):** cues `draft-pick` e `draft-turn` implementados em Web Audio com testes unitários, `musicForScreen` mantendo `menu` em `DRAFT`/`BUILD` e `docs/AUDIO.md` atualizado.
5. **Mobile e a11y (PR 4B):** `DraftScreen` e `BuilderScreen` (modo `BUILD`) utilizam `useArrowNav` e `tapAction`, mantêm alvos >= 44 px, sem rolagem horizontal em `390×800` e passam em `contrast.test.ts` e `mobile-first.test.ts`.
6. **Fluxo de design (PR 4B):** spec visual entregue em `docs/design/` pelo `Designer Web`; nenhum arquivo `apps/client/PRODUCT.md` ou `apps/client/DESIGN.md` criado.
7. **Equilíbrio do Draft (PR 4B):** bot de draft e simulação da Etapa 5 executados pelo `Balanceador PFL`, com `npm run test:gate` verde.

## 5. Casos de borda críticos

- **Desconexão de um jogador durante `DRAFTING`:** a sala não pausa o cronômetro global, `ConnectionBanner` alerta o jogador conectado sobre a desconexão do adversário, e após 60 s de ausência o servidor aplica pick automático imediato nas vezes do ausente.
- **Desconexão de ambos os jogadores durante `DRAFTING` ou `BUILDING`:** a sala entra em `PAUSED`, congela os timers de pick/build e as tolerâncias de reconexão, e retoma exatamente do ponto pausado quando um dos dois reconecta.
- **Tentativa de trocar elenco no `BUILD` (ou enviar capitão fora dos 17 draftados):** servidor responde com erro (`ROSTER_NOT_DRAFTED` ou `CAPTAIN_NOT_IN_ROSTER`) e mantém o jogador como não pronto.
- **Troca de modo no lobby após "pronto":** `room:mode` é rejeitado se qualquer jogador já marcou "pronto" ou se não vier do anfitrião.
- **Reconexão sem interação prévia de áudio:** navegador bloqueia som até o primeiro clique/toque; `draft-turn` e `draft-pick` não lançam erro e passam a tocar normalmente após o primeiro gesto.

## 6. Pendências abertas

- **Pré-requisito de entrada da Onda 4:** aguardar merge da Onda 1B (`#16` Parte 1) para iniciar o PR 4A, evitando conflito direto em `packages/protocol/src/messages.ts`, `apps/server/src/room.ts`, `parse.ts`, `server.ts` e `match-session.ts`.
- **Design da Etapa 4 (`Designer Web`):** produzir `docs/design/YYYY-MM-DD-draft-snake-ui.md` antes de iniciar o código do PR 4B.
