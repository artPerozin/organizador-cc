# Pedidos da frente Curso (Mapa + Histórico)

1. **`toast` no mock de `@/ui/feedback` em `src/auth/auth.test.tsx`** (linha do `vi.mock`). Esse teste edita dados clicando em Cursando/Cursei no Mapa, e o Mapa agora mostra toast com Desfazer em toda marcação. Sem `toast` no mock, o vitest acusa erro não tratado. Adaptador local enquanto isso: `features/mapa/index.tsx` só chama `feedback.toast` se `'toast' in feedback` (comentário `shortcut:`). Pedido: acrescentar `toast: vi.fn()` ao mock; depois disso eu tiro o `in`.
2. **`App.test.tsx`** espera o h1 "Mapa de matérias" em `#/curso`. Mantive: o h1 acompanha a aba ("Mapa de matérias" / "Histórico"). Se preferirem h1 fixo "Curso", é preciso ajustar esse teste.
3. (Opcional) **`prefs.curso`/aba**: a aba vive na URL (`?aba=historico`), como pedido; não precisa de preferência nova.
