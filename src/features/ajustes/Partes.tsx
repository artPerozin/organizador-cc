// Peças da tela de configuração: seção (título h2 à esquerda, conteúdo à direita) e item (texto + ação), separados por divisores.
import type { ReactNode } from 'react'
import { cx } from '@/ui/cx'

export function Secao({ id, titulo, descricao, children }: { id: string; titulo: string; descricao?: string; children: ReactNode }) {
  return (
    <section className="aj-secao" aria-labelledby={id}>
      <div className="aj-secao-cab">
        <h2 id={id}>{titulo}</h2>
        {descricao && <p className="aj-secao-desc">{descricao}</p>}
      </div>
      <div className="aj-secao-corpo">{children}</div>
    </section>
  )
}

export function Item({ titulo, acao, tom, children }:
  { titulo: ReactNode; acao?: ReactNode; tom?: 'aviso' | 'perigo'; children?: ReactNode }) {
  return (
    <div className={cx('aj-item', tom && `aj-item--${tom}`)}>
      <div className="aj-item-texto">
        <p className="aj-item-titulo">{titulo}</p>
        {children && <div className="aj-item-desc">{children}</div>}
      </div>
      {acao && <div className="aj-item-acao">{acao}</div>}
    </div>
  )
}
