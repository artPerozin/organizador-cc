import type { ReactNode } from 'react'
import { Icon, type NomeIcone } from './Icon'

export type Tom = 'done' | 'doing' | 'avail' | 'blocked' | 'ok' | 'warn' | 'bad' | 'neutro' | 'prova' | 'trabalho' | 'lista' | 'aula'

// Status nunca só por cor: glifo SVG + texto. Tipos (prova, lista…) não têm cor nem glifo: aparecem como Tag.
const GLIFO: Partial<Record<Tom, NomeIcone>> = {
  done: 'check', ok: 'check', doing: 'meio', warn: 'meio', avail: 'circulo', blocked: 'fechar', bad: 'fechar',
}

export function Pill({ tom, children }: { tom: Tom; children: ReactNode }) {
  const g = GLIFO[tom]
  return <span className={`pill pill--${tom}`}>{g && <Icon nome={g} tamanho={14} />}{children}</span>
}

/** Rótulo neutro (tipo de entrega etc.), em rótulo-olho. */
export const Tag = ({ children }: { children: ReactNode }) => <span className="tag">{children}</span>
