# Arquitetura

## Decisão e justificativa
SPA **Vite + React 19 + TypeScript estrito**, sem backend, estado em Context + atualizadores puros, persistência em `localStorage`, CSS simples com tokens.

| Requisito do artefato | Consequência |
|---|---|
| Um usuário, sem login/rede/multiusuário | Sem backend nem auth (ADR 0001). Evoluir para API depois é trocar `store.tsx`. |
| Telas interativas com cálculo no cliente (pré-requisitos, médias, simulador) | Lógica pura em TS, testável sem DOM. |
| 4 módulos independentes com dados cruzados (matérias cursando → grade/entregas/notas; entregas ↔ avaliações) | Um estado único tipado (`src/domain/types.ts`) = contrato entre frentes. |
| Os wireframes já eram componentes com estado | React; sem Next (SSR inútil), sem Redux/Zustand (estado pequeno), sem Tailwind (tokens do wireframe cabem em 1 CSS). |
| Hospedagem trivial | `HashRouter` → qualquer host estático. |

## Estrutura
```
src/
  app/        App, Shell (nav) — só orquestrador
  domain/     types.ts (contrato), selectors.ts (compartilhados) — só orquestrador
  data/       curriculo.ts, seed.ts — só orquestrador
  store/      StoreProvider/useStore (localStorage) — só orquestrador
  lib/        datas.ts — só orquestrador
  ui/         tokens.css, base.css, Pill, Segmented — só orquestrador
  features/
    mapa/ semana/ entregas/ notas/   — cada uma de UM dono (frente)
```
Cada feature exporta `default` (página) em `index.tsx` e mantém **dentro da própria pasta**: `domain.ts` (lógica pura), `actions.ts` (atualizadores `(AppState)=>AppState`), componentes, CSS (`<feature>.css`, classes prefixadas `mapa-`, `sem-`, `ent-`, `nt-`) e testes.

## Contratos de integração entre frentes
1. **Leitura global, escrita própria.** Cada frente só escreve na sua fatia: `mapa`→`status`; `semana`→`aulas`,`semestre`; `entregas`→`entregas`; `notas`→`notas`. Exceções documentadas: (a) `notas`, ao **remover** uma avaliação, desvincula as entregas que apontavam para ela (`avaliacaoId=null`, `valeNota=false`); (b) `entregas` pode **acrescentar** uma `Avaliacao` (`{id, nome, peso:0, nota:null}`) em `notas[materiaId]` ao escolher "Nova avaliação…".
2. Matérias de Semana/Entregas/Notas = `materiasCursando(state)` (store). Entregas de matéria que saiu de "cursando" ficam guardadas mas **fora das telas** via `entregasAtivas(state)` (selectors) — usar sempre esse seletor, nunca `state.entregas` direto. Se a lista mudar (Mapa), as demais acompanham; `notas[id]` ausente = lista vazia.
3. Peso exibido nas entregas = `textoPeso` (domain/selectors). Dias com entrega = `entregasDoDia`.
4. Datas só via `lib/datas.ts` (hoje injetável via `vi.setSystemTime` nos testes).
5. Preferência de visão por módulo em `prefs` (A/B). Alternador = `ui/Segmented`.
6. Estilo: só tokens `var(--…)`, classes base (`.page`, `.card`, `.btn`, `.pill--*`…). Nada de cores soltas.
Precisa mudar contrato/shared? Escreva em `docs/coordination/requests-<frente>.md` e avise no relatório; o orquestrador aplica.

## Qualidade
`npm run check` = typecheck + eslint + vitest. CI roda check + build. Domínio ≥ 90 % das regras do `REQUISITOS.md` com teste; UI: 1 teste de fluxo por visão.
