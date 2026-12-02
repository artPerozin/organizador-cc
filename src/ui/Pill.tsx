import type { ReactNode } from 'react'

export type Tom = 'done' | 'doing' | 'avail' | 'blocked' | 'ok' | 'warn' | 'bad' | 'prova' | 'trabalho' | 'lista' | 'aula'

export const Pill = ({ tom, children }: { tom: Tom; children: ReactNode }) =>
  <span className={`pill pill--${tom}`}>{children}</span>
