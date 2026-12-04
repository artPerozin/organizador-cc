# Frente HOJE (v2) — dona de `src/features/hoje/`

## Decisões e desvios
- **Frase do herói** (`fraseDoDia`): aula em andamento › próxima aula de hoje › "Sem mais aulas hoje." › (dia sem aula) próxima entrega "seg 07/12 às 23:59" › "Sem aulas hoje e nada marcado.". Sem matérias: "Sem aulas nem entregas por enquanto." (o resto da tela mostra o estado vazio com a ação).
- **Agenda:** entregas sem hora vão para o fim do dia; entregues somem. Prova cuja hora já chegou fica atenuada (`passou`) e sem botão de concluir — prova vai para "Aguardando nota" no dia seguinte, não se marca à mão.
- **"Faltei"** só aparece em aula que já começou (falta em aula futura não faz sentido); vira "Desfazer falta" com `aria-pressed`.
- **"precisa de X"** arredonda para cima com uma casa (6,333 → 6,4): o que o aluno precisa nunca sai menor do que é.
- **Concluir:** linha sai em 420 ms (0 com movimento reduzido), depois `flushSync` e foco na próxima linha (ou anterior, título da seção, próxima seção). Toast com Desfazer.
- **Lançar nota** sem avaliação vinculada: marca a prova como feita e leva a Notas (não há onde lançar aqui).
- **Suas matérias:** ordem por risco = máx(risco da nota, risco das faltas); empate: quem precisa de mais nota primeiro.
- `MESES` abreviados ficam locais em `domain.ts` (ver pedido em `requests-hoje.md`).
