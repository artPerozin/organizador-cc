# Frente AJUSTES (v2) — dona de `src/features/ajustes/`

## Decisões e desvios
- **Layout de configuração:** título da seção à esquerda, itens com divisores à direita (sem cartões); uma coluna abaixo de 900 px.
- **Encerrar semestre:** assistente em 3 passos (o que acontece › situação final de cada matéria › próximo semestre + resumo). Situação começa pela sugestão de `propostaDeEncerramento`; sem nota lançada não há sugestão e a escolha é obrigatória. Nota final vazia vale (fica sem nota). Próximo rótulo sugerido: /1 → /2, /2 → /1 do ano seguinte. Ao confirmar, vai para `#/curso` para escolher as matérias novas.
- **Reabrir** usa `confirmar` (Swal) porque é uma decisão de um clique; se `reabrirUltimoSemestre` recusar, a mensagem do domínio aparece no item, sem botão.
- **Restaurar backup:** diálogo com o resumo do arquivo e do que será perdido, botões [Baixar backup atual] [Cancelar] [Substituir meus dados]. Preferências deste aparelho (tema etc.) são mantidas.
- **"Carregar exemplo"** só aparece com os dados vazios (`estaVazio`), com Desfazer no toast.
- **Tema:** a transição (View Transitions + `flushSync`) é uma cópia local da de `Shell` (não exportada) — ver pedido.
- Seletor de tema com 44 px de altura via `.aj .seg button` (o `Segmented` compartilhado tem 40).
