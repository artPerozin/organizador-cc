# Pedidos da frente Notas ao orquestrador

1. **Token `--border-mid: #D4D4D8` em `src/ui/tokens.css`.** Os wireframes usam #D4D4D8 (trilho da projeção no simulador, borda das abas, divisória tracejada, botão remover) e não há token equivalente (`base.css` também usa o valor solto em `.pill--trabalho`/`.pill--aula`). Notas já usa `var(--border-mid, var(--border-strong))`: ao criar o token, a cor fiel entra sem mudança na frente.
