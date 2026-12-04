// Ficha da disciplina no semestre atual (professor, links, anotações, faltas). Puro; ações (AppState) => AppState.
// Compartilhado: Disciplinas edita tudo; Hoje e Semana registram falta.
import type { AppState, InfoDisciplina } from './types'
import { aulasAtivas, infoDisciplina } from './selectors'
import { diffDias } from '@/lib/datas'

export const FREQUENCIA_MINIMA = 0.75 // regra de aprovação: presença ≥ 75%

export const atualizarDisciplina = (materiaId: string, mudanca: Partial<InfoDisciplina>) => (s: AppState): AppState =>
  ({ ...s, disciplinas: { ...s.disciplinas, [materiaId]: { ...infoDisciplina(s, materiaId), ...mudanca } } })

/** delta = +1 (faltei) ou -1 (desfazer). Nunca fica negativo. */
export const registrarFalta = (materiaId: string, delta: 1 | -1) => (s: AppState): AppState =>
  atualizarDisciplina(materiaId, { faltas: Math.max(0, infoDisciplina(s, materiaId).faltas + delta) })(s)

/** Aulas previstas no semestre: o número digitado na ficha; senão aulas por semana × semanas do período; null se não dá para saber. */
export function aulasPrevistas(s: AppState, materiaId: string): number | null {
  const digitado = infoDisciplina(s, materiaId).aulasPrevistas
  if (digitado !== null) return digitado
  const porSemana = aulasAtivas(s).filter((a) => a.materiaId === materiaId).length
  const { inicio, fim } = s.semestre
  if (!porSemana || !inicio || !fim || fim < inicio) return null
  return porSemana * Math.ceil((diffDias(fim, inicio) + 1) / 7)
}

export type TomFaltas = 'ok' | 'atencao' | 'risco' | 'estourou'
export interface Frequencia { faltas: number; previstas: number | null; limite: number | null; restam: number | null; tom: TomFaltas }

/** limite = faltas que ainda mantêm 75% de presença. Atenção com ≤ 2 restantes; risco com 0; estourou acima do limite. */
export function frequencia(s: AppState, materiaId: string): Frequencia {
  const faltas = infoDisciplina(s, materiaId).faltas
  const previstas = aulasPrevistas(s, materiaId)
  if (previstas === null) return { faltas, previstas, limite: null, restam: null, tom: 'ok' }
  const limite = Math.floor(previstas * (1 - FREQUENCIA_MINIMA))
  const restam = limite - faltas
  return { faltas, previstas, limite, restam, tom: restam < 0 ? 'estourou' : restam === 0 ? 'risco' : restam <= 2 ? 'atencao' : 'ok' }
}
