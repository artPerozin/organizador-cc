import { createContext, useContext, useId, type ComponentProps, type ReactNode } from 'react'
import { cx } from './cx'
import { Icon } from './Icon'

interface Ligacao { id: string; descr?: string; invalido: boolean }
const Ctx = createContext<Ligacao | null>(null)

/**
 * Campo com rótulo sempre visível; dica e erro abaixo, ligados ao controle por aria-describedby.
 * Ex.: <Field rotulo="Título" erro={erros.titulo}><Input value={t} onChange={…} onBlur={validar} /></Field>
 * (validar no blur e limpar ao digitar é do formulário; o Field só mostra.)
 */
export function Field({ rotulo, erro, dica, className, children }:
  { rotulo: ReactNode; erro?: string; dica?: ReactNode; className?: string; children: ReactNode }) {
  const id = useId()
  const descr = cx(dica ? `${id}-dica` : null, erro && `${id}-erro`) || undefined
  return (
    <div className={cx('field', className)}>
      <label htmlFor={id}>{rotulo}</label>
      <Ctx.Provider value={{ id, descr, invalido: !!erro }}>{children}</Ctx.Provider>
      {dica && <p id={`${id}-dica`} className="field-dica">{dica}</p>}
      {erro && <p id={`${id}-erro`} className="field-erro"><Icon nome="alerta" tamanho={16} />{erro}</p>}
    </div>
  )
}

function useLigacao(p: { id?: string; 'aria-describedby'?: string; 'aria-invalid'?: ComponentProps<'input'>['aria-invalid'] }) {
  const c = useContext(Ctx)
  return {
    id: p.id ?? c?.id,
    'aria-describedby': cx(c?.descr, p['aria-describedby']) || undefined,
    'aria-invalid': c?.invalido || p['aria-invalid'] || undefined,
  }
}

export function Input({ className, ...p }: ComponentProps<'input'>) {
  return <input {...p} {...useLigacao(p)} className={cx('input', className)} />
}
export function Select({ className, ...p }: ComponentProps<'select'>) {
  return <select {...p} {...useLigacao(p)} className={cx('input', className)} />
}
export function Textarea({ className, ...p }: ComponentProps<'textarea'>) {
  return <textarea {...p} {...useLigacao(p)} className={cx('input', className)} />
}
