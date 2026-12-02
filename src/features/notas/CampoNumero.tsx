import { useId, useState, type InputHTMLAttributes } from 'react'
import { fmtEntrada, type Leitura } from './domain'

type Props = { valor: number | null; ler: (t: string) => Leitura; onValido: (v: number | null) => void; rotulo: string }
  & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'>

/** Campo de texto numérico: mantém o que foi digitado, só grava quando válido e explica o erro (aria-invalid + descrição). */
export function CampoNumero({ valor, ler, onValido, rotulo, className, ...resto }: Props) {
  const [texto, setTexto] = useState(fmtEntrada(valor))
  const [visto, setVisto] = useState(valor)
  if (valor !== visto) { setVisto(valor); setTexto(fmtEntrada(valor)) } // mudou por fora (ex.: "+ Lançar nota")
  const leitura = ler(texto)
  const erroId = useId()
  return (
    <>
      <input {...resto} type="text" inputMode="decimal" aria-label={rotulo} value={texto} className={`input ${className ?? ''}`}
        aria-invalid={!leitura.ok || undefined} aria-describedby={leitura.ok ? undefined : erroId}
        onChange={(e) => {
          const t = e.target.value
          setTexto(t)
          const r = ler(t)
          if (r.ok) { setVisto(r.valor); onValido(r.valor) }
        }} />
      {!leitura.ok && <span id={erroId} className="nt-erro">{leitura.erro}</span>}
    </>
  )
}
