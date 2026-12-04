# Frente CURSO (v2) — `src/features/curso/**` + `src/features/mapa/**`

`#/curso` = abas **Mapa** | **Histórico** no cabeçalho (`role=tablist`, setas ←/→; aba na URL `?aba=historico`). A rota aponta para `features/curso`; `features/mapa` exporta a aba Mapa.

## Decisões
- **h1 acompanha a aba** ("Mapa de matérias" / "Histórico"); olho "Curso"; contexto real ("84 de 214 créditos · 21 cursadas · 3 cursando"), mesmo durante a simulação. A barra de progresso de créditos saiu: o número está no contexto e no Histórico.
- **Por fase:** cartão = sigla (display 600) + glifo SVG; o nome fica no painel e no nome acessível (em 60–80 px de coluna não cabe sem cortar palavra). Colunas `minmax(0,1fr)`; container query põe o glifo abaixo da sigla quando a coluna tem < 76 px (1280). Abaixo de 940 px de conteúdo o painel desce para baixo da grade; abaixo de 900 px de tela as fases viram linhas de cartões (sem rolagem lateral).
- **Por área:** geometria reduzida para caber em 1280 (`GEO` 120/90/78×44; largura 938). Detalhe continua em faixa acima do diagrama no desktop (painel lateral de 340 px obrigaria rolar o diagrama até em 1440); mesma linguagem visual do painel (itens retangulares de 44 px). Rótulos de faixa/fase são `aria-hidden` e entram no nome do nó ("(Matemática, 2ª fase)").
- **Celular:** tocar na matéria abre `Dialog` (folha inferior) com o detalhe; Marcar fica no rodapé da folha.
- **Marcar:** avisos em `avisoAoMarcar` (puro). Sair de Cursando com dados conta aulas/entregas/avaliações e, se houver nota, lembra de encerrar o semestre em Ajustes; Cursando numa "ainda não pode" pergunta "Marcar mesmo assim" (optativa não avisa: marcar é escolher). Dica fixa no painel com link para Ajustes enquanto a matéria tem nota lançada. Toast com Desfazer em toda marcação.
- **Simulação (M4):** alternador local (não persiste, não grava); aviso `role=status` lista as que contam como cursadas e o que passa a poder cursar; pílula ganha "(simulação)" quando o estado difere do real; Marcar continua sobre o dado real.
- **Teclado (C8):** roving tabindex nas duas visões (`vizinho` puro: ←/→ coluna mais próxima, ↑/↓ mesma coluna). A grade é uma parada de Tab; o próximo Tab cai no painel.
- **Grade com nome de optativa:** o cartão mostra a sigla do currículo (OP I); o nome dado aparece no painel e no nome acessível. Depois de encerrar o semestre, o nome vem da ficha congelada no histórico.
- **Histórico:** "Cursadas antes de usar o histórico" = "Cursei" sem aprovação registrada; a soma com os aprovados do histórico fecha com o total de créditos (testado). Links da ficha só viram `<a>` se forem http(s).
