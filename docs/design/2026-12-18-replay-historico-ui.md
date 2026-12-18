# Especificação visual e de interação: Replay compartilhável e histórico de partidas (issue #13)

> **Data:** 2026-12-18  
> **Autoria:** `Designer Web`  
> **Issue:** [#13](https://github.com/lucvs07/PFL/issues/13) (Onda 3, 100% cliente)  
> **Spec de produto:** [`docs/specs/2026-12-18-replay-compartilhavel-e-historico-spec.md`](../specs/2026-12-18-replay-compartilhavel-e-historico-spec.md)  
> **Autoridade visual e a11y:** [`apps/client/src/styles/tokens.css`](../../apps/client/src/styles/tokens.css), [`docs/superpowers/specs/2026-10-13-a11y-e-celular-design.md`](../superpowers/specs/2026-10-13-a11y-e-celular-design.md)

---

## 1. Direção visual e decisão para "Histórico e replays" na `HomeScreen`

Esta especificação fecha a pendência da seção 9 da spec da `#13` mantendo intacto o sistema Game Boy Color de `tokens.css` (`Press Start 2P` + `Pixelify Sans`, molduras de 3–4 px, sombra rígida sem blur, `steps()` e saturação reservada a estado/tipo/lado).

### 1.1 Decisão: seção expansível abaixo da `.home-window`

| Alternativa | Protagonismo do `PFL` | Impacto na `.home-bar` (desktop/390 px) | Ergonomia e a11y no celular | Decisão |
| --- | --- | --- | --- | --- |
| **Seção expansível dedicada abaixo da `.home-window`** | Preserva 100% o wordmark e a janela DMG | Zero impacto no layout da `.home-bar` e no baseline desktop | Sem *scroll-trap* de modal no iOS, sem conflito de `z-index` com `AudioControl`/`ConnectionBanner`, foco linear previsível | **Escolhida** |
| Aba na `.home-window` | Divide atenção no cabeçalho da Home | Altera a estrutura da janela principal e o baseline desktop | Exige alternar contexto para colar código de sala vs. replay | Descartada |
| Modal dedicado | Preserva o palco quando fechado | Exige 4º botão apertando a `.home-bar` | Gerenciamento complexo de foco, rolagem interna e teclado virtual em `390×800` | Descartada |

**Como funciona na `HomeScreen`:**
- Logo abaixo de `.home-window` (antes de `.home-hint`), entra `<section className="panel home-history" aria-labelledby="home-history-title">` com a mesma largura máxima `width: min(880px, 100%)`.
- **Estado recolhido (padrão ao abrir a Home):** barra única compacta com botão de largura total (`type="button"`, `aria-expanded={open}`, `aria-controls="home-history-body"`, altura mínima `--hit-min` = `44px`):
  - Esquerda: título `Histórico e replays` (`Press Start 2P`, `--fs-sm`) + contador discreto `({n})` quando `n > 0` (ex.: `Histórico e replays (4)`).
  - Direita: rótulo curto `Abrir` / `Fechar` + indicador `▾` / `▴` (`aria-hidden="true"`).
- **Estado expandido:** revela o corpo `#home-history-body` dividido em dois blocos claros: (1) **Abrir replay por link ou código** e (2) **Últimas partidas** (até 20).

```text
Desktop (>= 721 px, recolhido)
+-----------------------------------------------------------------------+
|  [                   JANELA DMG:  PFL  +  LOGO                    ]   |
|  [Criar sala]     [ CÓDIGO  ][Entrar]                  [Montar time]  |
+-----------------------------------------------------------------------+
+-----------------------------------------------------------------------+
|  HISTÓRICO E REPLAYS (4)                                   Abrir  ▾   |
+-----------------------------------------------------------------------+
       Monte um time, crie uma sala e passe o código para um amigo.
```

---

## 2. Anatomia do painel "Histórico e replays"

### 2.1 Bloco de importação (colar link ou código)

- **Estrutura:** `<form className="history-import" noValidate>` com rótulo visível (`<label htmlFor="replay-code-input">Abrir por link ou código</label>`), `<input id="replay-code-input" className="input history-import-input" type="text">` e botão `<button type="submit" className="btn btn-primary">Abrir replay</button>`.
- **Tipografia e iOS:** o `<input>` mantém `font-size: 16px` em toque (evita zoom automático no iOS) e pode reduzir para `--fs-body-sm` apenas em `@media (min-width: 721px) and (pointer: fine)`.
- **Placeholder:** `"Cole o link (#replay=...) ou código (pflr1...)"`.
- **Erro de validação:** exibido imediatamente abaixo do formulário em `<p id="replay-import-error" className="error-text" role="alert">` com `aria-invalid="true"` e `aria-describedby="replay-import-error"` no campo (borda `--gbc-red`, texto `--gbc-red-text`).
- **Mensagens oficiais (spec §5.3):**
  - Vazio: `"Cole um link ou código de replay."`
  - Inválido/truncado/grande: `"Não foi possível ler este replay. Verifique se o link ou código foi copiado inteiro."`
  - Versão futura (`v > 1`): `"Este replay foi criado em uma versão mais nova do PFL e não pode ser aberto aqui."`
  - Placar divergente: `"Este replay não reproduz o placar original (pode ser de outra versão do jogo)."`

### 2.2 Aviso de storage bloqueado ou cota excedida

- Quando `localStorage` estiver indisponível ou falhar mesmo após poda, exibir faixa discreta no topo do corpo do painel (reutilizando a gramática visual de `.conn-banner`):
  - Fundo `--gbc-yellow`, texto `--gbc-ink`, borda `2px solid var(--gbc-ink)`, barra lateral esquerda `6px solid var(--gbc-orange)`.
  - Texto (`role="status"`): `"O navegador bloqueou o salvamento local. Copie o link ou código do replay para guardar esta partida."`

### 2.3 Lista de últimas partidas (até 20, mais recente primeiro)

Cada item (`<li className="history-item">`) usa caixa GBC interna (`background: var(--gbc-paper)`, `border: 2px solid var(--gbc-ink)`, `padding: var(--space-2) var(--space-3)`, `box-shadow: 2px 2px 0 var(--gbc-ink)`):

```text
Desktop (>= 721 px)
+-----------------------------------------------------------------------+
| [✓ VITÓRIA]  18/12/2026 16:10                                         |
| Time Kanto (você)  21 × 14  Ginásio de Pewter                         |
|                                  [Ver replay] [Copiar link] [Remover] |
+-----------------------------------------------------------------------+

Mobile (390×800 retrato)
+-----------------------------------+
| [✓ VITÓRIA]       18/12 16:10     |
| Time Kanto (você)                 |
| 21 × 14                           |
| Ginásio de Pewter                 |
| [   Ver replay   ] [Copiar link ] |
| [           Remover             ] |
+-----------------------------------+
```

**Regras visuais por elemento do item:**
- **Badge de resultado (texto + símbolo + cor, nunca só cor):**
  - Vitória: `✓ VITÓRIA` — fundo `--gbc-green-1` (`#306230`), texto `--gbc-paper` (`#f8f8f0`), borda `2px solid var(--gbc-ink)`.
  - Derrota: `✖ DERROTA` — fundo `--gbc-red-text` (`#a82018`), texto `--gbc-paper` (`#f8f8f0`), borda `2px solid var(--gbc-ink)`.
  - Empate: `· EMPATE` — fundo `--gbc-panel` (`#e8e0c8`), texto `--gbc-ink` (`#181010`), borda `2px solid var(--gbc-ink)`.
- **Placar e times:** números e `×` em `Press Start 2P` (`--fs-sm` no celular, `--fs-md` no desktop); nomes em `Pixelify Sans` (`overflow-wrap: anywhere` para evitar overflow horizontal). O time do jogador local ganha destaque tipográfico (sublinhado/peso + texto `(você)`).
- **Data/hora:** `Pixelify Sans`, `--fs-body-sm`, cor `--gbc-muted` sobre `--gbc-paper`.
- **Ações por item (`role="group"` com `useArrowNav`):**
  - `"Ver replay"` (`.btn.btn-primary` ou `.btn` com maior peso visual).
  - `"Copiar link"` (quando `code.length <= 8000`) ou `"Copiar código"` (quando exceder 8.000 caracteres, acompanhado de `title`/texto auxiliar explicando o limite).
  - `"Remover"` (`.btn.btn-small`, `aria-label="Remover partida {Time A} contra {Time B}"`).
- **Feedback de cópia:** região dedicada com `role="status"` e `aria-live="polite"` exibe `"Link copiado"` ou `"Código copiado"` por ~2,5 s. Se `navigator.clipboard` falhar, abre inline um `<input readOnly>` já selecionado com instrução `"Copie o texto selecionado."`.

### 2.4 Estado vazio e limpeza em dois passos

- **Estado vazio (`entries.length === 0`):** caixa com borda tracejada (`border: 2px dashed var(--gbc-muted)`, `background: var(--gbc-panel)`, `color: var(--gbc-ink)`) e texto:
  `"Nenhuma partida salva ainda. Jogue uma partida ou cole um link de replay acima."`
- **Limpar histórico (`entries.length >= 1`):** rodapé do painel com ação em dois passos (evita perda acidental, sem `window.confirm`):
  1. Passo 1: botão `"Limpar histórico"` (`.btn.btn-small`).
  2. Passo 2 (armado): substitui por `"Confirmar limpeza"` (`.btn.btn-primary`) + `"Cancelar"` (`.btn`), movendo foco para `"Cancelar"` por segurança.

---

## 3. Compartilhamento na `EndScreen` e tela `REPLAY` avulsa

### 3.1 Ações de compartilhamento na `EndScreen`

Na `.end-score` (abaixo do placar, ao lado de `"Voltar ao início"`):
- Grupo `.end-actions` (`display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-2)`):
  - `"Voltar ao início"` (`.btn.btn-primary`)
  - `"Copiar link"` (`.btn`, desabilitado com `aria-disabled="true"` e nota `"Partida longa demais para link direto; use Copiar código."` se `code.length > 8000`)
  - `"Copiar código"` (`.btn`, sempre ativo)
- Confirmação `"Link copiado"` / `"Código copiado"` em `<p className="ok-text" role="status" aria-live="polite">` logo abaixo da barra de botões.
- Se `localStorage` estiver bloqueado ao concluir a partida, mostrar a mesma faixa de aviso da seção 2.2 abaixo das ações.

### 3.2 Tela `REPLAY` avulsa (sem sala)

Usa o mesmo esqueleto visual da `EndScreen` (`<main className="screen end replay-screen screen-enter">`) para reaproveitar 100% do CSS já validado (`.end-top`, `.mvp`, `.stats-grid`, `.replay-layout`):

```text
Desktop (>= 1041 px)
+-----------------------------------+  +-----------------------------------+
|  REPLAY · 18/12/2026 16:10        |  |  [Sprite]  [MVP]                  |
|  Time Kanto  21 × 14  Pewter      |  |  #025 Pikachu                     |
|  [Copiar link] [Copiar código]    |  |  Time Kanto · 84 jd · 2 TD        |
|  [      Voltar ao início      ]   |  |                                   |
+-----------------------------------+  +-----------------------------------+
+--------------------------------------------------------------------------+
|  StatsTable (Time A | Time B)                                            |
+--------------------------------------------------------------------------+
|  ReplayViewer: [ Campo Phaser ]  |  [⏮][◀] Jogada 3/28 [▶][⏭]           |
|                                  |  [Reproduzir] [Repetir]               |
|                                  |  Narração jogada a jogada + jardas    |
+--------------------------------------------------------------------------+

Mobile (390×800 retrato — pilha vertical única, 0 scroll horizontal)
[ Cabeçalho REPLAY + placar + ações empilhadas (>= 44px) ]
[ Card MVP (sprite 96 px)                                 ]
[ ReplayViewer: Campo Phaser                              ]
[ Controles ⏮ ◀ ▶ ⏭ / Reproduzir / Repetir + narração    ]
[ StatsTable (Time A depois Time B)                       ]
```

**Regras específicas da tela `REPLAY`:**
- **Ordem no mobile (`390×800`):** cabeçalho + placar/ações → MVP → `ReplayViewer` → `StatsTable` (ou manter a ordem da `EndScreen`, garantindo que o jogador alcance o replay rapidamente sem rolagem excessiva; se usar `order` em CSS, nunca inverter a ordem lógica de Tab).
- **Paisagem móvel (`(orientation: landscape) and (max-height: 500px)`):** `.replay-layout` passa para 2 colunas (`minmax(0, 42dvw) minmax(0, 1fr)`) para que o campo Phaser e os controles + narração caibam lado a lado sem cortar o canvas.
- **Estado de erro (`#replay=` inválido ou incompatível):**
  - Substitui o conteúdo por painel centralizado (`.panel.replay-error`) com título `"Não foi possível abrir o replay"`, mensagem em `--gbc-red-text` (`role="alert"`) e botão primário `"Voltar ao início"` (que limpa o hash `#replay=...` via `history.replaceState`).
- **Abertura de `#replay=` com sala ativa (`LOBBY`, `DRAFT`, `BUILD`, `MATCH`):**
  - Não troca de tela nem desconecta a sala; exibe aviso na `.top-stack` (`.notice`, fundo `--gbc-yellow`, texto `--gbc-ink`): `"Saia da sala atual antes de abrir outro replay."`.

---

## 4. Tokens, contraste WCAG AA, mobile e acessibilidade

### 4.1 Paleta e contraste (sem cores novas fora de `tokens.css`)

| Elemento | Texto | Fundo | Razão aproximada | Status AA |
| --- | --- | --- | --- | --- |
| Badge `Vitória` | `--gbc-paper` (`#f8f8f0`) | `--gbc-green-1` (`#306230`) | ~7,1:1 | Aprovado |
| Badge `Derrota` | `--gbc-paper` (`#f8f8f0`) | `--gbc-red-text` (`#a82018`) | ~6,5:1 | Aprovado |
| Badge `Empate` | `--gbc-ink` (`#181010`) | `--gbc-panel` (`#e8e0c8`) | ~13,8:1 | Aprovado |
| Data/hora e metadados | `--gbc-muted` (`#5c5448`) | `--gbc-paper` (`#f8f8f0`) | ~7,0:1 | Aprovado |
| Mensagem de erro | `--gbc-red-text` (`#a82018`) | `--gbc-paper` (`#f8f8f0`) | ~6,5:1 | Aprovado |
| Aviso de storage/sala | `--gbc-ink` (`#181010`) | `--gbc-yellow` (`#f8d030`) | ~12,6:1 | Aprovado |

Todos os novos pares devem ser registrados/verificados em `apps/client/test/contrast.test.ts`.

### 4.2 Contrato mobile-first, teclado e movimento

- **Mobile-first:** base escrita para `390×800`, com expansão progressiva apenas em `@media (min-width: 601px)`, `721px`, `901px` e `1041px` (zero `@media (max-width)`, validado por `mobile-first.test.ts`).
- **Alvos de toque:** todos os botões (`Abrir/Fechar`, `Abrir replay`, `Ver replay`, `Copiar link`, `Copiar código`, `Remover`, `Limpar histórico`, controles `⏮ ◀ ▶ ⏭`) respeitam `min-height: var(--hit-min)` e `min-width: var(--hit-min)` (`44px` no toque, `0px` em desktop com mouse).
- **Safe-area e `AudioControl`:** a tela `REPLAY` e a `HomeScreen` mantêm o padding inferior da `.screen` (`calc(var(--space-2) + 72px + env(safe-area-inset-bottom, 0px))`) para o botão fixo de áudio nunca cobrir o último item do histórico ou botão de limpeza.
- **Hover e toque:** todo `:hover` fica dentro de `@media (hover: hover) and (pointer: fine)`.
- **Teclado:**
  - Tab sequencial em toda a `HomeScreen`, painel de histórico e tela `REPLAY`.
  - `useArrowNav` nos grupos de botões de ação de cada item do histórico e na barra de controles do `ReplayViewer` (`role="group"`).
  - `:focus-visible` global (`3px dashed var(--gbc-blue)`).
- **`prefers-reduced-motion: reduce`:**
  - Abertura/fechamento do painel "Histórico e replays" é instantânea (sem transição de altura/opacidade).
  - `.screen-enter` na tela `REPLAY` fica sob `@media (prefers-reduced-motion: no-preference)` (já garantido por `app.css` e `motion-css.test.ts`).
  - Nenhum piscar ou animação nas confirmações de cópia.

---

## 5. Checklist de QA visual para a Onda 3

1. `HomeScreen` recolhida em desktop (`1041`, `1280`, `1920 px`): `.home-window` e `.home-bar` mantêm geometria estável; botão do histórico visível abaixo sem roubar protagonismo do wordmark `PFL`.
2. `HomeScreen` expandida em `390×800` retrato e `800×390` paisagem: `scrollWidth <= innerWidth`, `<input>` com `16px`, botões >= `44px`, nomes longos quebram com `overflow-wrap: anywhere`.
3. Estados completos testados visualmente: lista vazia, 1 item, 20 itens, erro de código inválido, aviso de storage bloqueado, confirmação em 2 passos de limpeza, aviso de código > 8.000 chars, fallback de cópia sem clipboard, `#replay=` inválido e `#replay=` com sala ativa.
4. `contrast.test.ts`, `mobile-first.test.ts`, `css-platform.test.ts` e `motion-css.test.ts` verdes.
