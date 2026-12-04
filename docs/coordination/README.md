# Coordenação entre frentes
- `requests-<frente>.md`: pedidos de mudança em arquivos compartilhados (um arquivo por frente, só a frente escreve).
- Orquestrador responde registrando em `docs/STATUS.md` ou em ADR.

## Pedidos atendidos na integração da onda 4 (04/12)
- Semana 7: `textoPeso` e o diálogo de entrega mostram peso decimal com vírgula ("12,5%").
- Hoje/Ajustes 3: `Segmented` com 44 px no design system (a correção local de Ajustes saiu).
- Hoje/Ajustes 4 (e 2): o tema saiu da barra e da folha "Mais"; fica só em Ajustes, que passa a ter a única cópia da troca.
- Curso 1, Notas 5, Hoje/Ajustes 1: já estavam feitos (`81c587d`, `f10c1ad`, `5b869c6`).
- Abertos, sem pressa: remover `Preferencias.notas` e `semanaPeriodo` numa próxima versão de dados; `mesCurto` em `lib/datas`; opção "sistema" no tema.
