# Frente ENTREGAS — dona de `src/features/entregas/`
Requisitos: RF-E1…E7. Referência: `Entregas-A.dc.html`, `Entregas-B.dc.html`.
**Escreve:** `state.entregas`, `state.prefs.entregas` e (exceção) acrescenta `Avaliacao` em `state.notas[materiaId]` via "Nova avaliação…". **Lê:** `materiasCursando`, `state.notas`, `textoPeso`, `lib/datas`.
Entregáveis: `domain.ts` (grupo atrasada/semana/próxima/entregue, relativo, filtros, próximos 7 dias, atrasadas) · `actions.ts` (`adicionar`, `alternarEntregue`, `criarAvaliacao`) · visão lista · formulário · visão calendário · `entregas.css` · testes.
Aceitação: (1) seed com hoje=02/12/2026 produz grupos Atrasadas(1: Lista 5 EDA II)/Esta semana(2)/Próximas(3)/Entregues(1) e "6 pendentes"; (2) toggle move item entre grupos; (3) filtros por tipo e matéria; (4) formulário valida (título, matéria, tipo, data obrigatórios) e a nova entrega aparece nas duas visões; (5) "Vale nota" habilita/desabilita avaliação; "Nova avaliação…" cria avaliação em Notas e vincula; (6) calendário: chips por tipo, anel vermelho em atrasada, painel "Próximos 7 dias" (03/12, 04/12, 07/12 no seed), banner de atrasadas; (7) legenda e a11y.
Dependências: contrato `notas` (somente append de Avaliacao). Não importa de `features/notas`.

## Decisões e desvios (líder Entregas)
- **Visões:** `Segmented` "Visão" (Lista | Calendário) no cabeçalho, persistido em `prefs.entregas` (ADR 0002).
- **Grupo (RF-E2):** semana = Seg–Dom da semana de hoje (`inicioSemana` + 6); hoje entra em "Esta semana". "N pendentes" conta todas as entregas (ignora filtros), como no artefato; singular "1 pendente".
- **Calendário:** `<table>` com `<caption>` (mês) para leitor de tela; tipo/atrasada/entregue também em texto oculto (`.ent-sr`) — estado nunca só por cor. Entregues aparecem riscadas (o artefato não mostra o caso). Dias de outro mês usam `--muted` em vez de `#A1A1AA` (contraste AA).
- **"+ Nova entrega" (B):** o artefato só mostra o botão; abre o mesmo formulário da visão A na coluna lateral (com "Cancelar"), foco vai para Título e volta ao botão ao fechar/salvar.
- **Painel "Próximos 7 dias":** pendentes de hoje até hoje+7. Linha auxiliar mostra peso só para Prova/Trabalho ("em 2 dias · vale 30%"); Lista mostra só o relativo ("amanhã"), como no artefato.
- **Formulário:** matéria pré-selecionada (1ª cursando, como o select do artefato); avaliações = todas de `notas[materia]` (o artefato mostra um recorte ilustrativo) + "Nova avaliação…", que exige o nome e cria `{id, nome, peso:0, nota:null}` com id `<materia>-avN` sem reaproveitar ids ainda vinculados. Erros: `aria-invalid` + `aria-describedby`, foco no 1º campo inválido, erro some ao editar; confirmação em `role=status`.
- **Ordem das matérias** nos selects = `materiasCursando` (ordem do currículo: EDA II, COM, MFO), não a do artefato (MFO, COM, EDA II).
- **Select de matéria do filtro** tem nome acessível "Filtrar por matéria" (rótulo visível "Matéria") para não colidir com o do formulário.

## Redesign (2026-12-02) — exceções autorizadas pelo dono do produto
- Pedido direto do usuário sobrepõe o `AGENTS.md` (itens 2 e 3): editados `src/ui`, `src/domain/types.ts`, `src/data/seed.ts` e adicionada a dependência **sweetalert2**.
- Visão **Lista** substituída por **Quadro** estilo Trello (A fazer / Em andamento / Entregue); `prefs.entregas` agora é `'quadro' | 'calendario'` (valor antigo `'lista'` cai no quadro).
- `Entrega` ganhou `etapa?` e `ordem?` (opcionais, compatíveis com dados salvos). Novas ações: `editar`, `remover`, `mover`. Excluir entrega não apaga a avaliação/nota em Notas.
- Confirmações e avisos passam por `src/ui/feedback.ts` (SweetAlert2); sem `window.confirm`.
- Shortcut: listas fixas (sem criar/renomear listas) e arrastar só com mouse; no toque/teclado usa-se "Mover para" no detalhe do cartão.
- **Dados v2 (equipe de Arquitetura/Dados):** `Entrega.ordem` saiu; o quadro sempre ordena por data/hora (`porPrazo`, sem hora = fim do dia) e arrastar só troca a coluna (`mover(id, coluna)`). `alternarEntregue` saiu (código morto). Prova passada sem marcar fica em "aguardando nota", não em "Atrasadas". Tipo `Estudo` existe no modelo (nunca vale nota) mas ainda não está no formulário/filtros (`TIPOS`).

## v2 (equipe de tela Semana + Entregas, 2026-12) — substitui as decisões acima onde conflitam
- **Quadro sempre por prazo**; Entregue ao contrário (mais recentes primeiro) e limitado a 5 + "Ver todas (N)". Faixa "N atrasadas" no topo de A fazer. Cartão: ponto + sigla, tipo em Tag neutra, título, prazo **relativo** em destaque, data completa e peso secundários; nome acessível completo ("Lista 5 · EDA II, Lista, atrasada há 2 dias, Seg 30/11 · 23:59 · parte de Listas (20%)").
- **Mover sem arrastar:** círculo "Concluir"/"Reabrir", botão "Mover … para Em andamento" (aparece no hover/foco; sempre visível no toque) e "Mover para" (Segmented, imediato) no diálogo.
- **Prova passada** = "aguardando nota" (tom de atenção) + "Lançar nota" → `#/notas?m=<id>`.
- **Diálogo único** (`DialogoEntrega`, exportado para Semana/Hoje): padrões Lista, hoje+7, 23:59, matéria do filtro ativo (ou a do dia clicado no calendário); "Nova avaliação…" pede nome **e peso**; Estudo esconde a nota. Validação no blur só de campo já mexido e no salvar (foco no 1º inválido). "Concluir" no diálogo salva as edições e conclui. Excluir com `confirmarExclusao` + toast Desfazer (`restaurar`).
- **Calendário:** chips neutros com ponto da matéria; atrasada/aguardando com texto na 2ª linha (a sigla vai para o nome acessível); dia vazio cria entrega naquela data (atalho de mouse/toque; no teclado, "Nova entrega"). Painel: Atrasadas e "Próximos 7 dias" (hoje até hoje+6).
- Filtros (tipo, incluindo Estudo, e matéria) ficam na página e valem nas duas visões; vazio por filtro oferece "Limpar filtros".
