import type { AppState, Preferencias, StatusMateria } from '@/domain/types'

export const marcar = (id: string, st: StatusMateria) => (s: AppState): AppState =>
  ({ ...s, status: { ...s.status, [id]: st } })

export const mudarVisao = (v: Preferencias['mapa']) => (s: AppState): AppState =>
  ({ ...s, prefs: { ...s.prefs, mapa: v } })
