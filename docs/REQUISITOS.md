# Requisitos — extraídos do artefato de referência

Fonte: canvas "Organizador da Faculdade — Wireframes" (https://claude.ai/artifact/J6ukVtkpe23vPJpaMu32qJ), 8 artboards:
`Main` = Mapa·A, `Mapa-B`, `Semana-A`, `Semana-B`, `Entregas-A`, `Entregas-B`, `Notas-A`, `Notas-B`.
Produto: organizador acadêmico pessoal de um aluno de Ciência da Computação (9 fases, 54 matérias, pt-BR).
**A e B são alternativas de layout do mesmo módulo. Decisão (ADR 0002): implementar as duas como visões alternáveis, sem descartar nenhuma.**

## Navegação global (todas as telas)
- RF-G1 Barra lateral fixa com 4 destinos: Mapa de matérias, Grade da semana, Entregas e provas, Notas; item atual marcado (`aria-current`).
- RF-G2 Botão expandir/recolher menu (recolhido = só ícones; expandido = ícone + nome). Preferência persistida.
- RF-G3 Cabeçalho "Organizador CC". Layout em cartões sobre fundo cinza; paleta zinc + tons de status (tokens em `src/ui/tokens.css`).
- RF-G4 Estado persistido no navegador (localStorage); sem backend/login (nada no artefato pede).

## Mapa de matérias (Mapa·A, Mapa·B) — front `mapa`
- RF-M1 Currículo de 54 matérias em 9 fases; créditos por matéria; código, sigla, nome.
- RF-M2 Estado por matéria: Cursei / Cursando / Não cursei (usuário marca). Estado exibido derivado: **cursei, cursando, pode cursar, ainda não pode**.
- RF-M3 Regras: "Pode cursar" ⇔ todos os pré-requisitos "cursei" **e** (se `minCreditos`) créditos cursados ≥ mínimo **e** não é optativa. Bloqueio explica o motivo: `Falta: X, Y` · `Precisa de 120 créditos (você tem N)` · `Escolha qual optativa vai fazer`. Optativas ficam sempre "ainda não pode" até serem marcadas.
- RF-M4 Progresso "Créditos cursados N de TOTAL" com barra; legenda com contagem por estado.
- RF-M5 Seleção de matéria (clique): destaca selecionada (anel), pré-requisitos (contorno sólido), o que ela libera (tracejado), demais atenuadas.
- RF-M6 Painel de detalhe: código · fase · créditos, nome, pílula de estado, motivo, listas de Pré-requisitos e Libera (cada item navega para aquela matéria), botões Cursei/Cursando/Não cursei (recalculam tudo).
- RF-M7 **Visão A (por fase):** 9 colunas de cartões + painel lateral (empilha em tela estreita).
- RF-M8 **Visão B (por área × fase):** 6 faixas de área (Programação e dados, Matemática, Teoria da computação, Sistemas e hardware, Software e pesquisa, Extensão e optativas) × 9 fases; **mostra só a trilha** (ancestrais transitivos em azul sólido, dependentes tracejados, setas conectando); frase de trilha ("Ainda falta X, Y (n de m feitas)"); botão "Mostrar todas as ligações / Esconder as outras ligações".
- Dados-semente: 21 cursadas, 3 cursando (MFO, COM, EDA II). Seleção inicial: TEG.

## Grade da semana (Semana·A, Semana·B) — front `semana`
- RF-S1 Navegação semana anterior/próxima/Hoje; faixa "30/11 – 05/12" (semana Seg–Sáb).
- RF-S2 **Visão grade (A):** colunas Seg–Sáb, linhas 07:00–21:00, coluna de hoje destacada ("· hoje"), linha "agora", blocos de aula (sigla, nome, horário, sala); no topo do dia, chips de entregas/provas do dia (Lista/Prova…).
- RF-S3 **Visão agenda (B):** lista dia a dia (Segunda…Sábado) com aulas e entregas ordenadas por hora; tipo em pílula (Aula/Lista/Trabalho/Prova); hoje destacado; aula já encerrada hoje = "terminou"; entrega atrasada em vermelho; "amanhã"/"vale 30%" como texto auxiliar.
- RF-S4 Mini calendário mensal (Dom–Sáb) com navegação de mês, hoje marcado, ponto vermelho em dia com entrega/prova; legenda.
- RF-S5 Lista "Matérias em {semestre}" com dias e horários agrupados ("Seg e Qua · 08:00–10:00").
- RF-S6 Alternador Semana/Mês e botão "+ Aula". (Conteúdo do "Mês" não desenhado → ADR 0004.)
- RF-S7 Adicionar aula: matéria (só as cursando), dia, início, fim, sala, professor (opcional). Validação: fim > início.
- RF-S8 Período do semestre: começa/termina (datas). Aulas só aparecem dentro do período quando definido.

## Entregas e provas (Entregas·A, Entregas·B) — front `entregas`
- RF-E1 **Visão lista (A):** grupos Atrasadas / Esta semana / Próximas / Entregues (esconde grupo vazio) com contagem; título "N pendentes".
- RF-E2 Regra de grupo: pendente com data < hoje = atrasada; senão até domingo da semana de hoje = esta semana; senão próximas. Entregue vai para "Entregues" (título riscado).
- RF-E3 Checkbox marca/desmarca entregue (recalcula grupos, contagem, rótulo "entregue").
- RF-E4 Cada item: título · matéria, pílula de tipo, data "Seg 30/11 · 23:59", relativo (amanhã, em N dias, atrasada há N dias — vermelho), peso ("vale 30%" / "parte de Listas (20%)").
- RF-E5 Filtros: chips Todos/Listas/Trabalhos/Provas (`aria-pressed`) e select de matéria.
- RF-E6 Formulário "Nova entrega": título, matéria, tipo (Lista/Trabalho/Prova), data, hora, "Vale nota" + "Avaliação em Notas" (avaliações da matéria + "Nova avaliação…" que cria a avaliação em Notas), observação.
- RF-E7 **Visão calendário (B):** mês navegável, chips coloridos por tipo, atrasada com anel vermelho, hoje em círculo; legenda; painel "Próximos 7 dias"; banner "N atrasada(s): …"; botão "+ Nova entrega".
- Dados-semente: 7 entregas dos wireframes (ver `src/data/seed.ts`).

## Notas (Notas·A, Notas·B) — front `notas`
- RF-N1 Abas por matéria cursando. Tabela de avaliações: nome, peso (%), nota (0–10), pontos na média (peso×nota/100), situação (lançada/pendente), remover; adicionar nova avaliação (nome+peso).
- RF-N2 Aviso quando pesos ≠ 100%.
- RF-N3 Resumo: média até agora (sobre o peso já lançado), pontos garantidos (de 10), barra com marca em 6,0, pílula Tranquilo/Atenção/Em risco, mensagem.
- RF-N4 Regra de mensagem/pílula (meta 6,0): sem peso restante → "Média final X, passou/abaixo de 6,0"; já garantiu → "Você já garantiu a média 6,0" (Tranquilo); precisa >10 → "Não dá para chegar a 6,0 só com o que falta" (Em risco); senão "Precisa de média X no que falta (R% do peso)" com X≤6 Tranquilo, ≤8 Atenção, >8 Em risco.
- RF-N5 Card "Regra de aprovação: Média ≥ 6,0 e frequência ≥ 75%" (informativo; frequência não é rastreada).
- RF-N6 **Visão geral + simulador (B):** um cartão por matéria (garantido, média parcial, barra, mensagem) com slider 0–10 passo 0,5 "E se eu tirar X no que falta (R%)?" → "Média final Y · passa/não passa"; botão "+ Lançar nota".
- RF-N7 Números formatados pt-BR (vírgula, 2 casas). Entrada aceita vírgula ou ponto.

## Não funcionais
- RNF-1 Acessibilidade: controles reais (`button`, `label`+`input`), nome acessível em ícones, foco visível, alvos ≥ 40–44 px, contraste AA, estado nunca só por cor (glifo/texto).
- RNF-2 Responsivo de 375 px a 1440 px; tabelas/grades largas rolam em caixa; sem rolagem horizontal da página.
- RNF-3 pt-BR em toda UI; datas dd/mm; semana começa segunda (grade) / domingo (calendários mensais).
- RNF-4 Persistência local resiliente (JSON inválido/indisponível → estado inicial). Sem rede além da fonte Inter.
- RNF-5 TypeScript estrito; lógica de domínio pura e testada (Vitest); UI testada com Testing Library.
- RNF-6 Fidelidade visual: mesmos tokens/estados dos wireframes; consistência entre as quatro telas (um só CSS base).
