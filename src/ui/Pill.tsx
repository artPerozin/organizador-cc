import type { ReactNode } from 'react'

export type Tom = 'done' | 'doing' | 'avail' | 'blocked' | 'ok' | 'warn' | 'bad' | 'neutro' | 'prova' | 'trabalho' | 'lista' | 'aula'

export const Pill = ({ tom, children }: { tom: Tom; children: ReactNode }) =>
  <span className={`pill pill--${tom}`}>{children}</span>
