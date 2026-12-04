# Plano da evolução v2

Dono do produto: Fable 5.2. Diagnóstico que sustenta este plano: `docs/DIAGNOSTICO.md`.

## Visão
Um organizador que o aluno abre todo dia e que continua correto por anos: responde "o que eu tenho hoje?", "o que vence?", "quanto preciso tirar?" e "como estou no curso?", e atravessa a virada de semestre sem faxina manual nem perda de histórico.

## Princípios
1. **Dado antes de tela.** Nenhum recurso novo entra antes de o salvamento ser seguro (sem sobrescrita silenciosa, com backup).
2. **Uma pergunta por tela.** Cada tela declara a pergunta que responde e a ação principal; o que não serve a isso sai.
3. **Menos visões, mais completas.** Visão duplicada é fundida; visão mantida tem todas as ações.
4. **Semestre é entidade.** Tudo que é do semestre vai para o histórico ao encerrar; nada some, nada se mistura.
5. **Sem recurso por enfeite.** Cada item abaixo cita o problema que resolve.

## Arquitetura da informação (alvo)
| Destino | Pergunta | Ação principal |
|---|---|---|
| **Hoje** (inicial) | O que tenho hoje e o que está pegando fogo? | Marcar entregue / lançar nota / registrar falta |
| **Semana** | Onde e quando tenho aula? | Ver a semana; cadastrar aula |
| **Entregas** | O que preciso entregar e até quando? | Criar e concluir entrega |
| **Notas** | Quanto preciso tirar para passar? | Lançar nota; simular |
| **Disciplinas** | Quem é o professor, onde está o material, quantas faltas tenho? | Abrir link; anotar; registrar falta |
| **Curso** (Mapa + Histórico) | O que já fiz, o que posso cursar, como estou? | Planejar matrícula; ver histórico |
| **Semestre / Dados** (ajustes) | — | Encerrar semestre; backup; conta |

## Requisitos funcionais novos
- **RF-H1 Hoje:** aulas do dia (sala, professor), atrasadas, vence hoje/amanhã, provas dos próximos 7 dias com "precisa de X", provas passadas sem nota (atalho para lançar), faltas em alerta.
- **RF-SM1 Semestres:** editar rótulo e período; assistente "Encerrar semestre" (média calculada, situação sugerida e editável: aprovado/reprovado/trancado; cria o próximo); desfazer o último encerramento; arquivar.
- **RF-SM2 Histórico:** por semestre (matéria, créditos, nota final, situação, avaliações), média ponderada por créditos com opção de incluir reprovações; no Mapa, "Cursei em 2026/2 · 7,8".
- **RF-D1 Disciplina no semestre:** nome real da optativa, professor, e-mail, sala padrão, links (Moodle, plano de ensino, Drive), anotações, faltas com limite de 25% das aulas previstas.
- **RF-E8 Estudo:** tipo de cartão "Estudo" no quadro (sem nota) para planejar sessões.
- **RF-E9 Prova não atrasa:** prova passada vira "aguardando nota".
- **RF-B1 Backup:** exportar/importar JSON; tela de erro com "baixar meus dados".
- **RF-C1 Conta:** recuperar senha, reenviar confirmação, sair só deste aparelho, apagar meus dados.
- **RF-N8 Notas:** simulador dentro do resumo; data da avaliação (da entrega vinculada); pesos ≠ 100% não afirmam resultado.

## Fusões e remoções (com justificativa)
- Semana "Mês" → removida (repete o Calendário de Entregas; aulas recorrentes em todo dia útil são ruído).
- Notas "Simulador" → o controle vai para o resumo; a visão geral das matérias vai para Hoje/Notas.
- Ordem manual dentro das colunas do quadro → removida (fazia o quadro parar de ordenar por prazo).

## Requisitos não funcionais
- **RNF-D** Nenhuma gravação na nuvem sem edição do usuário; conflito entre aparelhos detectado (`rev`) e resolvido com escolha explícita; estado inválido ou de versão futura = somente leitura.
- **RNF-M** Toda mudança de formato passa por migração pura, testada e aditiva.
- **RNF-A** WCAG 2.2 AA; teclado completo; 375–1440 px sem rolagem horizontal da página.
- **RNF-Q** `npm run check` e `npm run build` verdes; zero erros no console; domínio puro e testado.

## Fora do escopo (decidido)
Push/notificações, upload de arquivos, editor rico, editor visual de currículo, integração com Moodle/Google, gamificação, multiusuário. Motivo de cada um em `DIAGNOSTICO.md`.

## Roadmap
| Onda | Entrega | Estado |
|---|---|---|
| 0 | Diagnóstico (3 auditorias) | concluída |
| 1 | Fundação de dados v2: migração, validação por entidade, semestres (domínio), correções de regra, ErrorBoundary, backup (lógica) | concluída |
| 2 | Sincronização segura com a nuvem (`rev`, pendências, somente leitura, conta) + SQL versionado | concluída (falta o dono rodar o SQL — ver `docs/LOGIN.md`) |
| 3 | Design system novo + casca (navegação, tema) | concluída |
| 4 | Telas em paralelo: Hoje · Semana · Entregas · Notas · Disciplinas · Curso · Semestre/Dados | concluída (as 4 equipes integradas em `evolucao/v2`) |
| 5 | Integração e passe `/unslop` em todas as telas (pedido do dono em 04/12) | concluída: 10 telas conferidas em 1440/375 px, claro e escuro, sem rolagem horizontal nem erro de console. Passe `/unslop` em modo polimento (decisão do dono em 04/12: manter a identidade Konvex — gradiente do herói, sombras azuladas, rótulos-olho em maiúsculas, peso 700); auditoria achou a grade de 4 px, ícones, raios e movimento em ordem e só uma frase de estado vazio com ponto final, corrigida |
| 6 | Auditoria independente, QA no navegador, refinamento, docs | concluída, com pendências listadas em `docs/STATUS.md` |

## Dependem do dono do repositório (não posso fazer por você)
- Rodar os SQL de `supabase/migrations/` no painel do Supabase, na ordem indicada em `docs/LOGIN.md`.
- `git push` / deploy.
