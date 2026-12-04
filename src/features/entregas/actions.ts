// Atualizadores puros (AppState) => AppState. Escrevem só state.entregas, state.prefs.entregas
// e (exceção do contrato) acrescentam Avaliacao em state.notas[materiaId].
import type { AppState, Entrega, Preferencias, TipoEntrega } from '@/domain/types'
import { colunaDe, NOVA_AVALIACAO, ordenar, validar, type Coluna, type Rascunho } from './domain'

export const definirVisao = (v: Preferencias['entregas']) => (s: AppState): AppState =>
  ({ ...s, prefs: { ...s.prefs, entregas: v } })

export const alternarEntregue = (id: string) => (s: AppState): AppState =>
  ({ ...s, entregas: s.entregas.map((e) => (e.id === id ? { ...e, entregue: !e.entregue } : e)) })

/** Primeiro `${prefixo}N` (N ≥ 1) fora de `usados`. */
export function idNovo(prefixo: string, usados: string[]): string {
  let i = 1
  while (usados.includes(prefixo + i)) i++
  return prefixo + i
}

// Também evita ids ainda referenciados por entregas, para uma avaliação apagada em Notas não ser "reaproveitada".
const idAvaliacao = (s: AppState, materiaId: string) => idNovo(`${materiaId.toLowerCase()}-av`, [
  ...(s.notas[materiaId] ?? []).map((a) => a.id),
  ...s.entregas.filter((e) => e.materiaId === materiaId && e.avaliacaoId).map((e) => e.avaliacaoId!),
])

/** Única escrita fora da fatia: acrescenta {id, nome, peso: 0, nota: null} em notas[materiaId]. */
export const criarAvaliacao = (materiaId: string, nome: string) => (s: AppState): AppState => ({
  ...s,
  notas: { ...s.notas, [materiaId]: [...(s.notas[materiaId] ?? []), { id: idAvaliacao(s, materiaId), nome: nome.trim(), peso: 0, nota: null }] },
})

/** Cria a entrega a partir do formulário (e a avaliação, se "Nova avaliação…"). Rascunho inválido não altera o estado. */
export const adicionar = (r: Rascunho) => (s: AppState): AppState => {
  if (Object.keys(validar(r)).length) return s
  const criar = r.valeNota && r.avaliacao === NOVA_AVALIACAO
  const base = criar ? criarAvaliacao(r.materiaId, r.novaAvaliacao)(s) : s
  const nova: Entrega = {
    id: idNovo('e', s.entregas.map((e) => e.id)),
    titulo: r.titulo.trim(),
    materiaId: r.materiaId,
    tipo: r.tipo as TipoEntrega,
    data: r.data,
    hora: r.hora,
    valeNota: r.valeNota,
    avaliacaoId: !r.valeNota ? null : criar ? idAvaliacao(s, r.materiaId) : r.avaliacao || null,
    observacao: r.observacao.trim(),
    entregue: false,
  }
  return { ...base, entregas: [...base.entregas, nova] }
}

/** Edita a entrega `id` com o rascunho (e cria a avaliação, se "Nova avaliação…"). Preserva `entregue`/`etapa`. Rascunho inválido ou id inexistente não altera. */
export const editar = (id: string, r: Rascunho) => (s: AppState): AppState => {
  if (Object.keys(validar(r)).length || !s.entregas.some((e) => e.id === id)) return s
  const criar = r.valeNota && r.avaliacao === NOVA_AVALIACAO
  const base = criar ? criarAvaliacao(r.materiaId, r.novaAvaliacao)(s) : s
  const avaliacaoId = !r.valeNota ? null : criar ? idAvaliacao(s, r.materiaId) : r.avaliacao || null
  return {
    ...base,
    entregas: base.entregas.map((e) => (e.id === id
      ? { ...e, titulo: r.titulo.trim(), materiaId: r.materiaId, tipo: r.tipo as TipoEntrega, data: r.data, hora: r.hora, valeNota: r.valeNota, avaliacaoId, observacao: r.observacao.trim() }
      : e)),
  }
}

/** Exclui só a entrega; a avaliação em Notas (e a nota lançada) permanece. */
export const remover = (id: string) => (s: AppState): AppState => ({ ...s, entregas: s.entregas.filter((e) => e.id !== id) })

/** Move para uma coluna do quadro, antes do cartão `antesDeId` (ou no fim). 'entregue' marca como entregue; as demais reabrem na etapa.
 *  Renumera `ordem` só da coluna de destino. */
export const mover = (id: string, coluna: Coluna, antesDeId: string | null = null) => (s: AppState): AppState => {
  const alvo = s.entregas.find((e) => e.id === id)
  if (!alvo) return s
  const movida: Entrega = coluna === 'entregue' ? { ...alvo, entregue: true } : { ...alvo, entregue: false, etapa: coluna }
  const resto = ordenar(s.entregas.filter((e) => e.id !== id && colunaDe(e) === coluna))
  const i = antesDeId ? resto.findIndex((e) => e.id === antesDeId) : -1
  const nova = i < 0 ? [...resto, movida] : [...resto.slice(0, i), movida, ...resto.slice(i)]
  const ordem = new Map(nova.map((e, k) => [e.id, k + 1]))
  return { ...s, entregas: s.entregas.map((e) => (e.id === id ? { ...movida, ordem: ordem.get(id) } : ordem.has(e.id) ? { ...e, ordem: ordem.get(e.id) } : e)) }
}
