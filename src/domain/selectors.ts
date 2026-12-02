import type { AppState, Entrega } from './types'
import { CURRICULO } from '@/data/curriculo'

const POR_ID = new Map(CURRICULO.map((m) => [m.id, m]))
export const materia = (id: string) => POR_ID.get(id)

/** Texto de peso exibido nas entregas: "vale 30%" (prova/trabalho) ou "parte de Listas (20%)" (lista). '' se não vale nota. */
export function textoPeso(e: Entrega, notas: AppState['notas']): string {
  if (!e.valeNota || !e.avaliacaoId) return ''
  const a = notas[e.materiaId]?.find((x) => x.id === e.avaliacaoId)
  if (!a) return ''
  return e.tipo === 'Lista' ? `parte de ${a.nome} (${a.peso}%)` : `vale ${a.peso}%`
}

export const entregasDoDia = (s: AppState, data: string) =>
  s.entregas.filter((e) => e.data === data).sort((a, b) => a.hora.localeCompare(b.hora))
