# Especificação visual e de interação: Draft Snake, Lobby de modo e tela BUILD (issue #9)

> **Data:** 2026-12-18  
> **Autoria:** `Designer Web` (substitui integralmente a antiga Task 11 `/impeccable` do plano original)  
> **Issue:** [#9](https://github.com/lucvs07/PFL/issues/9) (Onda 4 — PR 4B cliente)  
> **Specs de referência:** [`docs/specs/2026-12-18-draft-alinhamento-v1-4-spec.md`](../specs/2026-12-18-draft-alinhamento-v1-4-spec.md), [`docs/superpowers/specs/2026-10-12-pfl-proximos-passos-issues.md`](../superpowers/specs/2026-10-12-pfl-proximos-passos-issues.md) (§ "Direção de interface do Draft"), [`docs/superpowers/specs/2026-10-13-a11y-e-celular-design.md`](../superpowers/specs/2026-10-13-a11y-e-celular-design.md) e [`docs/superpowers/specs/2026-10-14-ritmo-pulse-xfactor-apresentacao-design.md`](../superpowers/specs/2026-10-14-ritmo-pulse-xfactor-apresentacao-design.md) (§13 Capitães)  
> **Autoridade visual:** [`apps/client/src/styles/tokens.css`](../../apps/client/src/styles/tokens.css) (não criar `apps/client/PRODUCT.md` nem `DESIGN.md`).

---

## 1. Princípios de interface (*Operate* + GBC)

O Draft e o `BUILD` são telas de **decisão rápida sob relógio** (30 s por pick no Draft; 3 min no `BUILD`). Leitura imediata, previsibilidade e prevenção de clique acidental vencem ornamento:
- **Sistema herdado:** paleta `--gbc-*` de `tokens.css`, `Press Start 2P` em títulos/números/botões, `Pixelify Sans` no corpo (>= 14 px), caixas `.panel` com borda 3–4 px e sombra dura sem blur, `steps()` nas animações, sem travessão nem emoji na UI.
- **Componentes reutilizados:** `Sprite`, `TypeBadge`, `Stars`, `StatBars`, `CapBar`, `DepthChartEditor`, `DeckEditor`, `CaptainsEditor` (`#16` Parte 2), `ConnectionBanner` e `AudioControl`.
- **Nunca só cor:** vez, urgência de relógio, estado de espécie (disponível / meu / adversário / bloqueado) e modo da sala sempre combinam **texto + forma/ícone + cor**.

---

## 2. Seleção de modo no `LobbyScreen` (`Livre` vs `Draft`)

Inserida como uma faixa compacta (`.lobby-mode`) no topo do painel principal (entre `.lobby-players` e `.lobby-pick`, ou no cabeçalho `.lobby-header` abaixo do código da sala):

```text
Desktop (>= 721 px)
+-----------------------------------------------------------------------+
| MODO DA PARTIDA                                                       |
| [ (●) Livre — Times prontos ]   [ ( ) Draft — Snake 34 picks ]        |
| (Somente o anfitrião escolhe antes de alguém marcar "Estou pronto".)  |
+-----------------------------------------------------------------------+
```

- **Anfitrião (Jogador A, enquanto ninguém marcou pronto):** grupo de 2 botões/radios (`role="radiogroup"`, `aria-label="Modo da partida"`, navegação por `useArrowNav`), alvos >= `44px`:
  - **Livre** (`PREBUILT`): `"Cada jogador traz um time pronto ou sugerido."`
  - **Draft** (`DRAFT`): `"34 picks alternados em cobra (17 por time, teto 120 pt) + 3 min de montagem."`
- **Bloqueio após pronto ou para o convidado (Jogador B):**
  - Para o convidado: exibe badge/caixa somente leitura (`Modo: Livre` ou `Modo: Draft snake`) com nota `"O anfitrião define o modo da sala."`
  - Quando qualquer jogador marca `"Estou pronto"`: opções ficam `aria-disabled="true"` com nota `"Cancele o pronto para trocar o modo."`
- **Efeito no restante do `LobbyScreen`:**
  - Em `mode === 'PREBUILT'` (`Livre`): layout atual preservado 100%, incluindo `RoomPlayer.roster`, `lead` e `cost`.
  - Em `mode === 'DRAFT'` (`Draft`): oculta a lista `.team-options` e o botão `"Enviar time"`. No lugar, exibe um card resumo das regras do Draft (17 Pokémon exclusivos, teto 120 pt com reserva, máx. 1 lendário, 30 s por pick, 3 min de `BUILD`) e o botão primário `"Estou pronto"` / `"Cancelar pronto"`. Os cards de jogador mostram apenas conexão e status `PRONTO!` / `não está pronto`.

---

## 3. Tela de Draft Snake (`DraftScreen`)

`<main className="screen draft screen-enter">`

### 3.1 Barra fixa superior (`draft-hud`)

Fixa no topo abaixo da `.top-stack` (`ConnectionBanner`), respeitando `env(safe-area-inset-*)`:
1. **Indicador de vez e pick:**
   - Sua vez: tarja de destaque (`background: var(--gbc-yellow)`, `color: var(--gbc-ink)`, borda `3px solid var(--gbc-ink)`) com texto **`SUA VEZ · Pick {n} de 34`**.
   - Vez do adversário: fundo `--gbc-panel`, texto `--gbc-ink`, borda `2px solid var(--gbc-muted)` com **`Vez do adversário · Pick {n} de 34`**.
   - **Mini trilha snake (próximos 4 picks):** chips curtos indicando a virada da cobra (ex.: `Você → Adv → Adv → Você`), ajudando a planejar escolhas duplas sem ocupar mais de uma linha.
2. **Relógio (barra + segundos):**
   - `role="progressbar"` (`aria-label="Tempo restante do pick"`, `aria-valuemin={0}`, `aria-valuemax={30}`, `aria-valuenow={seconds}`) + número em `Press Start 2P` (`18s`).
   - **Normal (`> 5 s`):** preenchimento `--gbc-blue` (ou `--gbc-green-1`).
   - **Urgente (`<= 5 s`):** preenchimento `--gbc-red` **com listras diagonais duras** (`repeating-linear-gradient` de `--gbc-red` e `--gbc-ink`), garantindo leitura sem depender só de cor.
3. **Orçamento e lendário:**
   - Texto objetivo: **`Livre {livre} pt`** + detalhe secundário **`(reserva {reserva} pt · teto 120)`** + indicador **`Lendário: 0/1`** (ou **`1/1`** com borda sólida quando já utilizado).

### 3.2 Layout Desktop (`>= 1041 px`)

```text
+-----------------------------------------------------------------------------+
| [SUA VEZ · Pick 5/34] [Você→Adv→Adv→Você] [██████░░░░ 18s] Livre 41 (res 11)|
+----------------------------------------------+------------------------------+
| FILTROS: [Buscar nome...] [Tipo ▾] [Custo ▾] | SEU TIME (2/17) | ADV (2/17) |
|          [Aptidão ▾] [Limpar]                |  1 Snorlax  12  | 1 Pidgeot 9|
|----------------------------------------------|  2 Abra      6  | 2 Onix    7|
| GRADE DO POOL (4–5 colunas, scroll interno)  |  ...            | ...        |
| [Pikachu 8pt] [MEU Snorlax] [ADV Pidgeot]    |                 |            |
| [Mewtwo BLOQ] [Gengar 11pt] [Lapras 10pt]    | Vagas: 15       | Vagas: 15  |
|----------------------------------------------|------------------------------|
| DETALHE DA ESPÉCIE SELECIONADA               | ÚLTIMO PICK                  |
| [Sprite 64] #094 Gengar · Fantasma/Venenoso  | Adversário escolheu Pidgeot  |
| [StatBars]  Aptidão: WR, CB · Custo: 11 pt   | (ou "Escolhido auto.")       |
|                         [ Escolher Gengar ]  |                              |
+----------------------------------------------+------------------------------+
```

- **Faixa intermediária (`721–1040 px`):** 2 colunas proporcionais (Pool + detalhe à esquerda; painel de elencos empilhado em abas `Meu time | Adversário` à direita).

### 3.3 Layout Mobile (`390×800` retrato e `~800×390` paisagem)

**Retrato (`390×800`, base mobile-first, zero scroll horizontal):**
```text
+-----------------------------------+
| SUA VEZ · Pick 5/34    [██░░ 18s] |  <- draft-hud fixo no topo
| Livre 41 pt (res 11) · Lend. 0/1  |
+-----------------------------------+
| [ Pool ] [ Meu (2) ] [ Adv (2) ]  |  <- abas >= 44px (useArrowNav)
+-----------------------------------+
| [Buscar nome...]                  |
| [Tipo ▾] [Custo ▾] [Aptidão ▾]    |
+-----------------------------------+
| [Sprite]     [Sprite]    [Sprite] |  <- grade 3 colunas (alvo >= 44px)
| Pikachu      Snorlax     Mewtwo   |
| 8pt          [MEU]       [Custo]  |
+-----------------------------------+
| (Ao tocar: folha fixa no rodapé   |
|  com stats + [Escolher Pikachu])  |
+-----------------------------------+
```

**Paisagem móvel (`(orientation: landscape) and (max-height: 500px)`):**
- `draft-hud` compactado em 1 linha fina (sem mini trilha snake, mantendo vez + segundos + livre/reserva).
- Pool (esquerda) e painel de detalhe/confirmar (direita) lado a lado para evitar que o botão `"Escolher"` fique fora da tela.

### 3.4 Estados da espécie na grade e escolha em 2 passos

| Estado | Marcação visual (forma + texto + cor) | Interação |
| --- | --- | --- |
| **Disponível** | Fundo `--gbc-paper`, borda `2px solid var(--gbc-ink)`, sprite colorido, nome + `TypeBadge` + `{n}pt` | Clique/toque 1 seleciona e mostra detalhe; botão `"Escolher {espécie}"` confirma |
| **Escolhida por mim** | Fundo `--gbc-panel`, borda `3px solid var(--gbc-blue)`, badge `✓ MEU` (`--gbc-blue` / `--gbc-paper`) | Focável para leitura; botão de detalhe desabilitado (`"Já está no seu elenco"`) |
| **Escolhida pelo adversário** | Fundo `--gbc-panel`, borda tracejada `--gbc-red-text`, badge `✖ ADV` (`--gbc-red-text` / `--gbc-paper`), nome tachado | Focável para leitura; botão desabilitado (`"Escolhido pelo adversário"`) |
| **Bloqueada (orçamento/lendário)** | `aria-disabled="true"`, `grayscale(1)` no sprite, borda `2px dashed var(--gbc-muted)`, badge `Custo` ou `Lendário` | **Continua focável e clicável** para inspecionar detalhe; botão desabilitado exibe motivo explícito (`"Passa do orçamento livre (falta X pt)"` ou `"Você já escolheu um lendário"`) |

- **Toque (`(hover: none)` via `tapAction`):** tocar numa espécie abre a folha fixa de detalhe no rodapé (mesmo padrão da folha de `.card-tooltip` em `ui.css`, `max-height: 60dvh`, `overflow-y: auto`, respeitando `env(safe-area-inset-*)`) com `Sprite`, `TypeBadge`, `StatBars`, aptidões e os botões `"Escolher {espécie}"` (`.btn.btn-primary`) + `"Fechar"` (`.btn`). Na vez do adversário, o CTA é substituído por texto `"Aguardando a vez do adversário..."`.
- **Prevenção de duplo envio:** ao clicar `"Escolher"`, desabilita o botão até o próximo `draft:state` (ou erro do servidor).

### 3.5 Estados obrigatórios do Draft

1. **Aguardando sincronização inicial:** painel central `"Sincronizando draft..."`.
2. **Sua vez vs. Vez do adversário:** grade e filtros permanecem 100% utilizáveis durante a vez do adversário para planejamento.
3. **Desconexão / Pausa (`ConnectionBanner`):**
   - Adversário desconectado durante `DRAFTING`: `ConnectionBanner` entra em estado `paused` informando ausência e contagem da tolerância de 60 s (após 60 s o servidor passa a fazer pick automático imediato nas vezes do ausente).
   - Ambos desconectados: sala pausada, relógio congelado visualmente (`--` ou badge `"Pausado"`).
4. **Timeout / pick automático:** quando `draft.last` vier de `AUTO_PICK`, exibir rótulo `"Escolhido automaticamente: {espécie}"` no card do último pick, badge `Auto` na lista do elenco e anúncio em `aria-live="polite"`.
5. **Pick recusado pelo servidor:** erro inline (`role="alert"`, `--gbc-red-text`) acima do detalhe (ex.: `"Esta espécie acabou de ser escolhida. Escolha outra."`), mantendo o foco na grade sem resetar filtros.
6. **Filtro sem resultado:** caixa tracejada `"Nenhum Pokémon encontrado com estes filtros."` + botão `"Limpar filtros"` (>= `44px`).
7. **Fim do Draft (`34/34`):** transição direta para `BUILD` com `.screen-enter`.

---

## 4. Tela `BUILD` (`BuilderScreen` em modo `BUILD`)

Após o 34º pick, `build:start` entrega `{ deadline, roster, suggested }` e abre o `BuilderScreen` em modo `BUILD`:

```text
Desktop (>= 721 px)
+-----------------------------------------------------------------------------+
| MONTAGEM DO TIME DRAFTADO       [████████░░ 02:45]    Adversário: montando  |
| Elenco travado nos 17 Pokémon draftados · Time válido · [ Confirmar time ]  |
+-----------------------------------------------------------------------------+
| [ Depth chart ]   [ Capitães (0/2) ]   [ Deck ]   [ Elenco (17) ]           |
+-----------------------------------------------------------------------------+
| (Conteúdo da aba ativa: DepthChartEditor / CaptainsEditor / DeckEditor /    |
|  grade somente leitura dos 17 draftados)                                    |
+-----------------------------------------------------------------------------+
```

**Regras visuais e de interação do modo `BUILD`:**
- **Cabeçalho dedicado (`build-header`):** substitui o cabeçalho de persistência (`Voltar`, `Times salvos`, `Novo`, `Salvar`, `Código`) por:
  - Título `"Montagem do time"` + subtítulo `"Elenco travado nos 17 Pokémon draftados."`
  - Relógio regressivo de 3 min (barra + `MM:SS`; padrão listrado + `--gbc-red` nos últimos 30 s).
  - Status do adversário (`"Adversário montando..."` ou badge `✓ ADVERSÁRIO PRONTO`).
  - Ação primária: `"Confirmar time"` (`.btn.btn-primary`, desabilitado se `draftErrors.length > 0`) / `"Cancelar pronto"` após confirmar.
  - Nota auxiliar: `"Se o tempo acabar, entra a última configuração válida salva."`
- **Abas em `BUILD` (`useArrowNav`, alvos >= `44px`, com quebra limpa em 390 px):**
  1. **`Depth chart` (aba inicial):** `DepthChartEditor` operando exclusivamente sobre os 17 Pokémon draftados (pré-preenchido por `suggested`).
  2. **`Capitães` (integração `#16` Parte 2):** reutiliza `CaptainsEditor` (`screens/builder/CaptainsEditor.tsx`) com as duas colunas no desktop (`Capitão do ataque` | `Capitão da defesa`, 1 coluna em `< 721 px`), limitando candidatos aos 17 Pokémon draftados e exibindo os erros `CAPTAIN_NOT_IN_ROSTER` e `XFACTOR_POSITION_MISMATCH` em português caso o depth chart mude (com `pruneCaptains` limpando automaticamente capitães que saírem da posição). O contador na aba (`Capitães (0/2)`, `(1/2)`, `(2/2)`) lembra o jogador dessa escolha sem bloquear o envio se optar por jogar sem capitães.
  3. **`Deck`:** `DeckEditor` com cartas elegíveis para o elenco draftado.
  4. **`Elenco (17)`:** visualização somente leitura dos 17 draftados + `CapBar` (sem botão remover e sem Pokédex).
- **Reconexão e pausa:** `ConnectionBanner` exibe estado `paused` durante `BUILDING` se o adversário desconectar.

---

## 5. Tokens, contraste WCAG AA, teclado e movimento

### 5.1 Contraste WCAG AA (usando apenas tokens de `tokens.css`)

| Elemento | Texto | Fundo | Razão aproximada | Status AA |
| --- | --- | --- | --- | --- |
| Tarja `SUA VEZ` | `--gbc-ink` (`#181010`) | `--gbc-yellow` (`#f8d030`) | ~12,6:1 | Aprovado |
| Tarja `Vez do adversário` | `--gbc-ink` (`#181010`) | `--gbc-panel` (`#e8e0c8`) | ~13,8:1 | Aprovado |
| Badge `✓ MEU` | `--gbc-paper` (`#f8f8f0`) | `--gbc-blue` (`#3058c0`) | ~6,2:1 | Aprovado |
| Badge `✖ ADV` | `--gbc-paper` (`#f8f8f0`) | `--gbc-red-text` (`#a82018`) | ~6,5:1 | Aprovado |
| Badge `Custo` / `Lendário` | `--gbc-ink` (`#181010`) | `--gbc-panel-dark` (`#c8b890`) | ~9,6:1 | Aprovado |
| Mensagem de erro / pick recusado | `--gbc-red-text` (`#a82018`) | `--gbc-paper` (`#f8f8f0`) | ~6,5:1 | Aprovado |

Todos os pares devem ser cobertos em `apps/client/test/contrast.test.ts`.

### 5.2 Teclado, `tapAction`, áudio e `prefers-reduced-motion`

- **Teclado (`useArrowNav`):**
  - Grade do pool: setas ←/→/↑/↓, `Home`/`End`, `Enter`/`Espaço` abre o detalhe da espécie (inclusive bloqueadas, pois usam `aria-disabled="true"`).
  - Abas mobile do Draft (`Pool | Meu time | Adversário`), modo no Lobby (`Livre | Draft`) e abas de `BUILD` (`Depth chart | Capitães | Deck | Elenco (17)`): navegação por setas via `useArrowNav`.
  - `:focus-visible` global (`3px dashed var(--gbc-blue)`).
- **Leitores de tela (`aria-live`):**
  - Região `aria-live="polite"` anuncia: troca de vez (`"Sua vez de escolher, pick 5 de 34"`), cada pick realizado (`"Adversário escolheu Pidgeot"`) e pick automático (`"Tempo esgotado. Escolhido automaticamente: Abra"`).
  - Erros de pick/validação em `role="alert"`.
- **Movimento (`prefers-reduced-motion`):**
  - Único momento orquestrado no Draft: voo FLIP/WAAPI (`flyFrom` de `src/lib/motion.ts`) do sprite escolhido até a nova vaga do elenco (`~320 ms`, `steps(4, end)`), apenas `transform` e `opacity`.
  - Barra de tempo animada apenas com `transform: scaleX(...)` dentro de `@media (prefers-reduced-motion: no-preference)`.
  - Com `prefers-reduced-motion: reduce`: troca instantânea sem voo nem `screen-enter`; todos os rótulos, badges, listras de urgência e anúncios permanecem.
- **Áudio:** cues sintetizados `draft-pick` e `draft-turn` (conforme adendo da `#9`, §3.4), música `menu` mantida em `DRAFT` e `BUILD`, funcionando integralmente com som desligado.
- **Mobile-first:** base em `390×800`, expansão via `@media (min-width: 601px)`, `721px`, `901px` e `1041px`, zero `@media (max-width)`, inputs de busca/filtro com `font-size: 16px` no toque e alvos >= `44px`.

---

## 6. Checklist de QA visual/a11y (substitui a antiga Task 15 no PR 4B)

Revisão conjunta `Designer Web` + `Revisor de Código` antes do merge do PR 4B:
1. **Lobby:** seletor `Livre` vs `Draft` para anfitrião (ativo e travado após pronto) e visão somente leitura para convidado; modo `Livre` preserva `roster`/`lead`/`cost` e baseline desktop.
2. **Draft em desktop (`>= 1041 px`) e `390×800` (retrato e paisagem):** `scrollWidth <= innerWidth`, `draft-hud` fixo sem cobrir a barra de abas nem o botão `AudioControl`, alvos >= `44px`, folha de toque via `tapAction` e zero hover preso.
3. **Todos os estados:** disponível, meu, adversário, bloqueado por orçamento/lendário (focável com motivo), vez do adversário, últimos 5 s listrados, pick automático, erro de pick, filtro vazio e `ConnectionBanner` em `DRAFTING`/`BUILDING`.
4. **Tela `BUILD`:** elenco travado nos 17 draftados, aba `Capitães` integrada com `CaptainsEditor` (`#16`), cronômetro de 3 min, validação de `CAPTAIN_NOT_IN_ROSTER` / `XFACTOR_POSITION_MISMATCH`.
5. **Testes automatizados verdes:** `contrast.test.ts`, `mobile-first.test.ts`, `css-platform.test.ts`, `motion-css.test.ts`, `npm run typecheck`, `npm test`, `npm run build:client` e `npm run test:gate`.
