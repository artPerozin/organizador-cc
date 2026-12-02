// Atualizadores puros (AppState) => AppState. Notas só escreve `notas` e `prefs.notas`.
import type { AppState, Avaliacao, Preferencias } from '@/domain/types'

const naMateria = (materiaId: string, fn: (avs: Avaliacao[]) => Avaliacao[]) => (s: AppState): AppState =>
  ({ ...s, notas: { ...s.notas, [materiaId]: fn(s.notas[materiaId] ?? []) } })

const naAvaliacao = (materiaId: string, id: string, patch: Partial<Avaliacao>) =>
  naMateria(materiaId, (avs) => avs.map((a) => (a.id === id ? { ...a, ...patch } : a)))

export const lancarNota = (materiaId: string, id: string, nota: number | null) => naAvaliacao(materiaId, id, { nota })
export const mudarPeso = (materiaId: string, id: string, peso: number) => naAvaliacao(materiaId, id, { peso })

const novoId = () => `av-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
export const adicionarAvaliacao = (materiaId: string, nome: string, peso: number, id = novoId()) =>
  naMateria(materiaId, (avs) => [...avs, { id, nome, peso, nota: null }])

// Contrato (ARQUITETURA): ao remover, entregas vinculadas perdem o vínculo (valeNota=false) em vez de ficarem órfãs.
export const removerAvaliacao = (materiaId: string, id: string) => (s: AppState): AppState => {
  const n = naMateria(materiaId, (avs) => avs.filter((a) => a.id !== id))(s)
  return { ...n, entregas: n.entregas.map((e) => (e.avaliacaoId === id ? { ...e, avaliacaoId: null, valeNota: false } : e)) }
}

export const mudarVisao = (notas: Preferencias['notas']) => (s: AppState): AppState =>
  ({ ...s, prefs: { ...s.prefs, notas } })
