# Pedidos da frente Notas ao orquestrador

1. ~~**Token `--border-mid: #D4D4D8`**~~ — resolvido no design system v2 (`--border-mid` é derivado de `--line`/`--line-strong`); Notas v2 não usa mais.

2. **(v2, feito na branch da equipe Notas + Disciplinas) `src/app/integracao.test.tsx`.** A Notas v2 não tem mais abas por matéria: a visão geral é uma lista de links (uma linha por matéria). As 3 asserções `getByRole('tab', { name: 'TEG' })` viraram `getByRole('link', { name: /^TEG / })`. Mudança mínima, só nas linhas de Notas, para `npm run check` ficar verde; confirme ao integrar (se outra equipe mexer no mesmo teste, as linhas são independentes).

3. **`prefs.notas` sem uso.** A fusão Tabela/Simulador (PLANO.md) aposentou a preferência; o tipo `Preferencias.notas` e `prefsPadrao().notas` ficaram intactos (não editei `domain/types.ts` nem `data/seed.ts`). Pode remover numa migração de preferências quando convier.

4. **URL estável da matéria em Notas:** `#/notas?m=<materiaId>` (ex.: `#/notas?m=COM`). Hoje, Disciplinas e Semana podem linkar direto. `#/disciplinas/<materiaId>` é a ficha da disciplina.

5. **Rolar ao topo ao trocar de rota (casca).** Ir da lista para a matéria/disciplina (`?m=` ou `/:id`) mantém a rolagem da tela anterior. Hoje as listas são curtas e quase não aparece, mas o certo é a casca (`src/app/Shell.tsx`) zerar a rolagem quando `pathname`/`search` mudam (sem `scrollTo` em jsdom: use `window.scrollTo?.(0, 0)`).
