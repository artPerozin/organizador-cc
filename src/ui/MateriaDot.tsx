import type { CSSProperties } from 'react'
import type { AppState } from '@/domain/types'
import { materiasCursando } from '@/store/store'

/**
 * Cor de identidade da matéria (var(--mat-1…8)). Estável dentro do semestre: posição na lista de matérias cursando
 * (ordem fixa por fase/sigla); fora dela, um hash do id.
 */
export function corDaMateria(state: AppState, id: string): string {
  const i = materiasCursando(state).indexOf(id)
  const n = i >= 0 ? i : [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
  return `var(--mat-${(n % 8) + 1})`
}

/** Ponto de 8 px na cor da matéria. Decorativo: a sigla vem em texto ao lado. */
export const MateriaDot = ({ cor }: { cor: string }) =>
  <span className="mdot" aria-hidden="true" style={{ '--c': cor } as CSSProperties} />
