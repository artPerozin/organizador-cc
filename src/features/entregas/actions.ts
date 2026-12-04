// Atualizadores puros (AppState) => AppState. Escrevem só state.entregas, state.prefs.entregas
// e (exceção do contrato) acrescentam Avaliacao em state.notas[materiaId].
import type { AppState, Entrega, Preferencias } from '@/domain/types'
import { novoId } from '@/lib/id'
import { lerPeso, NOVA_AVALIACAO, validar, type Coluna, type Rascunho } from './domain'

export const definirVisao = (v: Preferencias['entregas']) => (s: AppState): AppState =>
  ({ ...s, prefs: { ...s.prefs, entregas: v } })

/** Única escrita fora da fatia: acrescenta {id, nome, peso, nota: null} em notas[materiaId]. */
export const criarAvaliacao = (materiaId: string, nome: string, peso: number, id: string = novoId()) => (s: AppState): AppState => ({
  ...s,
  notas: { ...s.notas, [materiaId]: [...(s.notas[materiaId] ?? []), { id, nome: nome.trim(), peso, nota: null }] },
})

/** Campos da entrega vindos do rascunho (e a avaliação nova, se "Nova avaliação…"). null = rascunho inválido. Estudo nunca vale nota. */
function aplicar(r: Rascunho, idAvaliacao: string, s: AppState) {
  if (Object.keys(validar(r)).length || !r.tipo) return null
  const valeNota = r.valeNota && r.tipo !== 'Estudo'
  const criar = valeNota && r.avaliacao === NOVA_AVALIACAO
  return {
    base: criar ? criarAvaliacao(r.materiaId, r.novaAvaliacao, lerPeso(r.pesoAvaliacao) ?? 0, idAvaliacao)(s) : s,
    campos: {
      titulo: r.titulo.trim(), materiaId: r.materiaId, tipo: r.tipo, data: r.data, hora: r.hora, valeNota,
      avaliacaoId: !valeNota ? null : criar ? idAvaliacao : r.avaliacao || null, observacao: r.observacao.trim(),
    },
  }
}

/** Cria a entrega `id` a partir do formulário (e a avaliação, se "Nova avaliação…"). Rascunho inválido não altera o estado. */
export const adicionar = (r: Rascunho, id: string = novoId(), idAvaliacao: string = novoId()) => (s: AppState): AppState => {
  const a = aplicar(r, idAvaliacao, s)
  if (!a) return s
  const nova: Entrega = { id, ...a.campos, entregue: false }
  return { ...a.base, entregas: [...a.base.entregas, nova] }
}

/** Edita a entrega `id` com o rascunho (e cria a avaliação, se "Nova avaliação…"). Preserva `entregue`/`etapa`. Rascunho inválido ou id inexistente não altera. */
export const editar = (id: string, r: Rascunho, idAvaliacao: string = novoId()) => (s: AppState): AppState => {
  const a = s.entregas.some((e) => e.id === id) ? aplicar(r, idAvaliacao, s) : null
  if (!a) return s
  return { ...a.base, entregas: a.base.entregas.map((e) => (e.id === id ? { ...e, ...a.campos } : e)) }
}

/** Exclui só a entrega; a avaliação em Notas (e a nota lançada) permanece. */
export const remover = (id: string) => (s: AppState): AppState => ({ ...s, entregas: s.entregas.filter((e) => e.id !== id) })

/** Desfazer da exclusão: devolve a entrega como era (a ordem no array não importa; as telas ordenam por prazo). */
export const restaurar = (e: Entrega) => (s: AppState): AppState =>
  s.entregas.some((x) => x.id === e.id) ? s : { ...s, entregas: [...s.entregas, e] }

/** Move para uma coluna do quadro: 'entregue' marca como entregue; as demais reabrem na etapa. A posição na coluna é sempre por prazo. */
export const mover = (id: string, coluna: Coluna) => (s: AppState): AppState => {
  if (!s.entregas.some((e) => e.id === id)) return s
  return {
    ...s,
    entregas: s.entregas.map((e) => (e.id !== id ? e : coluna === 'entregue' ? { ...e, entregue: true } : { ...e, entregue: false, etapa: coluna })),
  }
}
