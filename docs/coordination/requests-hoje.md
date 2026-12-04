# Pedidos das frentes Hoje e Ajustes ao orquestrador

1. **`erro()` mostra um botão "Cancel" em inglês.** Em `ui/base.css`, `.swal2-actions.fb-acoes .btn { display: inline-flex !important }` também revela o botão de cancelar que o SweetAlert2 esconde. Sugestão: `.swal2-actions.fb-acoes .btn:not([style*="display: none"])` ou passar `showCancelButton: false` + `cancelButtonText: 'Cancelar'` em `feedback.ts`. Visto em Ajustes > Restaurar com arquivo inválido/futuro.
2. **Exportar a troca de tema de `app/Shell`** (`alternarTema(tema: Tema): void`, com View Transitions + `flushSync`). Ajustes tem uma cópia local; com o export, basta importar.
3. **`Segmented` com 44 px de altura** (RNF de alvo de toque). Hoje é 40; Ajustes corrige localmente com `.aj .seg button { min-height: 44px }`.
4. **DESIGN diz que o tema sai da barra** e fica só em Ajustes; o `Shell` ainda tem o alternador. Remover quando o orquestrador decidir.
5. *(Opcional)* `mesCurto(iso)` / `dataExtensa(iso)` em `lib/datas` ("04 dez"); Hoje tem `MESES` local.
