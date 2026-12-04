# Diagnóstico do sistema (04/12/2026)

Três auditorias independentes, somente leitura, sobre o commit `ebb4667`. Relatórios completos, com evidência em `arquivo:linha`:
- `docs/diagnostico/produto.md` — inventário, regras de negócio, teste "início do próximo semestre".
- `docs/diagnostico/arquitetura.md` — persistência, segurança, modelo de dados (achados reproduzidos com teste).
- `docs/diagnostico/uiux.md` — 80 capturas em 1440/1280/375 px, claro e escuro, teclado, contraste medido.

Ponto de partida: `npm run check` verde, 145 testes, 0 vulnerabilidades no `npm audit`, RLS do Supabase correto.

## Veredito
O app serve para **um** semestre. Não chega ao segundo sem perder histórico, e tem dois caminhos em que apaga os dados da conta sozinho. A interface é correta, mas é o wireframe com cor: sem tela de entrada útil, com padrões diferentes por módulo e falhas de contraste no escuro.

## Crítico (corrigir antes de qualquer recurso)
| # | Problema | Evidência |
|---|---|---|
| C1 | Falha ao ler a nuvem (rede, estado inválido ou versão futura) → o app abre o exemplo/cópia local e **grava por cima da nuvem 0,8 s depois, sem edição** | `store.tsx:36-39`, `EstadoNuvem.tsx:22-24`; reproduzido |
| C2 | Última gravação vence com o documento inteiro: aba antiga apaga o que foi feito no celular ao trocar o tema | `EstadoNuvem.tsx:17-35` |
| C3 | "Excluir entrega" dentro do modal abre a confirmação **atrás** do `<dialog>`: o app parece travado | `uiux.md` B4; reproduzido |

## Alto
| # | Problema |
|---|---|
| A1 | Edições não enviadas somem (aba fechada em < 0,8 s, logout, falha de rede); o aviso promete o contrário |
| A2 | Validação rasa + sem ErrorBoundary: um item malformado derruba o app em todos os aparelhos |
| A3 | Sem migração de versão; campos ausentes seriam preenchidos com dados de exemplo |
| A4 | Um único semestre: sem histórico, sem nota final; reprovar e cursar de novo mistura notas antigas na média nova |
| A5 | Regras erradas: quadro deixa de ordenar por prazo após um arraste; prova feita fica "atrasada"; entrega de domingo some da semana; conflito de horário com aulas ocultas; avaliação de peso 0 vira "Em risco" |
| A6 | Contraste abaixo de AA no escuro (nav ativa 2,75:1; selos 1,92–2,77:1) e nos cartões atenuados do Mapa |
| A7 | Página rola para o lado em 375 px (Calendário de Entregas, Tabela de Notas) |
| A8 | Nomes acessíveis incompletos: três botões "Editar Prova 2" indistinguíveis |

## Médio
HTML injetável pelo título do SweetAlert2 · sem recuperar senha / apagar dados / sair só deste aparelho · dados ficam no navegador após "Sair" · conta nova nasce com notas fictícias · três esquemas de ID (um reaproveita ids apagados) · deploy publica em modo local se faltarem variáveis · SQL não idempotente · cada módulo cria/edita/confirma de um jeito · 14 tamanhos de fonte, 17 raios, ~40 paddings · grades não cabem em 1280 px · docs desatualizadas.

## Destino de cada parte
| Parte | Decisão | Motivo |
|---|---|---|
| Regras do Mapa (pré-requisitos, trilha, motivos de bloqueio) | **Preservar** | Corretas, testadas, texto claro |
| Mapa por área com setas | **Preservar** | Visualização mais original do produto |
| Cálculo de notas e simulador | **Preservar**, corrigir bordas (peso 0, soma ≠ 100) | Núcleo de valor |
| Mensagens na linguagem do aluno | **Preservar** | "Precisa de 6,4 no que falta (50%)" |
| Base de acessibilidade (controles reais, foco, reduced-motion) | **Preservar** | Está certa; falta contraste e nomes |
| Quadro de entregas | **Corrigir** (ordem por prazo, urgência, mesmas ações do calendário) | Escolha recente do dono; bug de ordenação |
| Sincronização com a nuvem | **Reformular** | C1, C2, A1 |
| Modelo de dados | **Reformular** (v2: semestre atual + histórico) | A3, A4 |
| Diálogos (SweetAlert2 + Modal) | **Reformular** (SweetAlert2 tematizado e aberto dentro do diálogo ativo) | C3 |
| Design system e casca | **Reformular** | Sem escala; direção visual nova pedida pelo dono |
| Semana "Mês" | **Remover** | Repete o Calendário de Entregas |
| Notas "Simulador" como visão separada | **Fundir** em Notas (visão geral + detalhe) | Duplicava o resumo |
| Hoje, Disciplinas, Histórico, Semestres, Backup, Conta | **Desenvolver** | `docs/PLANO.md` |

## Divergências entre as equipes e a decisão do PO
- **Mapa por área:** Produto pediu fundir em "por fase"; UI/UX pediu preservar. **Fica.** O motivo de Produto (optativas com nome) se resolve com `disciplinas[id].nome`, sem mexer na geometria.
- **Entregas em lista por tempo como padrão:** UI/UX pediu; o dono trocou a lista pelo quadro há pouco. **Quadro continua padrão**, ganha urgência (ordem por prazo, faixa de atrasadas); a lista por tempo vive na tela Hoje.
- **Modelo de dados:** Produto propôs `semestreId` em tudo; Arquitetura propôs semestre atual + histórico congelado. **Fica o segundo**: migração só acrescenta campos e as telas atuais não quebram.

## Não verificado
Login e modo nuvem num Supabase real, leitor de tela real, Safari/Firefox, arraste por toque em aparelho.
