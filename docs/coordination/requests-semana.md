# Pedidos da frente Semana ao orquestrador

1. **Token `--border-mid: #D4D4D8`** em `ui/tokens.css`. Os wireframes usam esse cinza (bloco de COM, linha sob os dias da grade, borda dos botões do mini calendário) e o próprio `base.css` já o usa cru em `.pill--trabalho`/`.pill--aula`. Hoje a Semana aproxima com `color-mix(in srgb, var(--border-strong) 25%, var(--border))` em `--sem-cinza`; com o token, basta trocar essa linha.
2. *(Opcional)* Utilitário `.sr-only` em `ui/base.css`; cada frente está criando o seu (`.sem-sr`).
3. *(Opcional)* Persistir o alternador Semana|Mês: `Preferencias.semanaPeriodo?: 'semana' | 'mes'`. Hoje é estado local da página (volta para "Semana" ao recarregar).
