// Atualizadores puros (AppState) => AppState da tela Hoje: compõem os de Entregas e Notas; desfazer devolve o item exato.
import type { AppState, Entrega } from '@/domain/types'
import { mover } from '@/features/entregas/actions'
import { lancarNota } from '@/features/notas/actions'

export const concluir = (id: string) => mover(id, 'entregue')

/** Desfazer: a entrega volta exatamente como estava (etapa, entregue). */
export const restaurarEntrega = (e: Entrega) => (s: AppState): AppState =>
  ({ ...s, entregas: s.entregas.map((x) => (x.id === e.id ? e : x)) })

/** Prova passada: grava a nota na avaliação vinculada e marca a prova como feita (sai de "aguardando nota"). */
export const lancarNotaDaProva = (e: Entrega, nota: number) => (s: AppState): AppState =>
  (e.avaliacaoId ? lancarNota(e.materiaId, e.avaliacaoId, nota)(concluir(e.id)(s)) : s)

/** Desfaz `lancarNotaDaProva` (a avaliação estava pendente: só aparecem em "aguardando" as sem nota). */
export const desfazerNotaDaProva = (e: Entrega) => (s: AppState): AppState =>
  restaurarEntrega(e)(e.avaliacaoId ? lancarNota(e.materiaId, e.avaliacaoId, null)(s) : s)
