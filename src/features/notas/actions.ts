// Atualizadores puros (AppState) => AppState. Notas escreve `notas` e, no vínculo com provas, `entregas`.
import type { AppState, Avaliacao } from '@/domain/types'
import { novoId } from '@/lib/id'

const naMateria = (materiaId: string, fn: (avs: Avaliacao[]) => Avaliacao[]) => (s: AppState): AppState =>
  ({ ...s, notas: { ...s.notas, [materiaId]: fn(s.notas[materiaId] ?? []) } })

const naAvaliacao = (materiaId: string, id: string, patch: Partial<Avaliacao>) =>
  naMateria(materiaId, (avs) => avs.map((a) => (a.id === id ? { ...a, ...patch } : a)))

export const mudarPeso = (materiaId: string, id: string, peso: number) => naAvaliacao(materiaId, id, { peso })
export const renomearAvaliacao = (materiaId: string, id: string, nome: string) => naAvaliacao(materiaId, id, { nome })

/** "Ajustar pesos": vários pesos de uma vez (ids ausentes ficam como estão). */
export const ajustarPesos = (materiaId: string, pesos: Record<string, number>) =>
  naMateria(materiaId, (avs) => avs.map((a) => (a.id in pesos ? { ...a, peso: pesos[a.id] } : a)))

export const adicionarAvaliacao = (materiaId: string, nome: string, peso: number, id = novoId()) =>
  naMateria(materiaId, (avs) => [...avs, { id, nome, peso, nota: null }])

/** Provas pendentes vinculadas à avaliação: lançar a nota as marca como feitas. */
export const provasPendentes = (s: AppState, avaliacaoId: string) =>
  s.entregas.filter((e) => e.avaliacaoId === avaliacaoId && e.tipo === 'Prova' && !e.entregue).map((e) => e.id)

const marcarEntregues = (ids: string[], entregue: boolean) => (s: AppState): AppState =>
  ({ ...s, entregas: s.entregas.map((e) => (ids.includes(e.id) ? { ...e, entregue } : e)) })

/** Grava a nota; com nota (não ao limpar), a prova pendente vinculada fica feita, por qualquer caminho (tabela ou diálogo). */
export const lancarNota = (materiaId: string, id: string, nota: number | null) => (s: AppState): AppState => {
  const n = naAvaliacao(materiaId, id, { nota })(s)
  return nota === null ? n : marcarEntregues(provasPendentes(s, id), true)(n)
}
export const lancarNotaPendente: (materiaId: string, id: string, nota: number) => (s: AppState) => AppState = lancarNota

/** Desfaz o "+ Lançar nota": nota volta a pendente e as provas marcadas por ele voltam a pendentes. */
export const desfazerLancamento = (materiaId: string, id: string, provas: string[]) => (s: AppState): AppState =>
  marcarEntregues(provas, false)(lancarNota(materiaId, id, null)(s))

// Contrato (ARQUITETURA): ao remover, entregas vinculadas perdem o vínculo (valeNota=false) em vez de ficarem órfãs.
export const removerAvaliacao = (materiaId: string, id: string) => (s: AppState): AppState => {
  const n = naMateria(materiaId, (avs) => avs.filter((a) => a.id !== id))(s)
  return { ...n, entregas: n.entregas.map((e) => (e.avaliacaoId === id ? { ...e, avaliacaoId: null, valeNota: false } : e)) }
}

/** Desfaz a remoção: a avaliação volta à mesma posição e as entregas (ainda sem vínculo) voltam a valer nota. */
export const restaurarAvaliacao = (materiaId: string, a: Avaliacao, indice: number, entregas: string[]) => (s: AppState): AppState => {
  const n = naMateria(materiaId, (avs) => (avs.some((x) => x.id === a.id) ? avs : [...avs.slice(0, indice), a, ...avs.slice(indice)]))(s)
  return {
    ...n,
    entregas: n.entregas.map((e) => (entregas.includes(e.id) && e.avaliacaoId === null ? { ...e, avaliacaoId: a.id, valeNota: true } : e)),
  }
}
