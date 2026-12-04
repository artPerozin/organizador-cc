# Auditoria UI/UX + Acessibilidade — Organizador CC (branch `evolucao/v2`, commit ebb4667)

Auditoria somente leitura: nenhum arquivo do repositório foi alterado.

## Como foi feita

- **O Playwright MCP não funcionou.** O servidor MCP exige o canal `chrome` (`/opt/google/chrome/chrome` não existe). Por isso usei o `playwright-core` 1.66 que já estava no cache do npx, com o Chromium 1255 do `~/.cache/ms-playwright`, em scripts Node no scratchpad. O efeito é o mesmo: navegação real, teclado, árvore de acessibilidade (`ariaSnapshot`), medições no DOM e capturas.
- App em `npx vite --port 5199`, modo local (sem `.env.local`) e dados de exemplo. Data real do relógio: **sexta, 04/12/2026**, portanto Lista 5 e Lista 6 aparecem atrasadas.
- Cobertura: 4 rotas × 2 visões (mais o período Mês da Semana), em 1440×900 e 375×812, nos temas claro e escuro. Também testei 1280 e 1024 para encaixe, os fluxos de criar, editar, excluir e validar, Tab/Enter/Esc, foco nos modais, console, rolagem horizontal, contraste calculado e estados vazios (sem matérias "cursando").
- **Capturas** em `/tmp/claude-1000/s/199209284750/scratchpad/diag/shots/`. Prefixos: `d-` = 1440, `m-` = 375, `d1280-` = 1280; depois vem `claro` ou `escuro`. Abaixo cito só o nome do arquivo.
- Observação sobre o locale: o Chromium headless rendeu `<input type=date/time>` em en-US (`mm/dd/yyyy`, `08:00 AM`). Isso **não** é bug do app (o `<html lang="pt-BR">` está correto). O campo de hora estreito, porém, corta qualquer formato com AM/PM (`08:00 A`).
- **Console:** nenhum erro nem aviso em todas as rotas e fluxos; só as mensagens de debug do Vite e do React DevTools.

---

## A. Por tela e visão

### A1. Mapa · Por fase (`d-claro-mapa-fase.png`, `d-escuro-mapa-fase.png`, `m-claro-mapa-fase.png`)
**Pergunta do aluno:** "O que já cursei, o que posso cursar no próximo semestre e por que não posso cursar X?" **Ação principal:** selecionar uma matéria e marcá-la como Cursei, Cursando ou Não cursei.

Problemas:
1. **A grade não cabe na tela.** O `.mapa-grade-box` precisa de rolagem horizontal interna de **26 px em 1440**, **186 px em 1280** e 138 px em 1024 (medido). Em 1440 a 9ª fase aparece cortada: "OP IV ×", "ATC ○". A visão principal do módulo esconde uma coluna inteira no notebook mais comum.
2. **Nomes cortados no meio da palavra:** 17 de 54 cartões ("Programaçã", "Complexida de…", "Empreendec em…", "Computaçã"). O `line-clamp` só põe reticências na última linha, e palavras longas vazam pela lateral sem `overflow-wrap`/`hyphens` (`d-claro-mapa-glifo-zoom.png`).
3. **O glifo de "Cursando" (◐) fica ilegível.** O Inter não tem esse caractere; o fallback rende um meio-disco de cerca de 5 px que parece "‹" (`d-claro-mapa-glifo-zoom.png`). O "estado nunca só por cor" (RNF-1) falha na prática para esse estado.
4. **Cartões atenuados ficam com contraste baixo demais.** A seleção aplica `opacity:.55` a cerca de 45 cartões; o texto resultante tem **2,73:1** (cursei), 2,83:1 (bloqueada) e 3,34:1 (pode cursar) no tema claro. Logo depois de selecionar, o mapa vira uma mancha lavada, e são botões ativos.
5. A legenda de relação (`pré-requisito` / `libera`) é uma caixinha azul solta no canto direito, alinhada a nada, com o mesmo azul do foco.
6. **Painel de detalhe:** "Não cursei" quebra em duas linhas dentro do botão; as listas "Libera" truncam o nome ("Comple…", "Processa…"), sendo que a sigla já basta; há muito espaço vazio abaixo da grade (cerca de 200 px).
7. **Em 375 px, ao tocar num cartão o detalhe abre fora da tela** (`top = 849 px` com viewport de 812; `m-claro-mapa-tap.png`). Não há rolagem até o detalhe nem *bottom sheet*, então o toque parece não ter feito nada.
8. **Teclado:** são 54 paradas de Tab antes de chegar ao painel; "Cursei" só é alcançado na ~67ª tecla (ver C).

### A2. Mapa · Por área (`d-claro-mapa-area.png`, `d-escuro-mapa-area.png`, `m-claro-mapa-area.png`)
**Pergunta:** "Qual é a trilha até X e o que X destrava?" **Ação:** selecionar e marcar.

É a visão mais forte do produto: a trilha com setas responde à pergunta de um jeito que a visão por fase não responde. Problemas:
1. Nós atenuados (`opacity:.45`) ficam com **2,18–2,20:1** no claro; no escuro, 3,4–3,6:1.
2. As faixas "Software e pesquisa" e "Extensão e optativas" ficam abaixo da dobra em 900 px, e o diagrama rola dentro da página sem indicação.
3. A faixa "Matéria selecionada" repete o mesmo conjunto de botões do painel A, mas em layout horizontal. Os chips "Requer/Libera" têm altura de 40 px e formato de pílula; os botões Cursei/Cursando/Não cursei são retângulos. São duas linguagens visuais na mesma faixa.
4. **Para leitor de tela:** os rótulos de área e de fase viram um bloco de texto corrido ("Programação e dados Matemática … 1ª fase 2ª fase …"); os nós não têm associação com área nem fase (ver C).
5. Em 375 px a faixa de detalhe ocupa a primeira tela inteira e o diagrama começa no pé da página (`m-claro-mapa-area.png`).

### A3. Semana · Grade (`d-claro-semana-grade.png`, `d1280-claro-semana-grade.png`, `m-claro-semana-grade.png`)
**Pergunta:** "Onde preciso estar, e quando, nesta semana?" **Ação:** navegar entre semanas (e, raramente, adicionar uma aula).

1. **Barra de ferramentas sobrecarregada:** 2 Segmented, "+ Aula", ‹, faixa, › e "Hoje" (9 controles) numa linha só, todos com o mesmo peso visual. O botão primário "+ Aula" fica entre dois toggles e a navegação.
2. **Um formulário "Adicionar aula" fica sempre aberto** e ocupa cerca de 25% da largura, para uma ação feita poucas vezes por semestre. O "+ Aula" só move o foco para ele. Ainda dentro dele está **"Período do semestre"**, que é configuração, não parte de adicionar aula.
3. **Os valores padrão do formulário são exatamente uma aula existente** (MFO, Segunda, 08:00–10:00). Salvar com eles dispara "Horário sobreposto" (verificado). O campo Sala é obrigatório (por RF-S7), o que atrapalha quem ainda não sabe a sala.
4. **Os blocos de aula cortam texto:** 4 de 6 estouram a altura ("Estrutura / de / Dados II / 19:00–" cortado). O `padding-right:60px` reservado para ✎ e × espremem o nome em cerca de 50 px.
5. **Todas as aulas são cinza** (3 tons de cinza com contraste quase igual entre si). Não existe identidade por matéria, que é exatamente a forma como o aluno lê uma grade.
6. "Hoje" só destaca a célula do cabeçalho; a coluna do dia não fica marcada. A linha "agora" é o único sinal no corpo.
7. Faixa 07:00–21:00 fixa: com as aulas reais (08–10, 13–15, 19–21), cerca de 60% da altura fica vazia. Em 1280 a grade ainda precisa de 98 px de rolagem horizontal.
8. **375 px:** a coluna de hoje (sexta) fica fora da tela (`left = 554 px`); o aluno abre e vê segunda e terça. O formulário fica depois de cerca de 700 px de grade.

### A4. Semana · Agenda (`d-claro-semana-agenda.png`, `m-claro-semana-agenda.png`, `m-escuro-semana-agenda.png`)
**Pergunta:** "O que tenho hoje e amanhã, em ordem?" **Ação:** ler; editar uma aula.

1. Um cartão por dia, seis cartões empilhados: excesso de caixas para o que é uma lista com cabeçalhos de dia.
2. **A navegação de semana muda de lugar:** no cabeçalho na Grade, dentro da coluna na Agenda.
3. **Mini calendário com falsa affordance:** os dias parecem clicáveis mas não são, e o mês dele navega independente da semana mostrada.
4. Pontos **vermelhos** marcam *qualquer* entrega ou prova (vermelho deveria ser só atraso).
5. **375 px:** a agenda, que é o conteúdo principal, aparece depois do mini calendário e da lista de matérias (cerca de 700 px); na primeira tela só se vê o calendário (`m-claro-semana-agenda.png`).
6. O ✎ (editar) aparece só nas aulas; nas entregas não há nenhuma ação (não dá para marcar como entregue daqui).
7. **Estado vazio** (`d-claro-vazio-semana.png`): "Nenhuma aula ou entrega nesta semana." sem CTA; "Matérias em 2026/2 — Nenhuma matéria marcada como cursando." sem link para o Mapa.

### A5. Semana · Mês (Grade ou Agenda) (`d-claro-semana-grade-mes.png`, `d-claro-semana-agenda-mes.png`)
**Pergunta:** "Como está o mês?" Na prática, **duplica o calendário de Entregas**.
1. A matriz 2×2 (Grade|Agenda × Semana|Mês) tem um eixo morto: em Mês, "Grade" e "Agenda" mostram o mesmo calendário, mudando só a coluna lateral. O título continua "Grade da semana" mostrando um mês.
2. Os dias fora do mês (29 e 30/11) aparecem vazios, embora 30/11 tenha aula e uma Lista atrasada, que somem.
3. Chips "Trabalho 2 · C…" truncados; aulas em texto 11 px sem cor por matéria.

### A6. Entregas · Quadro (`d-claro-entregas-quadro.png`, `d-escuro-entregas-quadro.png`, `m-claro-entregas-quadro.png`)
**Pergunta do aluno:** "O que vence primeiro e o que está atrasado?" **O quadro responde outra pergunta:** "em que estado está cada coisa?". **Ação:** criar, abrir ou mover.

1. **O tempo, que é o eixo principal, sumiu.** A lista por tempo (Atrasadas / Esta semana / Próximas, RF-E1) foi trocada por A fazer / Em andamento / Entregue. O atraso agora é só um selo vermelho na data. Para provas, "Em andamento" não faz sentido.
2. **Títulos indistintos:** três cartões "Prova 2"; a matéria (o que diferencia) aparece em 12 px antes da data.
3. **A cor do tipo contradiz o resto do app:** Lista = faixa **verde** (verde também significa "entregue" e "cursei"), Trabalho = dourado, Prova = azul. No Calendário a mesma Lista é pílula branca contornada e o Trabalho é cinza (`d-claro-entregas-cal.png`).
4. O ícone de "peso" (ıl 20%) é críptico; o de "observação" (≡) só tem `title`.
5. Três colunas fixas de 288 px deixam metade da tela vazia em 1440.
6. **Três formas de criar a mesma coisa:** "+ Nova entrega" (modal), "+ Adicionar um cartão" (quick-add na coluna) e, no Calendário, um painel inline.
7. **Quick-add** (`d-claro-entregas-quickadd-erro.png`): textarea de 2 linhas mais 3 selects espremidos e um "✕" sem texto; o erro "Informe o título." aparece **abaixo** dos selects, longe do campo. Na lista, o formulário empurra o último cartão para baixo do scroll da coluna.
8. **Arrastar** é a interação principal. Existe alternativa por teclado ("Mover para" no modal), mas o texto vazio "Arraste um cartão para esta lista" promete algo que no celular (HTML5 DnD) quase não funciona.
9. **Modal "Nova entrega"** (`d-claro-entregas-modal-erros.png`): **sem nenhum padrão.** Tipo e Data vêm vazios, então enviar sem preencher dá 3 erros. A textarea "Observação" recebe `padding-left:34px; font-size:12px` porque reaproveita a classe `.ent-obs`, que é a da observação exibida na lista (colisão de nomes de classe; placeholder visivelmente deslocado). O select "Avaliação em Notas" aparece desabilitado mesmo com "Vale nota" desmarcado, ocupando espaço sem função.
10. **Excluir de dentro do modal não funciona.** É o bug mais grave; ver B4 e `d-claro-entregas-swal-sobre-dialog.png`.
11. **Escuro:** o selo de atraso, branco sobre `#F87171`, tem **2,77:1**; o de entregue, branco sobre `#34D399`, tem **1,92:1** (`d-escuro-entregas-quadro.png`).
12. **Estado vazio** (`d-claro-vazio-entregas.png`): "Nenhuma entrega ainda." repetido três vezes, e "+ Nova entrega" ativo mesmo sem matéria "cursando" (não dá para salvar).

### A7. Entregas · Calendário (`d-claro-entregas-cal.png`, `m-claro-entregas-cal.png`)
**Pergunta:** "Quando vence cada coisa neste mês?" **Ação:** abrir um item; criar.
1. **O mais urgente aparece por último:** o banner "2 atrasadas" fica no pé do painel "Próximos 7 dias".
2. **Os filtros (tipo e matéria) só existem no Quadro;** trocar de visão perde o contexto.
3. "+ Nova entrega" aqui abre **painel inline** na coluna lateral, e no Quadro abre **modal**. O "Editar" do calendário é um modal **sem** "Excluir" e sem "Mover para", diferente do modal do Quadro.
4. Legenda de tipos (Prova azul / Trabalho cinza / Lista branca) diferente da do Quadro.
5. **375 px:** a tabela tem `min-width:720px`, então só se veem domingo a terça, e os chips viram "Lista 5 · E…". Além disso **a página inteira rola 173 px na horizontal** (ver B7, WCAG 1.4.10).

### A8. Notas · Tabela (`d-claro-notas-tabela.png`, `m-claro-notas-tabela.png`, `m-claro-notas-tabela-scrollx.png`)
**Pergunta:** "Quanto tirei e quanto preciso no que falta?" **Ação:** lançar ou corrigir uma nota.
1. **A tabela parece um formulário:** 8 inputs com borda e 4 botões "×" contornados. O destrutivo tem o mesmo peso do conteúdo. "Situação" em 12 px cinza ("lançada"/"pendente") é redundante com o próprio campo de nota.
2. **O resumo tem dois números de 32 px competindo** ("8,07 média até agora" e "5,65 pontos garantidos"). A frase que de fato orienta ("Precisa de média 1,17 no que falta") está em 14 px abaixo deles.
3. **O cartão "Regra de aprovação" não tem propósito:** é texto estático num cartão próprio, toda vez. Cabe numa nota de rodapé ou num `title` no 6,0.
4. A marca do 6,0 é **vermelha** na barra, sugerindo perigo mesmo quando o aluno está "Tranquilo".
5. **"+ Lançar nota"** abre uma faixa de largura total acima das abas e empurra o conteúdo para baixo (salto de layout). **Depois de lançar não há feedback visual** (só texto `sr-only`), enquanto Entregas e Semana mostram toast.
6. **Erro inline** (`d-claro-notas-inline-erro.png`): "Digite uma nota de 0 a 10 (ex.: 7,5)." quebra em 3 linhas dentro da célula e a linha cresce 50%; o valor inválido continua no campo enquanto o cálculo usa o antigo.
7. **375 px:** colunas "Pontos", "Situação" e "Remover" ficam fora da tela, e **a página rola 169 px na horizontal** (`m-claro-notas-tabela-scrollx.png` mostra o cabeçalho deslocado e uma faixa vazia à direita).

### A9. Notas · Simulador (`d-claro-notas-sim.png`, `d-escuro-notas-sim.png`, `m-claro-notas-sim.png`)
**Pergunta:** "Estou passando em cada matéria? E se eu tirar X?" **Ação:** arrastar o slider.
1. **É a melhor visão geral de notas do app, mas o nome a esconde.** "Simulador" sugere ferramenta secundária, quando na verdade é o painel "como estou em tudo".
2. Mantém o par de números "Garantido" × "Média parcial" (o segundo em cinza `--muted`, 30 px): duas métricas para um só juízo.
3. O slider é nativo, sem `accent-color`: o azul do Chrome (`#0075FF` aprox.) não é o `--primary`.
4. Os três cartões têm a mesma altura e a mesma estrutura, o que é bom. A pílula Tranquilo/Atenção é o único sinal de prioridade, mas a ordem dos cartões não prioriza quem está em risco.

---

## B. Problemas transversais

### B1. Arquitetura da informação e navegação
- **O app abre no Mapa** (`#/` → `#/mapa`; confirmado na primeira visita). O Mapa é uma tela de planejamento, usada no início e no fim do semestre. **O uso diário** ("o que tenho hoje?", "o que vence?", "como estou?") está espalhado em três módulos e não existe uma tela "Hoje".
- **Quatro destinos com nomes longos e desiguais:** "Mapa de matérias", "Grade da semana", "Entregas e provas", "Notas". "Grade da semana" continua como título mesmo em Agenda ou Mês.
- **Visões A/B decididas pelo usuário em todos os módulos (ADR 0002).** O resultado é que cada tela tem um toggle de "layout" no lugar mais nobre do cabeçalho, e o usuário precisa escolher como ver antes de ver. Em Semana são dois toggles (4 combinações, uma delas morta). Notas e Entregas guardam a escolha por módulo, então o mesmo aluno vê "Tabela" num dia e "Simulador" no outro, conforme o que clicou por último.
- **Redundâncias:** Semana·Mês e Entregas·Calendário são calendários mensais quase iguais; o mini calendário da Agenda é uma terceira versão.
- **Mobile:** barra inferior **só com ícones** (5 × 44 px, sem rótulo) e o botão de tema ocupando um dos 5 lugares. Não existe "Recolher" nem conta no mobile.

### B2. Consistência de componentes entre módulos
| Padrão | Mapa | Semana | Entregas | Notas |
|---|---|---|---|---|
| Ordem no cabeçalho | Título + toggle à esquerda, créditos à direita | Toggle, toggle, **+ Aula**, navegação | **+ Nova entrega** e depois toggle | Toggle e depois **+ Lançar nota** |
| Criar | — | Formulário fixo (Grade) ou painel inline (Agenda) | Modal (Quadro), painel inline (Calendário) ou quick-add | Faixa inline |
| Editar | Painel lateral | **Modal** | Modal (com Excluir no Quadro, sem Excluir no Calendário) | Input inline na tabela |
| Excluir | — | × no bloco + SweetAlert | Botão no modal + SweetAlert (**quebrado**) | × na linha + SweetAlert (só se houver nota) |
| Feedback de sucesso | nenhum | toast + texto inline (duplicado) | toast | só `sr-only` |
| Navegação de período | — | no cabeçalho (Grade) ou na coluna (Agenda) | no cabeçalho | — |
| Tipo de entrega | — | pílula (Lista branca, Trabalho cinza, Prova azul) | faixa (Lista **verde**, Trabalho **dourado**, Prova azul) no Quadro; pílula no Calendário | — |

Também há **quatro implementações de `sr-only`** (`.sr-only`, `.ent-sr`, `.nt-sr`, `.sem-sr`), cada uma ligeiramente diferente.

### B3. Design system (tokens e escala)
- **Tipografia:** 14 tamanhos em uso (9, 11, 12, 13, 14, 15, 16, 17, 18, 20, 24, 26, 30, 32 px), sem tokens de escala nem de *line-height*. Há títulos h2 de 14, 15, 17, 18 e 20 px conforme a tela. Usa 4 pesos (400/500/600/700), com o 700 espalhado em rótulos pequenos.
- **Espaçamento:** cerca de 40 combinações de `padding` (`8px 9px`, `9px 10px`, `6px 18px 8px`…) e 10 valores de `gap`; não há grade de 4/8 nem tokens.
- **Raio:** 17 valores (3, 4, 5, 6, 7, 8, 9, 10, 12, 16 px, `--radius`, `--radius-sm`, 999…), contra só 2 tokens.
- **Elevação:** um só `--shadow` (que nenhuma tela usa) e sombras soltas (`rgba(9,30,66,.25)` herdada do Trello, `0 24px 60px` no modal e no SweetAlert).
- **Estados:** não há tokens de hover, active, disabled, selected nem danger-text. Hover de `.btn` = troca de borda; de `.btn--primary` = `filter:brightness`.
- **Cores fixas fora de tokens:** `#fff` em `.btn--danger`, `.ent-selo--atrasada`, `.ent-selo--ok`. São justamente as que falham no escuro.
- **Cartões demais:** toda seção é `.card` (6 cartões de dia na Agenda, cartão "Regra de aprovação", cartão dentro do modal "Editar aula" com borda dupla em `d-claro-semana-modal-editar.png`). A hierarquia vem de caixas, não de tipografia nem espaço.

### B4. SweetAlert2 vs. Modal próprio: dois sistemas de diálogo que colidem
- O `Modal` usa `<dialog>.showModal()` (top layer); o SweetAlert2 usa um `div` com `z-index:2000`. **Nenhum z-index passa por cima do top layer.**
- **Bug verificado:** Entregas → abrir cartão → "Excluir entrega". O SweetAlert abre **atrás** do `<dialog>`: o `elementFromPoint` no centro do botão "Cancelar" do SweetAlert devolve `.ent-nota` (conteúdo do modal), o clique falha por timeout e o foco fica preso em "Excluir entrega" (`d-claro-entregas-swal-sobre-dialog.png` não mostra confirmação nenhuma). Ao apertar Esc o modal fecha e **a confirmação aparece depois, fora de contexto**. Para o usuário, o botão "não faz nada" e o app parece travado.
- O mesmo vale para qualquer `confirmar()` chamado de dentro de um `Modal`. Por exemplo, `FormAula` no modal "Editar aula" pede "Horário sobreposto" ao salvar com conflito; pelo mesmo mecanismo também deve ficar atrás do modal, mas isso não testei.
- **Visualmente são dois produtos.** O SweetAlert tem conteúdo centralizado, ícone de 88 px nas cores padrão da biblioteca ("?" azul-petróleo `#87ADBD`, "!" laranja `#F8BB86`, fora da paleta; `d-claro-mapa-swal-tirar-cursando.png`, `d-escuro-semana-swal-remover.png`) e botões invertidos (`reverseButtons`). O Modal tem formulário alinhado à esquerda e ações em outra ordem.
- **Toasts:** o SweetAlert faz toast `bottom-end`; no mobile fica sobre a barra inferior. O `FormAula` mostra toast **e** texto inline ("Aula de MFO salva…"), o que gera feedback duplicado e, para leitor de tela, anúncio duplo (o toast tem `aria-live=assertive` e o texto inline `role=status`).

### B5. Tema escuro
- Escolhe o tema do sistema na primeira visita (bom; verificado com `colorScheme: dark`).
- **Pouca separação entre superfícies:** card `#111A33` sobre fundo `#070B1A` dá 1,14:1, e a borda `#1F2A4A` sobre o card, 1,22:1. Os cartões quase desaparecem; o backdrop do modal (`rgba(7,11,26,.55)`) mal escurece uma página que já é escura.
- **Falhas de contraste:** ver C (nav ativo 2,75:1; `--primary` como texto 3,14:1; branco sobre `#F87171` 2,77:1; branco sobre `#34D399` 1,92:1).
- O `--primary #2F5FE0` serve tanto para fundo de botão (ok, 5,48:1 com branco) quanto para texto (falha). Falta um `--primary-fg` claro para uso como texto.

### B6. Movimento
- Toda navegação dispara `.page{animation:entrar 480ms}` (sobe 10 px + fade), e toda troca de visão repete a animação nas raízes. Num app de uso diário, 480 ms em cada clique cansa e passa sensação de lentidão.
- Botões encolhem no `:active` (`scale(.97)`, e na nav `scale(.94)`) e o ícone de tema gira no hover: é movimento decorativo.
- **Pontos positivos:** `prefers-reduced-motion` é respeitado globalmente; a troca de tema faz *cross-fade* contido.

### B7. Responsividade e navegação mobile
- **Rolagem horizontal da página em 375 px:** Entregas·Calendário (+173 px) e Notas·Tabela (+169 px). **Causa-raiz confirmada:** spans visualmente ocultos (`.ent-sr` na `<caption>`/chips e `.nt-sr` no `<th>`), com `position:absolute`, escapam da caixa `overflow-x:auto` porque `.ent-cal` e `.nt-rolagem` não são `position:relative`. Injetando `position:relative` nesses dois seletores, o estouro cai para **0** nos dois casos.
- Grades largas (Mapa por fase com 820 px mínimos, semana com 760 px, mês com 640–720 px) só funcionam com rolagem lateral, sem ajuste para celular. Não há visão "um dia" ou "lista" automática no mobile, e a coluna de hoje começa fora da tela.
- **Ordem de conteúdo no mobile:** as colunas laterais (mini calendário, formulários, painéis) vêm **antes** do conteúdo principal em Semana·Agenda; o detalhe do Mapa vem **depois** de 1300 px de grade.
- **Alvos de toque:** ok. Nenhum controle visível tem menos de 24 px; a nav inferior tem 44×44; o "×" de 28 px dos blocos tem `::after` com área de 40 px.

---

## C. Acessibilidade (WCAG 2.2 AA): achados verificados

| # | Critério | Achado | Evidência |
|---|---|---|---|
| C1 | 2.1.1 / 2.4.3 / 4.1.2 | **Confirmação de exclusão inacessível dentro do modal:** o SweetAlert fica sob o top layer do `<dialog>` e não recebe clique nem foco; o foco fica em "Excluir entrega". | B4, `d-claro-entregas-swal-sobre-dialog.png` |
| C2 | 1.4.3 Contraste (texto) | **Escuro:** item ativo da nav `#2F5FE0` sobre `#14244F` = **2,75:1**; `--primary` como texto no card = 3,14:1; "Excluir"/`.btn--danger` e selo atrasada, branco sobre `#F87171` = **2,77:1**; selo entregue, branco sobre `#34D399` = **1,92:1**. **Claro:** cartões atenuados do Mapa = **2,2–2,8:1** (são botões ativos, então não cabe a exceção de "inativo"). | `contrast.mjs` (WCAG), `d-escuro-*` |
| C3 | 1.4.11 Contraste não textual | Borda de cartão `#DDE2EE` sobre branco = 1,30:1 e sobre o fundo 1,19:1. Não é falha estrita (o cartão não é controle), mas os **cartões do quadro** (que são botões) dependem dessa borda e de uma sombra fraca. A borda dos inputs `#8A94AD` = 3,03:1 (passa no limite). | — |
| C4 | 4.1.2 / 1.3.1 / 2.4.6 | **O `aria-label` sobrescreve o conteúdo:** os cartões do quadro se chamam só "Editar Lista 5". Matéria, data, "atrasada há 4 dias" e peso (inclusive os `.ent-sr` colocados de propósito) **não entram no nome**. Há **3 botões "Editar Prova 2"** indistinguíveis. No calendário, o chip se chama "Editar Lista 5 · EDA II" e o "(atrasada)" se perde. | `aria.mjs` (`ariaSnapshot`, `getByRole(...).count() = 3`) |
| C5 | 1.4.10 Reflow | Rolagem horizontal de página em 375 px (Entregas·Calendário +173 px, Notas·Tabela +169 px). | B7, `m-claro-notas-tabela-scrollx.png` |
| C6 | 1.4.1 Uso de cor | O glifo de "Cursando" (◐) é ilegível no Inter/fallback, então o estado só se distingue pela cor amarela. "Atrasada" nos chips da grade e do calendário é só um anel vermelho visualmente (para leitor de tela existe texto, exceto no calendário, por C4). | `d-claro-mapa-glifo-zoom.png` |
| C7 | 1.3.1 Info e relações | **Mapa·Área:** rótulos de área e fase saem como texto corrido sem relação com os nós; a posição (área × fase) só existe visualmente. **Mapa·Fase:** a relação "pré-requisito/libera" com a selecionada é só visual nos cartões; o painel lista isso, o que mitiga. | `ariaSnapshot` |
| C8 | 2.4.3 Ordem de foco / eficiência | Mapa·Fase: 54 paradas de Tab até o painel; "Cursei" só na ~67ª. Não há *roving tabindex* nem atalho para o detalhe. Não há *skip link* (os landmarks `nav`/`main` existem, então 2.4.1 passa). | Sequência de Tab registrada |
| C9 | 4.1.2 | O botão de tema combina `aria-pressed` com rótulo que muda ("Ativar modo claro", pressed=true). O leitor anuncia "Ativar modo claro, pressionado", o que é contraditório. Deve ser rótulo fixo "Modo escuro" com `aria-pressed`, ou rótulo que muda sem `aria-pressed`. | `flows.mjs` |
| C10 | 2.4.3 Foco em modais | **Positivo:** "Nova entrega" foca o Título; Esc fecha; o foco volta ao botão que abriu (verificado). **Negativos:** em "Editar aula" o foco inicial cai em "Fechar", não no primeiro campo; em 20 Tabs, 1 saiu do `<dialog>` para o *chrome* do navegador (comportamento nativo, aceitável). | `flows.mjs` |
| C11 | 4.1.3 Mensagens de status | Feedback duplicado em Semana (toast `aria-live=assertive` + `role=status`). Em Notas, lançar nota só anuncia para leitor de tela; não há equivalente visual (inverso de 4.1.3, problema de UX). O SweetAlert usa `assertive` para sucesso, quando `polite` bastaria. | B4 |
| C12 | 3.3.1 / 3.3.3 | Erros com `aria-invalid` + `aria-describedby` e foco no primeiro campo inválido (bom). Mas no quick-add o erro aparece longe do campo, e na Tabela de notas o valor inválido permanece no input enquanto o cálculo usa o anterior, sem indicar que "não foi salvo". | `d-claro-entregas-quickadd-erro.png`, `d-claro-notas-inline-erro.png` |
| C13 | 2.5.7 Movimentos de arrastar | **Passa:** "Mover para" no modal é a alternativa sem arrastar. | — |
| C14 | 2.5.8 Tamanho do alvo | **Passa:** mínimo de 40–44 px em todos os controles medidos. | `mob.mjs` |
| C15 | 3.1.1 / 2.4.2 | **Passa:** `lang="pt-BR"`, `<title>` "Organizador CC". Mas o título não muda por rota (ruim para histórico e leitor de tela). | — |

---

## D. As 15 mudanças de maior impacto (em ordem)

1. **Corrigir a exclusão de dentro do modal unificando os diálogos:** criar um `ConfirmDialog` sobre o mesmo `<dialog>` do `Modal` (ou, no mínimo, fechar o modal antes de confirmar). Hoje a ação destrutiva principal do quadro parece travar o app.
2. **Criar a tela "Hoje" e abrir o app nela:** aulas do dia com "agora/próxima", atrasadas, próximos 7 dias e matérias "em atenção". É a pergunta que o aluno faz todo dia, e hoje ela exige visitar 3 módulos.
3. **Corrigir os contrastes do tema escuro e dos cartões atenuados** (atenuar com cor `--faint` em vez de `opacity`; texto escuro sobre `#F87171`/`#34D399` ou fundos tingidos): são falhas AA em elementos que o aluno lê sempre (nav ativa, atraso, entregue).
4. **Entregas ordenadas por tempo como visão padrão** (Atrasadas / Esta semana / Próximas, com checkbox de "entregue" inline). O quadro por status pode ficar como alternativa: o aluno decide pelo prazo, não pelo estado.
5. **Nomes acessíveis completos nos cartões e chips** (tirar o `aria-label` e deixar o conteúdo nomear, ou incluir matéria, data e estado no label). "Editar Prova 2" × 3 é inutilizável para quem usa leitor de tela.
6. **Corrigir o reflow em 375 px** (`position:relative` nas caixas roláveis e um único `.sr-only` global). É uma linha de CSS que acaba com a página "escorregando" para o lado no celular.
7. **Um só padrão de criar e editar:** botão primário sempre à direita do cabeçalho, abrindo o mesmo `Modal`; quick-add só como atalho. Tirar o formulário fixo de "Adicionar aula" da Grade. Hoje cada módulo ensina um gesto diferente para a mesma intenção.
8. **Mover "Período do semestre" (e tema e conta) para uma página "Ajustes":** configuração não deve morar dentro de "adicionar aula".
9. **Cor por matéria como identidade transversal** (filete ou ponto na grade, nos cartões, nas notas) e **tipo de entrega em forma neutra** (rótulo ou ícone, sem verde nem vermelho). Aluno lê por matéria; hoje o verde quer dizer três coisas.
10. **Fazer as grades caberem em 1280 px:** no Mapa por fase, cartão só com sigla e glifo, nome no detalhe, colunas fluidas; na grade semanal, faixa de horas recortada para o intervalo real das aulas e blocos sem os 60 px reservados a ícones (ações no hover/foco ou no clique). É a largura real de quem usa no notebook.
11. **Mobile com o conteúdo primeiro:** Agenda antes de calendário e listas; no Mapa, detalhe em *bottom sheet* ao tocar; na Semana, abrir em "Hoje" ou lista por padrão; barra inferior com rótulos e sem o botão de tema. O primeiro toque precisa mostrar a resposta.
12. **Reduzir os toggles de visão:** Semana com um só seletor (Semana / Agenda / Mês, sem a matriz 2×2) e Mês só em Entregas. Em Notas, "Visão geral" (o atual Simulador) como padrão e a tabela como detalhe da matéria. Menos decisões de layout antes de ver a informação.
13. **Defaults inteligentes nos formulários:** Nova entrega com tipo Lista, data de hoje+7 e hora 23:59; Nova aula no próximo horário livre; Sala opcional. Hoje o envio vazio gera 3 erros e o padrão de aula colide com uma aula existente.
14. **Resumo de notas com uma única resposta:** número principal = "precisa de X no que falta" (ou "aprovado"), garantido e média como secundários, 6,0 marcado em tinta neutra, "Regra de aprovação" como nota de rodapé. A métrica que orienta a ação deve ser a maior da tela.
15. **Tokens de escala** (tipografia, espaço, raio, elevação, estados) e movimento curto (sem slide de 480 ms por navegação; *fade* de 120–150 ms só na troca de visão). É o que dá a sensação de "calmo e profissional" de forma consistente nas quatro telas.

**Cinco coisas para preservar**
1. **Mapa por área com trilha e setas:** é a visualização mais original e útil do produto (responde "o que falta até X").
2. **Mensagens em linguagem do aluno:** "Precisa de média 1,17 no que falta (30% do peso)", "3 matérias antes desta, todas cursadas", "Falta: X, Y", "atrasada há 4 dias", "vale 30%". São textos claros e concretos.
3. **A base de acessibilidade:** controles reais, `aria-current`, `aria-pressed`, tabs com setas, `aria-invalid` + `aria-describedby` com foco no primeiro erro, foco devolvido ao fechar o `Modal`, `prefers-reduced-motion` global e alvos de 40–44 px.
4. **Tokens de cor semânticos de status** (done/doing/avail/blocked, com fundo, borda e texto) e tema por tokens sem cor fixa nas telas. É a base certa para evoluir para uma escala completa.
5. **Confirmação explicativa e reversível** em "Tirar de Cursando" ("os dados são mantidos se você voltar…") e o simulador "E se eu tirar X?" com resultado imediato: decisões com consequência bem explicadas.

---

## E. Proposta de direção visual e de arquitetura da informação

### E1. Navegação
| Ordem | Destino | Rota | Responde |
|---|---|---|---|
| 1 | **Hoje** (abre aqui) | `#/hoje` | "O que tenho agora, o que está atrasado, o que vence, onde estou mal?" |
| 2 | **Semana** | `#/semana` | "Onde e quando estou nesta semana?" |
| 3 | **Entregas** | `#/entregas` | "O que vence, em que ordem; o que já entreguei?" |
| 4 | **Notas** | `#/notas` | "Como estou em cada matéria; quanto preciso?" |
| 5 | **Curso** (o atual Mapa) | `#/curso` | "Onde estou no curso; o que posso cursar?" (planejamento, uso ocasional) |
| — | Ajustes (rodapé da barra) | `#/ajustes` | Período do semestre, tema, conta, dados |

- **Desktop:** barra lateral de 220 px com rótulo curto de uma palavra; recolhida em 64 px. O tema sai da barra (vai para Ajustes ou um ícone discreto no rodapé).
- **Mobile:** *tab bar* inferior com **5 rótulos visíveis** (Hoje, Semana, Entregas, Notas, Curso), ícone de 20 px sobre texto de 11–12 px; Ajustes no cabeçalho da tela Hoje.
- `document.title` por rota ("Entregas · Organizador CC").

### E2. Tela "Hoje": uma coluna, sem grade de cartões
Largura máxima de 720 px, centralizada; seções com título h2 de 16 px e divisores finos (`--line`), **sem caixas**:
1. **Cabeçalho:** "Sexta, 4 de dezembro" (24/32, 600) + linha de contexto em `--muted`: "Próxima aula: EDA II às 19:00 · sala F-205".
2. **Atrasadas (2):** só aparece se houver; filete vermelho de 3 px à esquerda da seção (o único vermelho da tela), itens com checkbox "entregue".
3. **Hoje:** linha do tempo do dia (aulas e entregas por hora, com "agora" marcado).
4. **Próximos 7 dias:** lista com dia relativo ("amanhã", "seg 07/12"), ponto na cor da matéria, peso ("30%") alinhado à direita em numerais tabulares.
5. **Notas que pedem atenção:** uma linha por matéria em Atenção ou Em risco: "COM — precisa de 6,4 no que falta (50%)", com link para Notas.
- **Vazio:** "Nada para hoje. Próxima entrega: Trabalho 2, seg 07/12." **Sem matéria cursando:** CTA "Escolher matérias do semestre" levando a Curso.

### E3. Padrão de página por módulo (fixo nas 4 telas)
```
[h1 24/32]  [linha de contexto 14 --muted: "6 pendentes · 2 atrasadas"]        [toggle de visão] [Primária +]
[barra secundária: navegação de período ‹ faixa › Hoje  |  filtros]   (sempre na mesma posição, 40 px)
[conteúdo principal (fluido)]                                    [painel de detalhe 320 px, opcional]
```
- **Uma ação primária por tela, sempre a última à direita.** O toggle de visão fica imediatamente antes dela e no mesmo formato em todas as telas.
- O **painel direito é só para detalhe da seleção** (Mapa, entrega aberta), nunca para formulários permanentes.
- **Criar e editar:** sempre o mesmo `Modal` (desktop: 480 px centrado; mobile: *bottom sheet* de altura total), com título, campos, rodapé fixo [Cancelar] [Salvar], e "Excluir" como link de perigo à esquerda do rodapé, **confirmado no mesmo dialog** (passo de confirmação inline, sem empilhar outro diálogo).
- **Feedback:** um componente de toast próprio (`role=status`, `polite`, 4 s, pausa no hover/foco), com **"Desfazer"** em exclusões e marcações. Isso substitui a maioria das confirmações. SweetAlert2 sai.

### E4. Tipografia (Inter com `font-variant-numeric: tabular-nums` em datas, horas e notas)
| Token | Tamanho/linha | Peso | Uso |
|---|---|---|---|
| `--fs-display` | 32/40 | 600 | Número-chave de notas (um por cartão) |
| `--fs-h1` | 24/32 | 600 | Título da página |
| `--fs-h2` | 16/24 | 600 | Seção (Atrasadas, Próximos 7 dias, nome da matéria) |
| `--fs-body` | 14/20 | 400 / 500 | Texto e itens de lista (título do item em 500) |
| `--fs-small` | 13/18 | 400 | Metadados (matéria · data · peso), células de grade |
| `--fs-caption` | 12/16 | 500 | Rótulos de campo, cabeçalhos de coluna, pílulas |

- **Mínimo de 12 px.** Eliminar 9, 11, 15, 17, 18, 20, 26 e 30. Só os pesos 400, 500 e 600; 700 apenas se o display pedir.
- Siglas de matéria (MFO, EDA II) em 500 com `letter-spacing:.01em`; é a âncora visual das listas.

### E5. Espaço, densidade, raio e elevação
- **Espaço em base 4:** `--sp-1:4` `--sp-2:8` `--sp-3:12` `--sp-4:16` `--sp-5:24` `--sp-6:32` `--sp-7:48`. Página com 32 px de margem (16 no mobile); 24 px entre seções; 8–12 px dentro de itens.
- **Densidade:** itens de lista com 44 px de altura mínima (um alvo por linha); grade semanal com 40 px por hora, recortada ao intervalo [primeira aula − 1h, última + 1h]; tabelas com linhas de 40 px e **valores como texto que viram input só ao focar ou clicar** (a tabela de notas deixa de parecer um formulário).
- **Raio:** `--r-control:6px` (inputs, botões, chips), `--r-surface:10px` (painéis), `--r-dialog:14px`, `--r-pill:999px`. Nada além disso.
- **Elevação:** nível 0 = sem borda (conteúdo direto no fundo, separado por espaço e divisores); nível 1 = borda `--border` para superfícies que precisam de limite (painel de detalhe, colunas); nível 2 = sombra `0 8px 24px` só em popover, toast e dialog. **Cartão vira exceção, não regra:** Agenda, Hoje e listas de Entregas sem caixas por item.

### E6. Uso de cor (60/30/10)
- **60%:** superfícies neutras (fundo `#F6F7F9`, painel branco; no escuro, fundo `#0B1020`, painel `#141B2E`, elevado `#1B2440`, aumentando a separação de 1,14 para cerca de 1,35:1).
- **30%:** tinta (texto `#0F172A`, secundário `#475569`, divisores).
- **10%:** **um azul de ação e seleção** (botão primário, item ativo, foco, seleção no Mapa). No escuro, o azul como texto passa a ser `#8FB0FF`.
- **Status reservado para status:** vermelho = atrasada ou em risco; âmbar = atenção ou cursando; verde = entregue, cursei ou aprovado. Sempre com texto ou glifo, nunca branco sobre pastel no escuro (usar fundo tingido + texto `-fg`).
- **Identidade por matéria:** paleta categórica de 8 tons de baixa saturação (validados em claro e escuro), atribuída à matéria e usada como **ponto ou filete de 3 px**, nunca como fundo de bloco inteiro. Aparece na grade, na Agenda, em Entregas e nos cartões de Notas.
- **Tipo de entrega:** rótulo textual neutro ("Prova", "Lista", "Trabalho") em `--fs-caption`; prova pode ganhar só peso 600. Sem verde nem vermelho.
- Marca do 6,0 na barra em tinta neutra; a cor do preenchimento indica o juízo (verde, âmbar ou vermelho) somente quando houver juízo.

### E7. Por módulo, concretamente
- **Semana:** seletor único [Semana | Agenda] + navegação. Grade com cor por matéria, coluna de hoje com fundo `--today-bg` em toda a altura, bloco = sigla (600) + horário + sala (13 px), ações no clique (abre o modal da aula, que tem Editar e Excluir). No mobile abre na Agenda, rolada até hoje.
- **Entregas:** padrão = **Lista por tempo** (Atrasadas, Esta semana, Próximas, Entregues recolhidas), com filtros na barra secundária que valem para as três visões. Alternativas: Quadro e Calendário. Item = checkbox, título 500 com sigla da matéria antes ("EDA II · Lista 5"), data relativa, peso à direita.
- **Notas:** padrão = **Visão geral** (atual Simulador, renomeado), cartões ordenados por risco. Clicar abre a matéria com a tabela (texto que vira input) e o simulador ao lado. "Lançar nota" vira o modal padrão.
- **Curso (Mapa):** padrão = **Por área** (a visão forte), detalhe em painel de 320 px (*bottom sheet* no mobile). Por fase como alternativa compacta (sigla + glifo SVG, não caractere Unicode). Atenuação por cor (`--faint`), não por opacidade. Navegação por setas dentro da grade (*roving tabindex*).

---

### Anexo: scripts usados (scratchpad, fora do repositório)
`/tmp/claude-1000/s/199209284750/scratchpad/diag/`: `shots.mjs` (matriz de capturas e medição de estouro), `flows.mjs` e `flows2.mjs` (fluxos, teclado e SweetAlert sobre o dialog), `mob.mjs` (mobile, alvos, foco, escuro), `aria.mjs` (árvore de acessibilidade), `ovf.mjs` e `ovf2.mjs` (causa-raiz do reflow), `box.mjs` (encaixe em 1440/1280/1024), `contrast.mjs` (contraste WCAG), `vazio.mjs` (estados vazios).

**Não verificado:** tela de Login e modo nuvem (exigem `.env.local`), leitor de tela real (NVDA/VoiceOver; usei a árvore de acessibilidade do Chromium), Safari/Firefox, arrastar com toque em dispositivo real, e se o `confirmar('Horário sobreposto')` dentro do modal "Editar aula" também fica atrás do dialog (mesmo mecanismo do C1, não reproduzido).
