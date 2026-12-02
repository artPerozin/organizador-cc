# AGENTS.md — regras para qualquer agente neste repositório

1. **Leia primeiro:** `docs/REQUISITOS.md`, `docs/ARQUITETURA.md`, `docs/ORGANOGRAMA.md` e o briefing da sua frente em `docs/fronts/<frente>.md`.
2. **Dono único:** edite somente `src/features/<sua-frente>/**` (e `docs/fronts/<sua-frente>.md` se precisar anotar decisões). Nunca edite `src/{app,domain,data,store,lib,ui}`, configs, `package.json` ou docs globais. Precisa de algo ali? Anote em `docs/coordination/requests-<frente>.md` e siga com um adaptador local.
3. **Sem novas dependências.** Use React, react-router-dom e o que já existe.
4. **Fidelidade:** o artefato (resumido em REQUISITOS.md) é a referência. Não simplifique nem descarte funcionalidade; desvios só com justificativa escrita em `docs/fronts/<frente>.md`.
5. **Lógica pura em `domain.ts`**, atualizadores em `actions.ts` (`(AppState) => AppState`), UI nos componentes. CSS da frente em `<frente>.css` com prefixo de classe próprio e só tokens `var(--…)`; reuse `ui/Pill`, `ui/Segmented`, classes `.page .card .btn .field .input .pill--*`.
6. **Testes junto do código.** Domínio: casos de borda e cada regra do REQUISITOS. UI: um teste de fluxo por visão. Use `vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 2, 10, 6))` para fixar "hoje" (= wireframes).
7. **Antes de reportar:** `npm run check` e `npm run build` verdes **na sua worktree**. Nada de `--no-verify`, nada de `git push`. Faça commits pequenos na sua branch `feat/<frente>` (mensagens em português, convencionais: `feat(mapa): …`).
8. **Subagentes (somente líderes):** no máximo 2 (Sonnet p/ UI e testes de UI; Haiku p/ auditoria/dados/docs). Dê a eles arquivos disjuntos, revise o que voltar antes de commitar.
9. **Relatório final** (≤ 25 linhas): o que foi feito por RF, testes (contagem), desvios/decisões, pedidos de mudança ao orquestrador, riscos conhecidos.
