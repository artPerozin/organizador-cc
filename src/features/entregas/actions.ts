// Atualizadores puros (AppState) => AppState. Escrevem só state.entregas, state.prefs.entregas
// e (exceção do contrato) acrescentam Avaliacao em state.notas[materiaId].
import type { AppState, Entrega, Preferencias, TipoEntrega } from '@/domain/types'
import { NOVA_AVALIACAO, validar, type Rascunho } from './domain'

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
