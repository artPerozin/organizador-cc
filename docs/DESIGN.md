# Design — Organizador CC v2

Fonte de verdade para toda tela. Mudança aqui só com aprovação do PO. Evidências que motivam cada regra: `docs/diagnostico/uiux.md`.

## Direção
Referência de "pegada" dada pelo dono: `spa.konvexjr.com.br` e `konvexjr.com.br`. O que levamos: tinta azul-marinho em vez de cinza, uma cor de marca forte, tipografia com personalidade, rótulos pequenos em mono, raios generosos, sombras tingidas, respiro. O que **não** levamos: as cores, as fontes e os elementos deles.

Identidade própria: **caderno de engenharia** — papel levemente azulado, tinta marinho, índigo elétrico para agir, rótulos em fonte mono (o usuário é de Computação), números grandes e tabulares.

Três regras que valem mais que qualquer token:
1. **Tipografia e espaço fazem a hierarquia; caixa é exceção.** Lista não vira pilha de cartões. Cartão só quando o objeto é arrastável/clicável como unidade (cartão do quadro, bloco de aula, matéria no mapa) ou é um painel de detalhe.
2. **Uma ação primária por tela**, sempre no canto direito do cabeçalho.
3. **Cor tem um significado só.** Marca = agir/selecionar. Vermelho/âmbar/verde = status. Cor de matéria = identidade (ponto ou filete). Tipo de entrega não tem cor.

## Tokens (`src/ui/tokens.css`)

### Cor — claro
| Token | Valor | Uso |
|---|---|---|
| `--paper` | `#F5F6FC` | fundo da página |
| `--surface` | `#FFFFFF` | painéis, cartões, diálogos |
| `--surface-2` | `#ECEEF9` | colunas do quadro, cabeçalhos de grade, hover |
| `--ink` | `#0F1535` | texto principal, barra lateral |
| `--ink-2` | `#434A72` | texto secundário (≥ 7:1 no papel) |
| `--ink-3` | `#636992` | metadados (≥ 4,5:1 no papel e em `--surface-2`; era `#646B94`, 4,46:1 em `--surface-2`) |
| `--line` | `#DFE2F2` | divisores |
| `--line-strong` | `#7C84AE` | borda de input (≥ 3:1) |
| `--brand` | `#3A36DB` | botão primário, seleção, foco |
| `--brand-ink` | `#2F2BC0` | marca como texto/link |
| `--brand-wash` | `#E8E8FF` | fundo de item ativo, hoje |
| `--on-brand` | `#FFFFFF` | |
| `--accent` | `#FF7A45` | só no gradiente da marca e no logo |
| `--grad-brand` | `linear-gradient(135deg,#4A3BE8 0%,#3A36DB 45%,#2563EB 100%)` | cabeçalho da tela Hoje, logo, botão primário grande |
| `--nav` / `--on-nav` / `--on-nav-2` | `#0F1535` / `#FFFFFF` / `#B4B9DC` | barra lateral e tab bar |
| `--ok-*` | bg `#DDF7EC` · bd `#0F8A5F` · fg `#0A5A3F` | entregue, cursei, aprovado |
| `--warn-*` | bg `#FFF3D1` · bd `#B7791F` · fg `#6B4500` | atenção, cursando, aguardando nota |
| `--danger-*` | bg `#FDE7E7` · bd `#C62828` · fg `#8E1B1B` | atrasada, em risco, excluir |
| `--neutral-*` | bg `#ECEEF9` · bd `#646B94` · fg `#262C55` | pode cursar, pendente |
| `--mat-1…8` | `#3A36DB #0E9DB3 #D9408F #E5742A #1E9E6A #8A4BD6 #B88A00 #5B6B8C` | identidade por matéria (ponto 8 px ou filete 3 px); `--mat-4` era `#E8762B` (2,98:1 em `--surface`) |

### Cor — escuro (`:root[data-theme=dark]`)
`--paper #0A0D22` · `--surface #141836` · `--surface-2 #1C2148` · `--ink #ECEEFF` · `--ink-2 #B6BBE4` · `--ink-3 #8D93C2` · `--line #2A2F5E` · `--line-strong #6A71B0` · `--brand #6662F1` (fundo de botão, com `--on-brand #FFFFFF` ≥ 4,5:1; era `#6C68FF`, 4,15:1) · `--brand-ink #AFADFF` (marca como texto; também anel de foco no escuro) · `--brand-wash #23265C` · `--nav #070919`.
Status no escuro: **fundo tingido escuro + texto claro, nunca branco sobre pastel** — ok `#0F3328/#3DD9A0/#A6F0D2`, warn `#3A2C0C/#F2B84B/#FCE2A6`, danger `#3D1518/#FF7B7B/#FFC9C9`, neutral `#1C2148/#8D93C2/#D9DCF7`. `--mat-*` 15% mais claros.
Toda combinação texto/fundo usada precisa de ≥ 4,5:1 (texto) e ≥ 3:1 (bordas de controle, foco). A equipe mede e ajusta o valor se não passar; não ajusta o requisito. Garantido por `src/ui/contraste.test.ts` (lê `tokens.css`, compõe alfa e checa cada par nos dois temas).

### Tipografia
- `--font-display: "Bricolage Grotesque", "Segoe UI", system-ui, sans-serif` — títulos e números-chave.
- `--font: "Figtree", "Segoe UI", system-ui, sans-serif` — texto e interface.
- `--font-mono: "JetBrains Mono", ui-monospace, Menlo, monospace` — rótulos-olho, códigos (`MFO0002`), horas na grade.
- Carregadas por `<link>` do Google Fonts em `index.html` (pesos: Bricolage 600/700; Figtree 400/500/600; JetBrains Mono 500), com `display=swap`.

| Token | Tamanho/linha | Fonte · peso | Uso |
|---|---|---|---|
| `--t-display` | 40/44 (28/32 no mobile) | display 700 | título da tela Hoje, número-chave de notas |
| `--t-h1` | 28/34 (24/30 mobile) | display 700 | título de página |
| `--t-h2` | 18/26 | display 600 | seção, nome de matéria |
| `--t-body` | 15/22 | texto 400/500 | padrão |
| `--t-small` | 13/18 | texto 400/500 | metadados |
| `--t-eyebrow` | 11/14, maiúsculas, `letter-spacing:.08em` | mono 500 | rótulo-olho ("SEMANA 49 · 2026/2"), cabeçalho de coluna |

Só estes seis. Mínimo 11 px, e 11 px só no rótulo-olho. Números (notas, horas, datas, %) com `font-variant-numeric: tabular-nums`.

### Espaço, raio, sombra, movimento
- Espaço base 4: `--s-1:4 --s-2:8 --s-3:12 --s-4:16 --s-5:24 --s-6:32 --s-7:48 --s-8:72`. Margem da página 32 (16 no mobile); 32 entre seções; 12 dentro de itens.
- Raio: `--r-sm:8` (chips, selos) · `--r-md:12` (botões, inputs, cartões pequenos) · `--r-lg:20` (painéis, diálogo) · `--r-xl:28` (cabeçalho-herói) · `--r-pill:999`.
- Sombra (tingida de índigo): `--sh-1: 0 1px 2px #1f1d6b12, 0 8px 20px -12px #3a36db40` (cartão arrastável, painel) · `--sh-2: 0 2px 6px #1f1d6b1a, 0 24px 48px -20px #3a36db59` (diálogo, toast, popover). No escuro: sombras pretas.
- Movimento (pedido do dono em 04/12: o app deve ter transições e animações): `--d-1:140ms --d-2:240ms --d-3:420ms`, `--ease: cubic-bezier(.25,1,.5,1)`, `--ease-in: cubic-bezier(.5,0,.75,0)`. Só `transform` e `opacity` (nunca layout). Catálogo:
  - **Troca de rota:** conteúdo entra com fade + 8 px para cima em `--d-2` (View Transitions API quando existir; senão classe CSS). A casca não anima.
  - **Troca de visão** (Quadro↔Calendário etc.): cross-fade `--d-2`.
  - **Listas e grades:** entrada escalonada (30 ms por item, no máximo 8 itens) só na primeira pintura da tela.
  - **Cartões e botões:** hover eleva 2 px + sombra `--sh-1`→`--sh-2` em `--d-1`; pressed afunda. Cartão arrastado inclina 2°.
  - **Barras e medidores** (créditos, notas, faltas): crescem do zero em `--d-3` na primeira pintura e animam ao mudar de valor.
  - **Concluir entrega:** check desenha o traço (stroke-dashoffset) e o cartão desliza para a coluna.
  - **Diálogo / folha:** escala .96→1 + fade (desktop), sobe de baixo (mobile), backdrop com fade; saída mais rápida que a entrada.
  - **Toast:** desliza do canto + barra de tempo.
  - **Tema:** cross-fade de cores em `--d-2`.
  - **Cabeçalho-herói de Hoje:** gradiente com deriva lenta (20 s, sutil).
  - `prefers-reduced-motion: reduce` troca tudo por fade de 1 quadro ou nada.
- Alvos de toque ≥ 44 px; foco visível `outline: 3px solid var(--brand); outline-offset: 2px` (no escuro `--brand-ink`).

## Casca
- **Desktop (≥ 900 px):** barra lateral fixa de 232 px em `--nav` (marinho, nos dois temas), recolhível para 72 px. Logo = quadrado `--grad-brand` com raio 10 + "Organizador" em display. Itens com rótulo de uma palavra; ativo = pílula `#FFFFFF1F` + filete `--accent` à esquerda. Rodapé: semestre atual em rótulo-olho ("2026/2"), Ajustes, recolher.
- **Mobile (< 900 px):** tab bar inferior em `--nav` com 5 itens **com rótulo**: Hoje, Semana, Entregas, Notas, Mais (abre folha com Disciplinas, Curso, Ajustes). Conteúdo com `padding-bottom` para não ficar sob a barra; toasts acima dela.
- Destinos e rotas: `#/hoje` (padrão) · `#/semana` · `#/entregas` · `#/notas` · `#/disciplinas` (e `#/disciplinas/:id`) · `#/curso` (Mapa + aba Histórico) · `#/ajustes`. Rota antiga `#/mapa` redireciona para `#/curso`.
- `document.title` por rota: "Entregas · Organizador CC". Link "Pular para o conteúdo".
- Tema: claro/escuro/sistema em Ajustes (sai da barra).

## Padrão de página (`ui/Page`)
```
RÓTULO-OLHO (mono)                                   [visões]  [+ Ação primária]
Título h1 (display)
linha de contexto (ink-2): "6 pendentes · 2 atrasadas"
──────────────────────────────────────────────────────────────────────────────
barra secundária: ‹ período › Hoje | filtros          (só se a tela precisar)
conteúdo                                              [painel de detalhe 340 px]
```
Mobile: ação primária vira botão flutuante acima da tab bar; visões viram segmentado de largura total; painel de detalhe vira folha inferior.

## Componentes (`src/ui/`) — os únicos permitidos
| Componente | Regra |
|---|---|
| `Page`, `PageHeader` | o padrão acima |
| `Button` | `primary` (marca), `secondary` (borda), `ghost`, `danger`; 44 px; rótulo com verbo ("Salvar aula", nunca "OK") |
| `Segmented` | troca de visão; `aria-pressed`/tabs |
| `Field` + `Input`/`Select`/`Textarea` | rótulo sempre visível; erro abaixo do campo com `aria-describedby`; valida no blur, limpa ao digitar |
| `Dialog` | único `<dialog>` do app: título, corpo, rodapé fixo [Cancelar][Salvar]; "Excluir" à esquerda; foco no primeiro campo; devolve o foco; folha inferior no mobile |
| `confirmar()` / `confirmarExclusao()` | **SweetAlert2 tematizado** (pedido do dono): `customClass` + `buttonsStyling:false`, tokens do tema claro/escuro, ícones nas cores de status do sistema, fontes do sistema, `showClass`/`hideClass` com as animações do catálogo. `titleText`/`text` (nunca HTML). Para aparecer **por cima** de um `Dialog` aberto, usa `target: dialog[open] mais recente ?? body`. Nomeia o que será apagado |
| `toast()` | toast do SweetAlert2 tematizado: 4 s, barra de tempo, pausa no hover/foco, acima da tab bar no mobile, botão **Desfazer** em exclusões e conclusões |
| `Pill` (status) | fundo tingido + texto + glifo SVG; nunca só cor |
| `Tag` (tipo de entrega) | neutra, rótulo-olho |
| `MateriaDot` / cor por matéria | `corDaMateria(state, id)` estável dentro do semestre |
| `EmptyState` | uma frase + uma ação; sem ilustração |
| `Icon` | conjunto único de SVG de traço 1,75; todo botão só-ícone tem `aria-label` e `title` |
| `Progress`, `Meter` | barras de créditos e de notas (marca do 6,0 em tinta neutra) |

**SweetAlert2 fica, tematizado, atrás de uma única porta (`ui/feedback.ts`).** Nenhuma tela define cor, raio, sombra ou tamanho de fonte fora dos tokens. Um só `.sr-only`.

## Telas
- **Hoje:** cabeçalho-herói em `--grad-brand` com raio `--r-xl`: rótulo-olho "SEXTA · 04 DEZ · 2026/2", título "Hoje" em display, e a frase que importa ("Próxima aula: EDA II às 19:00 · F-205" ou "Sem aulas hoje"). Abaixo, uma coluna de até 760 px, seções sem caixa separadas por espaço: **Atrasadas** (só se houver; com marcar entregue) · **Agenda de hoje** (linha do tempo com "agora") · **Próximos 7 dias** · **Aguardando nota** (provas passadas, atalho "Lançar nota") · **Suas matérias** (uma linha por matéria: ponto de cor, sigla, "precisa de 6,4 no que falta", faltas "3 de 15"). Vazio total: "Nenhuma matéria neste semestre" + "Escolher matérias".
- **Semana:** visões Grade | Agenda. Grade recortada ao intervalo real das aulas (±1 h), cabe em 1280 px; bloco = sigla (display 600) + hora (mono) + sala, com filete da cor da matéria; clicar abre o diálogo da aula. Domingo aparece quando tem item. Mobile abre em Agenda. Sem formulário fixo; "+ Aula" abre diálogo; período do semestre vai para Ajustes.
- **Entregas:** visões Quadro | Calendário, mesmas ações nas duas (concluir, editar, excluir). Quadro ordenado por prazo; faixa "N atrasadas" no topo da coluna A fazer; cartão = ponto da matéria + sigla, título, prazo relativo, peso; tipo como `Tag`. Prova passada = "aguardando nota". Tipo "Estudo".
- **Notas:** visão geral (uma linha/cartão por matéria ordenado por risco, número-chave = "precisa de X" ou "aprovado") → abrir matéria: tabela (valor vira input ao focar), simulador ao lado, data de cada avaliação. Pesos ≠ 100% mostram "pesos somam X%" em vez de veredito.
- **Disciplinas:** lista das matérias do semestre → detalhe: nome (optativa), professor, e-mail, sala, links, anotações, faltas (− / +, limite 25%), atalhos para as notas e entregas da matéria.
- **Curso:** abas Mapa (por fase | por área, preservadas) e Histórico (por semestre: matéria, créditos, nota final, situação; média ponderada). Glifos de status em SVG. Atenuar por cor, não por opacidade.
- **Ajustes:** Semestre (rótulo, período, **Encerrar semestre** — assistente em 3 passos, desfazer último) · Aparência · Dados (baixar backup, restaurar, carregar exemplo) · Conta (e-mail, trocar senha, sair deste aparelho, apagar meus dados).

## Texto
pt-BR, frases curtas, na voz do aluno. Botão = verbo + objeto. Erro diz o que houve e o que fazer, sem culpar. Estado vazio sempre oferece o próximo passo.
