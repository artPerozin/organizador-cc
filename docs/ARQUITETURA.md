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
  app/        App, Shell (nav), ErrorBoundary — só orquestrador
  domain/     types.ts (contrato), selectors.ts, notas.ts (cálculo de média), semestres.ts — só orquestrador
  data/       curriculo.ts, seed.ts (criarEstadoVazio; criarEstadoExemplo só p/ testes) — só orquestrador
  store/      StoreProvider/useStore (localStorage), migracao.ts (carregarDoc) — só orquestrador
  lib/        datas.ts, id.ts (novoId), backup.ts — só orquestrador
  ui/         tokens.css, base.css, Pill, Segmented — só orquestrador
  features/
    mapa/ semana/ entregas/ notas/   — cada uma de UM dono (frente)
```
Cada feature exporta `default` (página) em `index.tsx` e mantém **dentro da própria pasta**: `domain.ts` (lógica pura), `actions.ts` (atualizadores `(AppState)=>AppState`), componentes, CSS (`<feature>.css`, classes prefixadas `mapa-`, `sem-`, `ent-`, `nt-`) e testes.

## Contratos de integração entre frentes
1. **Leitura global, escrita própria.** Cada frente só escreve na sua fatia: `mapa`→`status`; `semana`→`aulas`,`semestre`; `entregas`→`entregas`; `notas`→`notas`. Exceções documentadas: (a) `notas`, ao **remover** uma avaliação, desvincula as entregas que apontavam para ela (`avaliacaoId=null`, `valeNota=false`); (b) `entregas` pode **acrescentar** uma `Avaliacao` (`{id, nome, peso:0, nota:null}`) em `notas[materiaId]` ao escolher "Nova avaliação…".
2. "É do semestre atual" tem **um só critério**: `estaCursando(state, id)` (domain/selectors). Daí saem `materiasCursando`, `aulasAtivas`, `entregasAtivas` e `dadosDaMateria` — usar sempre esses seletores, nunca `state.aulas`/`state.entregas` direto. Dados de matéria que saiu de "cursando" ficam guardados mas **fora das telas**; `notas[id]` ausente = lista vazia. Nome exibido = `nomeMateria`/`siglaMateria` (respeitam `disciplinas[id].nome`).
3. Peso exibido nas entregas = `textoPeso`. Dias com entrega = `entregasDoDia`. Ordem de entregas = `porPrazo` (sem hora = fim do dia). Prova passada sem marcar = `aguardandoNota`, nunca "atrasada" (`estaAtrasada`). Média/situação de notas = `calc` (domain/notas).
4. Datas só via `lib/datas.ts` (hoje injetável via `vi.setSystemTime` nos testes).
5. Preferência de visão por módulo em `prefs` (A/B). Alternador = `ui/Segmented`.
6. Estilo: só tokens `var(--…)`, classes base (`.page`, `.card`, `.btn`, `.pill--*`…). Nada de cores soltas.
7. Ids novos só via `novoId()` (lib/id). Atualizadores que criam item aceitam id opcional (testes determinísticos).
8. Histórico e fichas (`historico`, `disciplinas`) só mudam por `domain/semestres.ts` e pela futura tela de disciplina.
Precisa mudar contrato/shared? Escreva em `docs/coordination/requests-<frente>.md` e avise no relatório; o orquestrador aplica.

## Dados (v2) e persistência
- **Modelo "semestre atual + histórico congelado"** (`AppState.v = 2`): o semestre atual vive em `semestre`/`aulas`/`entregas`/`notas`/`disciplinas`; `encerrarSemestre` move o que é das matérias cursando para `historico[]` (`SemestreEncerrado` com `cursadas`, `aulas`, `entregas`) e `reabrirUltimoSemestre` desfaz exatamente (só com o semestre atual vazio). Médias e créditos do histórico: `mediaPonderada`, `creditosPorSemestre`, `historicoDaMateria`.
- **Carga única para tudo que vem de fora** (localStorage, nuvem, backup): `carregarDoc(raw)` em `store/migracao.ts` → `{ok:true, estado, migrou}` ou `{ok:false, motivo:'futuro'|'invalido'}`. Leitores escritos à mão por entidade; item inválido vai para `_quarentena` (nunca é descartado em silêncio); campo ausente = vazio, nunca dado de exemplo. v1 → v2 é aditivo e determinístico (mesmos ids).
- **Chaves locais:** dados em `organizador-cc` (modo local) / `organizador-cc:<uid>` (conta); a chave antiga `organizador-cc:v1[:<uid>]` é lida uma vez se a nova não existir e **nunca apagada**; prefs (tema/visões) em `organizador-cc:prefs`, por aparelho. Dado local ilegível é copiado para `<chave>:ilegivel` antes da primeira gravação; dado de versão futura deixa o app em somente-leitura (aviso na tela).
- **StoreProvider:** não grava na montagem; grava só quando algo muda; `onSave(doc: Documento)` (= estado sem `prefs`) só dispara para mudança de dados, nunca de prefs; no modo local escuta o evento `storage` (outra aba).
- **Falha de tela:** `ErrorBoundary` oferece "Baixar meus dados (JSON)" (`exportarBackup`) e "Recarregar".

## Qualidade
`npm run check` = typecheck + eslint + vitest. CI roda check + build. Domínio ≥ 90 % das regras do `REQUISITOS.md` com teste; UI: 1 teste de fluxo por visão.
