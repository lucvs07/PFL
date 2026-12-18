# Especificação de produto: Replay compartilhável e histórico de partidas (issue #13)

> **Data:** 2026-12-18  
> **Issue:** [#13](https://github.com/lucvs07/PFL/issues/13) (épico D4 em [`docs/superpowers/specs/2026-10-12-pfl-proximos-passos-issues.md`](../superpowers/specs/2026-10-12-pfl-proximos-passos-issues.md))  
> **Base de referência:** `main` em `v1.4.0` (com compatibilidade explícita para a issue [#16](https://github.com/lucvs07/PFL/issues/16))  
> **Decisão fechada:** implementação **100% cliente** (payload embutido em link/código compartilhável + histórico local em `localStorage`, sem persistência no servidor e sem alterar `packages/protocol`).

---

## 1. Objetivo

Permitir que jogadores do PFL compartilhem qualquer partida concluída por meio de um link direto ou código copiável que abre o visualizador de replay **sem precisar de sala nem de conexão com o servidor**, além de manter um **histórico local** no navegador com as últimas partidas jogadas para consulta e revisão posterior.

## 2. Usuário e contexto

- **Quem usa:** jogadores após o fim de uma partida (`EndScreen`) e amigos ou espectadores que recebem um link ou código de replay fora de uma sala.
- **Situação atual na `v1.4.0`:**
  - Ao final da partida, `match:end` entrega `EndMessage` (`{ score, stats, replay }`), onde `replay` é `ReplayData` (`{ seed, teams, actions }`).
  - `ReplayViewer` (`apps/client/src/screens/end/ReplayViewer.tsx`) e `buildReplay` (`apps/client/src/match/replayFrames.ts`) já reproduzem a partida de forma determinística no cliente usando `@pfl/engine`.
  - Hoje, assim que o jogador sai da `EndScreen` ou recarrega a aba, o replay e o registro da partida se perdem.
  - Além disso, `buildReplay` instancia `createMatch` e `replay` com `DEFAULT_CONFIG` implícito, sem registrar quais regras estavam ativas quando a partida aconteceu. Com a entrada da issue #16 (`MatchConfig.rhythm: true` por padrão, `Team.captains` e ação `USE_TIMEOUT`), replays antigos sem essa informação correm risco de divergir na conferência de placar.
- **Arquivos de referência no código atual:**
  - `apps/client/src/match/replayFrames.ts`
  - `apps/client/src/screens/end/EndScreen.tsx`
  - `apps/client/src/screens/end/ReplayViewer.tsx`
  - `apps/client/src/screens/HomeScreen.tsx`
  - `apps/client/src/app/screen.ts`
  - `apps/client/src/lib/storage.ts`
  - `apps/client/src/builder/teamStore.ts`
  - `packages/protocol/src/codec.ts`

## 3. Escopo (entra na Onda 3)

1. **Formato de payload compartilhável versionado (100% cliente):**
   - Codificação e decodificação em módulo próprio de `apps/client` (sem alterar `packages/protocol`).
   - Registro explícito da configuração de regras (`config.rhythm: boolean`), garantindo reprodução determinística tanto para partidas anteriores quanto posteriores à issue #16.
   - Compactação com `deflate-raw` + `base64url` e fallback seguro, com limites de tamanho para URL no GitHub Pages e opção de código copiável.
2. **Visualização de replay sem sala (`REPLAY`):**
   - Abertura automática por hash de URL (`#replay=<codigo>`) ou por colagem manual de link/código na `HomeScreen`.
   - Exibição completa de placar, nomes dos times, MVP, tabela de estatísticas (`StatsTable`, derivada via `computeStats(allEvents)`) e `ReplayViewer`, sem abrir sala nem depender do servidor no Render estar acordado.
3. **Ações de compartilhamento na `EndScreen` e na tela de Replay:**
   - Botões para copiar link do replay e copiar código do replay, com feedback imediato e acessível.
4. **Histórico local em `localStorage`:**
   - Gravação automática de cada partida concluída em `match:end` (até 20 entradas, com deduplicação e fallback seguro).
   - Consulta do histórico a partir da `HomeScreen`, com ações de abrir replay, copiar link/código, remover entrada individual e limpar histórico.
5. **Responsividade e acessibilidade (`v1.4.0`):**
   - Fluxos completos utilizáveis em desktop e mobile `390×800` (retrato e paisagem), sem rolagem horizontal, alvos de toque >= 44 px, contraste AA e navegação por teclado.

## 4. Fora de escopo

- Persistência de replays ou histórico no servidor, banco de dados ou contas de usuário.
- Encurtador de URLs ou links por ID curto no servidor.
- Alterações em `packages/protocol` ou em mensagens Socket.IO (`EndMessage` e `ReplayData` permanecem intactos).
- Exportação de replay em vídeo (MP4/WebM) ou GIF.
- Edição de replay, comentários, curtidas, filtros avançados ou busca textual no histórico.
- Gravação de partidas incompletas ou abandonadas (somente partidas que recebem `match:end`).

---

## 5. Especificação funcional

### 5.1 Formato de payload compartilhável versionado

O payload compartilhável é um envelope JSON versionado gerado e lido exclusivamente no cliente:

```ts
export interface SharedReplayConfig {
  /** Flag de regras de Battle Rhythm / Stadium Pulse / Ace X-Factors (issue #16). */
  rhythm: boolean;
  /** Posses por time da partida (opcional; padrão DEFAULT_CONFIG.possessionsPerTeam). */
  possessionsPerTeam?: number;
}

export interface SharedReplayV1 {
  /** Versão do formato de compartilhamento. */
  v: 1;
  /** Configuração de regras ativa quando a partida ocorreu. */
  config: SharedReplayConfig;
  /** Placar final esperado para conferência de integridade. */
  score: Record<TeamKey, number>;
  /** Dados determinísticos da partida (seed, teams com eventuais captains, actions com eventual USE_TIMEOUT). */
  replay: ReplayData;
  /** Data/hora da partida em epoch ms (opcional; usado apenas para exibição). */
  playedAt?: number;
}
```

**Regras de compatibilidade determinística (pré e pós-#16):**
- Ao gerar um payload a partir de `match:end`, o cliente grava `config.rhythm` com o valor efetivo de `DEFAULT_CONFIG.rhythm` em vigor naquele build (`false` antes da #16 ou quando desligado; `true` após a #16).
- `teams.A` e `teams.B` são serializados com todos os campos de `Team`, incluindo `captains` quando presentes.
- `actions` preserva todas as ações determinísticas da partida, incluindo `{ type: 'USE_TIMEOUT', team }` introduzida na #16.
- `buildReplay(data, expectedScore, config)` passa a aceitar `config?: Partial<MatchConfig>` e repassa essa configuração tanto para `createMatch` quanto para `replay`, além de usar `config.possessionsPerTeam ?? DEFAULT_CONFIG.possessionsPerTeam` na narração.
- Se um payload válido não trouxer `config.rhythm` (ex.: entrada legada ou importação parcial), o decodificador assume `rhythm: false` para não quebrar replays pré-#16.
- Se um payload indicar `config.rhythm: true` mas for aberto em um build do motor que ainda não suporta `rhythm`, a conferência de placar ou a validação de ações falhará com mensagem clara de incompatibilidade de versão.

### 5.2 Compactação, limite de URL e transporte no GitHub Pages

- **Transporte na URL:** usar fragmento hash `#replay=<codigo>` sobre a URL base do app (ex.: `https://lucvs07.github.io/PFL/#replay=pflr1....`).
  - **Motivo:** o fragmento `#...` não é enviado ao servidor HTTP do GitHub Pages, evitando erros de limite de cabeçalho/URL (`414 URI Too Long`) e preservando o funcionamento em rotas estáticas.
- **Formato do `<codigo>`:**
  - Prefixo de versão e modo:
    - `pflr1.<base64url>` para JSON UTF-8 comprimido com `deflate-raw` (usando `CompressionStream` / `DecompressionStream` nativos do navegador).
    - `pflr1u.<base64url>` para JSON UTF-8 sem compressão (fallback quando `CompressionStream` não estiver disponível no navegador ou ambiente de teste).
  - A codificação `base64url` segue o mesmo alfabeto seguro de `packages/protocol/src/codec.ts` (`[A-Za-z0-9_-]`, sem padding `=`).
- **Limites de tamanho:**

| Parâmetro | Limite | Comportamento ao exceder |
| --- | --- | --- |
| Código em link compartilhável (`#replay=`) | **8.000 caracteres** | Desabilita ou substitui "Copiar link" por aviso objetivo ("Partida longa demais para link direto; use Copiar código.") e mantém "Copiar código" ativo. |
| Entrada aceita pelo decodificador (`MAX_REPLAY_CODE_LENGTH`) | **65.536 caracteres** | Rejeita antes de decodificar/descomprimir com mensagem de erro amigável. |
| JSON após descompressão (`MAX_REPLAY_JSON_BYTES`) | **262.144 bytes (256 KB)** | Aborta a descompressão imediatamente (proteção contra *zip bomb*) e informa código inválido. |

- **Aceitação flexível no campo "Abrir replay":** se o usuário colar a URL completa (`https://lucvs07.github.io/PFL/#replay=pflr1...`), apenas `#replay=pflr1...` ou somente o código `pflr1...`, o parser extrai automaticamente o código limpo (removendo espaços e quebras de linha nas extremidades).

### 5.3 Validação e tratamento seguro de erros

O decodificador e o construtor de replay **nunca podem lançar exceção não tratada** nem travar a interface:

1. **Validação estrutural antes do motor:**
   - Verificar prefixo (`pflr1.` ou `pflr1u.`), caracteres `base64url` e limites de tamanho.
   - Validar `v === 1` (se `v` for número maior que `1`, informar que o replay exige uma versão mais nova do PFL).
   - Validar `replay.seed` (inteiro finito), `replay.teams.A` e `replay.teams.B` (via `validateTeam`), `replay.actions` (array com teto razoável, ex.: <= 2.000 ações) e `score.A`/`score.B` (inteiros >= 0).
   - Validar `config.rhythm` como booleano (default `false` se ausente).
2. **Mensagens de erro (português, diretas, sem desculpas):**
   - Código vazio: `"Cole um link ou código de replay."`
   - Código truncado, corrompido ou grande demais: `"Não foi possível ler este replay. Verifique se o link ou código foi copiado inteiro."`
   - Versão desconhecida (`v > 1`): `"Este replay foi criado em uma versão mais nova do PFL e não pode ser aberto aqui."`
   - Divergência de motor / placar: `"Este replay não reproduz o placar original (pode ser de outra versão do jogo)."`
3. **Recuperação ao abrir via `#replay=` inválido:**
   - Exibir painel de erro dentro da tela de Replay com o botão **"Voltar ao início"**.
   - Ao voltar ao início, limpar o hash `#replay=...` da barra de endereço (`history.replaceState` sem recarregar a página) para que o erro não reapareça ao atualizar a aba.

### 5.4 Política de `localStorage` (Histórico local)

- **Chave:** `pfl:history:v1` (padrão igual a `pfl:teams:v1` em `teamStore.ts`), acessada exclusivamente pelos utilitários seguros de `apps/client/src/lib/storage.ts` (`getLocalStorage`, `readJson`, `writeJson`).
- **Limite de entradas:** **20 partidas** (ordem decrescente por `playedAt`; ao incluir a 21ª, descarta a mais antiga).
- **Schema salvo por entrada:**

```ts
export interface MatchHistoryEntry {
  /** Identificador local único da entrada (ex.: `${playedAt}-${seed}`). */
  id: string;
  v: 1;
  playedAt: number;
  /** Lado controlado pelo jogador local na partida. */
  you: TeamKey;
  teams: Record<TeamKey, string>;
  score: Record<TeamKey, number>;
  result: 'win' | 'loss' | 'draw';
  config: SharedReplayConfig;
  /** Código compacto (pflr1... ou pflr1u...) pronto para abrir ou compartilhar. */
  code: string;
}
```

- **Por que guardar `code` compacto no histórico:** reduz o uso de cota em cerca de 65% a 75% frente ao JSON bruto, mantendo 20 partidas confortavelmente na faixa de ~60 a 150 KB, e torna "Copiar link" no histórico instantâneo sem re-serializar.
- **Deduplicação:** ao receber `match:end`, salvar no histórico exatamente uma vez por partida encerrada (guardando referência da última `EndMessage` persistida para evitar duplicidade em re-renderizações do React StrictMode).
- **Resiliência a cota cheia ou storage indisponível:**
  - Se `writeJson` falhar (ex.: `QuotaExceededError`), remover progressivamente a entrada mais antiga e tentar gravar de novo (até tentar salvar apenas a partida atual).
  - Se `localStorage` estiver indisponível (modo privado/cookies bloqueados) ou ainda falhar após poda, manter o histórico em `memoryStorage()` durante a sessão da aba e mostrar aviso discreto na `EndScreen` e no painel de histórico: `"O navegador bloqueou o salvamento local. Copie o link ou código do replay para guardar esta partida."`
  - Entradas corrompidas individualmente no JSON salvo são ignoradas na leitura sem descartar as demais entradas válidas.

---

## 6. Fluxos principais (Desktop e Mobile 390 px)

```mermaid
flowchart LR
  A["Fim de partida (EndScreen)"] -->|Auto-salva| H["Histórico local (pfl:history:v1)"]
  A -->|Copiar link ou código| L["Link #replay=... ou código"]
  L -->|Abre URL ou cola código| R["Tela de Replay avulso (sem sala)"]
  Home["HomeScreen"] -->|Histórico e Replays| H
  H -->|Ver replay| R
  Home -->|Colar link ou código| R
```

### 6.1 Compartilhar na `EndScreen`

- Na `EndScreen`, ao lado de "Voltar ao início" ou no cabeçalho do bloco `ReplayViewer`, oferecer:
  - **"Copiar link"** (copia URL com `#replay=<codigo>`, ou exibe aviso se exceder 8.000 caracteres).
  - **"Copiar código"** (sempre disponível; copia apenas `<codigo>`).
- Ao copiar com sucesso, exibir confirmação curta por ~2,5 s (`"Link copiado"` / `"Código copiado"`) com `aria-live="polite"`.
- Se `navigator.clipboard` falhar ou não existir, abrir um campo de texto somente leitura selecionado para cópia manual.

### 6.2 Abrir replay sem sala (via link `#replay=` ou código)

- `LocalScreen` em `apps/client/src/app/screen.ts` passa a ser `'HOME' | 'BUILDER' | 'REPLAY'`.
- Ao iniciar o app com `#replay=<codigo>` na URL e **sem sala ativa**, o cliente abre direto na tela `REPLAY`, sem exigir resposta do servidor (`ConnectionBanner` não bloqueia a visualização; na tela `REPLAY` o jogador pode assistir offline mesmo enquanto o Render dorme).
- A tela `REPLAY` exibe:
  - Cabeçalho com título `"Replay"`, data da partida (se presente em `playedAt`), placar (`Time A X × Y Time B`), botões **"Copiar link"**, **"Copiar código"** e **"Voltar ao início"**.
  - Bloco de **MVP** e **`StatsTable`** calculados a partir de `computeStats(build.allEvents)`.
  - **`ReplayViewer`** completo (controles ⏮ ◀ ▶ ⏭, Reproduzir/Pausar, Repetir, campo Phaser, narração jogada a jogada e jardas parciais).
- **Áudio no Replay avulso:** `useGameAudio` mantém a música de menu (respeitando o controle de volume/mudo), não toca jingle de vitória/derrota (pois o espectador pode não ser nenhum dos dois times) e mantém os efeitos do `ReplayViewer` (`replayCues`) a partir da segunda jogada (`shouldSoundReplay`).
- **Mudança de hash (`hashchange`):** se o usuário já estiver no app (na `HOME`, `BUILDER` ou `REPLAY`) e abrir outro `#replay=...`, a tela atualiza para o novo replay. Se estiver em sala ativa (`LOBBY`, `DRAFT`, `BUILD`, `MATCH`), não interromper a partida automaticamente; exibir aviso (`notice`) informando para sair da sala antes de abrir o replay.

### 6.3 Consultar histórico e importar replay na `HomeScreen`

- Na `HomeScreen`, adicionar entrada secundária clara (**"Histórico e replays"**) que não rouba protagonismo do wordmark `PFL` nem das ações principais (`Criar sala`, `Entrar`, `Montar time`).
- A área/painel de Histórico e Replays contém:
  1. **Abrir replay por link ou código:** campo de texto + botão **"Abrir replay"** + mensagem de erro acessível (`role="alert"`).
  2. **Últimas partidas (até 20):** lista ordenada da mais recente para a mais antiga, mostrando por item:
     - Resultado com rótulo textual e cor (`Vitória`, `Derrota`, `Empate`), nunca só cor.
     - Placar e nomes dos times (destacando qual era o seu time).
     - Data/hora formatada em `pt-BR`.
     - Ações: **"Ver replay"**, **"Copiar link"** (ou **"Copiar código"** se passar do limite de URL) e **"Remover"**.
  3. **Estado vazio:** `"Nenhuma partida salva ainda. Jogue uma partida ou cole um link de replay acima."`
  4. **Limpar histórico:** botão visível quando houver >= 1 entrada, com confirmação explícita em dois passos ("Limpar histórico" -> "Confirmar limpeza" / "Cancelar") para evitar perda acidental.

### 6.4 Layout Mobile 390 px e Acessibilidade

- **Mobile `390×800` (retrato e paisagem):**
  - Nenhum elemento gera rolagem horizontal (`scrollWidth <= innerWidth`).
  - Itens do histórico empilham cabeçalho (resultado + data), linha de placar e barra de botões com quebra limpa.
  - Botões de ação têm altura e largura mínimas de **44 px**.
  - Na tela `REPLAY`, o `ReplayViewer` reutiliza o layout responsivo já validado na `v1.4.0`.
- **Acessibilidade (WCAG AA):**
  - Contraste mínimo AA em badges de resultado (`Vitória` / `Derrota` / `Empate`), textos secundários e botões.
  - Navegação por teclado completa (Tab, Enter/Espaço e `useArrowNav` nos controles agrupados quando aplicável).
  - Feedback de cópia e erros anunciado por `aria-live="polite"` / `role="alert"`.

---

## 7. Critérios de aceite objetivos

1. **Round-trip determinístico (pré e pós-#16):** codificar e decodificar uma partida válida com `config.rhythm: false` e outra com `config.rhythm: true` (incluindo `Team.captains` e ação `USE_TIMEOUT`) reproduz exatamente o mesmo placar, eventos e estatísticas em `buildReplay`.
2. **Abertura sem sala:** carregar a aplicação com `#replay=<codigo>` válido abre a tela `REPLAY` diretamente, sem criar sala e sem depender de conexão WebSocket ativa.
3. **Link vs código e limite de tamanho:** payloads típicos ficam abaixo de 8.000 caracteres após `deflate-raw` + `base64url` e geram link `#replay=` funcional; payloads que excedam 8.000 caracteres oferecem fallback explícito por código copiável com aviso claro.
4. **Proteção contra entradas inválidas:** links truncados, `base64url` inválido, JSON malformado, versão `v > 1`, payloads > 64 KB, *zip bombs* > 256 KB descomprimidos e replays que não batem o placar são rejeitados sem exceção não tratada e com mensagem em português.
5. **Histórico em `localStorage`:** concluir uma partida salva exatamente 1 entrada em `pfl:history:v1`; salvar 21 partidas mantém apenas as 20 mais recentes; remover uma entrada ou limpar o histórico atualiza a UI e o storage.
6. **Fallback de storage:** quando `localStorage` lança erro ou está bloqueado, o app não quebra, mantém histórico em memória na aba e exibe aviso orientando a copiar o link/código.
7. **Sem mudança de protocolo:** `packages/protocol` permanece inalterado; `npm run typecheck`, `npm test` e `npm run build:client` passam verdes.
8. **Mobile 390 px e a11y:** tela de Replay avulso e painel de Histórico/Importação passam sem rolagem horizontal em `390×800`, com alvos >= 44 px e contraste AA.

## 8. Casos de borda

| Caso | Comportamento esperado |
| --- | --- |
| Link truncado ao copiar em mensageiro (WhatsApp/Discord) | Decodificação falha com mensagem clara de link incompleto; botão "Voltar ao início" limpa o hash. |
| Navegador ou ambiente de teste sem `CompressionStream` | Codifica automaticamente no formato `pflr1u.` (sem compressão); decodificador lê `pflr1.` e `pflr1u.`. |
| Usuário cola URL inteira no campo de código | Extrai automaticamente o trecho após `#replay=` antes de validar. |
| Usuário abre `#replay=...` enquanto está em `MATCH` ou `LOBBY` | Não derruba a sala ativa; mostra aviso (`notice`) orientando sair da sala primeiro. |
| Recarregar a aba na tela `REPLAY` (aberta via `#replay=`) | Reabre o mesmo replay normalmente. |
| Recarregar a aba na tela `REPLAY` (aberta pelo Histórico) | Ao abrir pelo histórico, atualizar ou não o hash? Recomendado manter sem alterar o hash (ou atualizar apenas ao copiar link), evitando poluir o histórico do navegador; ao recarregar volta para `HOME`. |
| Partida com `actions` vazio ou encerrada por WO/timeouts | `buildReplay` gera ao menos o frame inicial/final ou exibe "Replay vazio." sem quebrar `StatsTable`. |
| Entrada individual corrompida em `pfl:history:v1` | Ignorada silenciosamente na leitura; demais entradas válidas continuam acessíveis. |
| Cota do `localStorage` cheia ao salvar nova partida | Poda entradas mais antigas até caber; se ainda falhar, usa `memoryStorage()` e exibe aviso. |

## 9. Pendências abertas

- **Refinamento visual/UI na Onda 3 (`Designer Web`):** definir a apresentação final (seção expansível, aba ou modal dedicado) do bloco "Histórico e replays" na `HomeScreen` e do cabeçalho da tela `REPLAY` em desktop e `390×800`, mantendo a identidade Game Boy Color de `apps/client/src/styles/tokens.css`.
