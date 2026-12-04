# Pedidos da frente Semana ao orquestrador

1. **Token `--border-mid: #D4D4D8`** em `ui/tokens.css`. Os wireframes usam esse cinza (bloco de COM, linha sob os dias da grade, borda dos botões do mini calendário) e o próprio `base.css` já o usa cru em `.pill--trabalho`/`.pill--aula`. Hoje a Semana aproxima com `color-mix(in srgb, var(--border-strong) 25%, var(--border))` em `--sem-cinza`; com o token, basta trocar essa linha.
2. *(Opcional)* Utilitário `.sr-only` em `ui/base.css`; cada frente está criando o seu (`.sem-sr`).
3. *(Opcional)* Persistir o alternador Semana|Mês: `Preferencias.semanaPeriodo?: 'semana' | 'mes'`. Hoje é estado local da página (volta para "Semana" ao recarregar).

## v2 (equipe de tela Semana + Entregas)
4. **Notas** deve ler `?m=<materiaId>` da rota (`#/notas?m=MFO`): "Lançar nota" das entregas aponta para lá.
5. **Ajustes** passa a ser dono do "Período do semestre": usar `definirSemestre` e `validarSemestre` de `features/semana` (o formulário saiu da Semana).
6. `Preferencias.semanaPeriodo` não é mais lido (Mês saiu); pode sair do contrato numa próxima versão de dados.
7. `textoPeso` (`domain/selectors`) formata peso decimal com ponto ("vale 12.5%"); em pt-BR deveria ser "12,5%" (o diálogo de entrega já aceita "12,5" no peso).
8. Os pedidos 1–3 acima são da v1 e podem ser fechados: a v2 não usa mais `--sem-cinza` nem Mês, e `.sr-only` já existe em `ui/base.css`.
