# STATUS — evolução v2 (branch `evolucao/v2`)

Ondas 0 a 6 de `docs/PLANO.md` concluídas em 04/12/2026. `npm run check` (464 testes) e `npm run build` verdes.

## Conferido no navegador
- 10 telas (Hoje, Semana, Entregas, Notas, Notas da matéria, Disciplinas, Disciplina, Curso/Mapa, Curso/Histórico, Ajustes) em 1440 e 375 px, claro e escuro: sem rolagem horizontal, sem erro de console.
- Fluxos clicados: criar entrega com avaliação, concluir e desfazer em Hoje, lançar nota, registrar falta, encerrar semestre (3 passos) e reabrir.

## Auditoria independente (04/12)
Sem achado crítico: nenhuma perda de dados nem gravação indevida na nuvem. Migração v1→v2, restauração de backup, sair e apagar conta sem defeito.

Corrigidos:
- Ficha de disciplina criada e esvaziada não bloqueia mais "Reabrir semestre".
- Nota digitada na tabela de Notas marca a prova vinculada como feita (antes só o diálogo "Lançar nota" marcava; Entregas e Semana seguiam em "aguardando nota").
- Número-chave de Notas mostra "não alcança 6,0" quando precisaria de mais que 10.
- "Próximos 7 dias" de Entregas termina no mesmo dia que o de Hoje (hoje+7).
- O assistente de encerramento não anuncia sucesso se as matérias mudaram em outra aba.

## Pendências (decisão do dono ou trabalho maior)
1. **Matéria tirada de "Cursando" antes de encerrar** fica fora do histórico, e suas aulas, entregas e notas voltam se ela for marcada "Cursando" num semestre seguinte. É o contrato atual (testado; o Mapa avisa ao tirar). Alternativa: o encerramento levar essas matérias também, sugerindo "trancado".
2. **Faltas são um contador sem data:** "Faltei" na mesma aula pode contar duas vezes (voltando a Hoje ou pela Semana), e o "Desfazer" do toast depois do botão "Desfazer falta" tira uma falta a mais. Corrigir de verdade pede guardar faltas por data e aula (migração).
3. **Encerramento com notas incompletas** já vem com "Aprovado" e a média parcial preenchidos (há o rótulo "Média parcial", mas a sugestão afirma resultado).
4. "Baixar meus dados" da tela de erro, se o app quebrar antes da primeira renderização, gera um arquivo que "Restaurar backup" não aceita.
5. Semana: a semana exibida é fixada ao abrir a tela (aba aberta de sábado para segunda segue na anterior).
6. A verificar contra o Supabase: envio que passa de 10 s mas chega ao servidor pode virar falso aviso de conflito (não perde dados).
7. Sobras de contrato: `Preferencias.notas` e `semanaPeriodo` sem uso; tema sem opção "sistema".

## Dependem do dono
Rodar os SQL de `supabase/migrations/` (ordem em `docs/LOGIN.md`), `git push` e deploy.
