# Arquitetura

## Decisão e justificativa
SPA **Vite + React 19 + TypeScript estrito**, sem backend próprio, estado em Context + atualizadores puros, persistência em `localStorage` e, com login configurado, num registro JSON por conta no Supabase (ver "Sincronização"), CSS simples com tokens.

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
  auth/       login, conta e sincronização com o Supabase (sync.ts puro, EstadoNuvem, AuthProvider)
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
- **StoreProvider:** não grava na montagem; grava só quando algo muda; `onSave(doc: Documento)` (= estado sem `prefs`) só dispara para mudança de dados, nunca de prefs; no modo local escuta o evento `storage` (outra aba). `somenteLeitura`: mudanças ficam só na memória (nem cópia local, nem `onSave`).
- **Falha de tela:** `ErrorBoundary` oferece "Baixar meus dados (JSON)" (`exportarBackup`) e "Recarregar".

## Sincronização (modo com conta) — `src/auth/`
- **Onde está cada coisa:** `sync.ts` tem as decisões puras (`decidirAbertura`, `classificarErro`, `mesmosDados`) e o que fica no navegador por conta (cópia `organizador-cc:<uid>`, marca `organizador-cc:<uid>:sync = {revBase, pendente}`). Os efeitos ficam em `EstadoNuvem.tsx`: o "motor" (fora do React) lê, envia, trata conflito e reage a `visibilitychange`, `pagehide` e `online`. O `AuthProvider.tsx` cuida da conta (sair, recuperar senha, apagar dados). O SQL está em `supabase/migrations/` (ordem e implantação em `docs/LOGIN.md`).
- **Concorrência otimista:** a linha tem `rev`. O app guarda a `rev` lida. Conta nova: `insert` com `rev 1` (se a linha já existir, 23505 vira conflito). Depois: `update … set rev = base+1 where user_id = uid and rev = base`. Zero linhas atualizadas = outro aparelho gravou antes = conflito. Isso funciona só com a migração 002; a 003 repete a regra no servidor (40001) para barrar clientes antigos e recusa versão de formato menor (22023 ⇒ somente leitura).
- **Só grava de origem confiável:** erro, demora > 10 s, documento inválido ou de versão futura ⇒ **somente leitura** (aviso + *Tentar de novo*/*Recarregar*). A linha só é criada quando o `select` respondeu com sucesso e com zero linhas.
- **Pendência:** `onSave` → marca `pendente: true` (junto com a cópia local, no mesmo efeito) → envio depois de 800 ms → a marca só é limpa quando a nuvem confirma. Um envio em voo por vez; o que chegar durante o envio sai em seguida, sempre o estado mais recente.
- **Ao abrir:** sem pendência, vale a nuvem. Pendência sobre a mesma `rev`, vale a cópia local (e é enviada). Pendência sobre `rev` diferente, **conflito**, exceto quando os dados são iguais. A escolha é entre nuvem e este aparelho, e o lado descartado é baixado em JSON antes. Nada é descartado sem escolha.
- **Casca:** `useSync()` devolve `{ status: 'salvo'|'salvando'|'pendente'|'somente-leitura'|'conflito', aviso, tentarDeNovo }` (ou `null` no modo local). `<IndicadorSync className=…/>` é o indicador pronto (sem CSS próprio; usa `data-status`). Os avisos de somente leitura, pendência e conflito são mostrados pelo próprio `EstadoNuvem`, acima do app.
- **Conta:** `useAuth()` expõe `sair()` (envia o pendente; pergunta se sobrou algo; `signOut({scope:'local'})`; limpa a cópia da conta, não as prefs), `recuperarSenha(email)`, `definirNovaSenha(senha)` (com `recuperandoSenha` vindo do evento `PASSWORD_RECOVERY`), `reenviarConfirmacao(email)` e `apagarMeusDados()`.

## Qualidade
`npm run check` = typecheck + eslint + vitest. CI roda check + build. Domínio ≥ 90 % das regras do `REQUISITOS.md` com teste; UI: 1 teste de fluxo por visão.
