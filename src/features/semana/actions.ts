// Atualizadores puros da frente Semana. Escreve só em aulas, semestre e prefs.semana.
import type { AppState, Aula, Preferencias, Semestre } from '@/domain/types'

// crypto.randomUUID exige contexto seguro; um id local basta (só desambigua aulas no navegador).
const novoId = () => `aula-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

export const adicionarAula = (dados: Omit<Aula, 'id'>, id: string = novoId()) => (s: AppState): AppState =>
  ({ ...s, aulas: [...s.aulas, { ...dados, id }] })

export const removerAula = (id: string) => (s: AppState): AppState =>
  ({ ...s, aulas: s.aulas.filter((a) => a.id !== id) })

export const definirSemestre = (p: Partial<Semestre>) => (s: AppState): AppState =>
  ({ ...s, semestre: { ...s.semestre, ...p } })

export const definirVisao = (semana: Preferencias['semana']) => (s: AppState): AppState =>
  ({ ...s, prefs: { ...s.prefs, semana } })

export const editarAula = (id: string, dados: Omit<Aula, 'id'>) => (s: AppState): AppState =>
  ({ ...s, aulas: s.aulas.map((a) => (a.id === id ? { ...dados, id } : a)) })

export const definirPeriodo = (semanaPeriodo: Preferencias['semanaPeriodo']) => (s: AppState): AppState =>
  ({ ...s, prefs: { ...s.prefs, semanaPeriodo } })
