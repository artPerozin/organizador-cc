# Frente SEMANA — dona de `src/features/semana/`
Requisitos: RF-S1…S8. Referência: `Semana-A.dc.html`, `Semana-B.dc.html`.
**Escreve:** `state.aulas`, `state.semestre`, `state.prefs.semana`. **Lê:** `materiasCursando`, `state.entregas` (somente leitura), `textoPeso`, `entregasDoDia`, `lib/datas`.
Entregáveis: `domain.ts` (aulas da semana, agrupar por matéria "Seg e Qua · 08:00–10:00", posição do bloco/linha "agora", validação fim>início, filtro por período do semestre, dias com entrega) · `actions.ts` (`adicionarAula`, `definirSemestre`; remover/editar aula se couber sem fugir do escopo) · visão grade · visão agenda (+ mini calendário + lista de matérias) · visão mês (ADR 0004) · formulário "Adicionar aula" · `semana.css` · testes.
Aceitação: (1) grade 07–21h Seg–Sáb com blocos nos horários do seed (MFO seg/qua 8–10, COM ter/qui 13–15, EDA II qua/sex 19–21); (2) semana de 30/11–05/12 com hoje fixado via fake timers; (3) chips de entrega no cabeçalho do dia; (4) agenda mostra "terminou" para aula já encerrada hoje; (5) mini calendário de dez/2026 com ponto vermelho exatamente nos dias 3, 4, 7, 10 e 14 (regra: dia do mês exibido com entrega **pendente**; entregues e dias de outro mês não marcam); (6) form valida e persiste; (7) navegação semana/mês/Hoje.
Dependências: lê `entregas` (contrato fixo). Não importa de `features/entregas`.

## Decisões e desvios (líder Semana)
- **Visões:** `Formato` Grade|Agenda (`prefs.semana`, persistido) × `Visualização` Semana|Mês (estado local; o contrato não tem campo — ver pedido). Navegação ‹ faixa › **Hoje** no cabeçalho na grade (A) e acima da lista na agenda (B); "Hoje" existe nas duas (RF-S1). Em Mês, a navegação vira mês a mês e o mini calendário some da agenda (duplicaria a navegação).
- **"+ Aula":** na grade o formulário está sempre visível (A) e o botão foca "Matéria"; na agenda (B não desenha o form) ele abre o cartão no topo da lateral, com "Fechar" que devolve o foco ao botão. "Período do semestre" fica no mesmo cartão, como em A.
- **Chips da grade = estado real** (como ADR 0004 faz no calendário): Lista 5 (30/11, pendente) aparece em Seg com anel vermelho e "(atrasada)" para leitor de tela, embora o wireframe A não a mostre — a agenda B mostra a mesma entrega como "atrasada". Entregue = riscado + "(entregue)".
- **Agenda:** omite dias sem itens (o Sábado some no B); semana vazia → "Nenhuma aula ou entrega nesta semana.". Texto à direita: entregue > atrasada (vermelho) > hoje/amanhã > `textoPeso` ("vale 30%"); aula: "terminou" só para aula de hoje com fim ≤ agora, senão sala · professor. Entrega sem hora → "sem horário", no fim do dia.
- **Sala obrigatória** (RF-S7 só marca professor como opcional; o placeholder "Opcional" é só do professor). Professor aparece no bloco e na agenda quando preenchido.
- **Remover aula** (extra permitido pelo briefing): "×" no bloco da grade com `confirm`. Edição não foi feita (remover + adicionar cobre).
- Aulas de matéria que deixou de ser "cursando" ficam ocultas, não apagadas. Horários fora de 07:00–22:00 são recortados na grade (completos na agenda/mês).
- **Período:** salva a cada mudança válida; término antes do começo mostra erro (`role=alert`) e não salva. Datas nas bordas contam como dentro.
- Tons dos blocos: os 3 cinzas do wireframe pela ordem da primeira aula da semana (MFO, COM, EDA II), em ciclo. `#D4D4D8` não é token → `color-mix` de tokens (pedido aberto).
- Botões ‹ › com 40 px (wireframe: 32/36) por RNF-1. A linha "agora" atualiza a cada 30 s.
- Testes de UI usam `vi.useFakeTimers({ shouldAdvanceTime: true })`: o `asyncWrapper` do Testing Library espera um `setTimeout(0)` real e trava com timers 100 % falsos do Vitest.
