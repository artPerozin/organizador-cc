import { useState } from 'react'
import { cx } from '@/ui/cx'
import type { Leitura } from './domain'

type Props<T> = {
  valor: T // valor salvo
  formatar: (v: T) => string
  ler: (t: string) => Leitura<T>
  salvar: (v: T) => void
  rotulo: string
  /** erro "não salvo" exibido pela linha da tabela (fora da célula, para a linha não crescer) */
  erro: string | null
  erroId: string
  onErro: (erro: string | null) => void
  className?: string
  placeholder?: string
  numerico?: boolean
}

/**
 * Valor da tabela que parece texto e vira campo ao focar. Grava ao sair do campo (ou Enter), como numa planilha:
 * gravar a cada tecla salvaria o "1" de um "11" inválido. Inválido fica no campo, marcado "não salvo". Esc volta ao salvo.
 */
export function CampoInline<T>({ valor, formatar, ler, salvar, rotulo, erro, erroId, onErro, className, placeholder, numerico }: Props<T>) {
  const salvo = formatar(valor)
  const [texto, setTexto] = useState(salvo)
  const [visto, setVisto] = useState(salvo)
  if (salvo !== visto) { setVisto(salvo); setTexto(salvo) } // mudou por fora (ex.: "+ Lançar nota")
  return (
    <input type="text" inputMode={numerico ? 'decimal' : undefined} aria-label={rotulo} value={texto} placeholder={placeholder}
      className={cx('nt-campo', className)} aria-invalid={erro ? true : undefined} aria-describedby={erro ? erroId : undefined}
      onChange={(e) => { setTexto(e.target.value); if (erro) onErro(null) }}
      onBlur={() => {
        const r = ler(texto)
        if (!r.ok) { onErro(`Não salvo. ${r.erro}`); return }
        const novo = formatar(r.valor)
        setTexto(novo) // normaliza ("7," → "7")
        if (novo !== salvo) { setVisto(novo); salvar(r.valor) }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') { setTexto(salvo); onErro(null) }
        if (e.key === 'Enter') e.currentTarget.blur()
      }} />
  )
}
