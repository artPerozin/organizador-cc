export interface Opcao<T extends string> { valor: T; rotulo: string }

/** Alternador de visões (variantes A/B dos wireframes). */
export function Segmented<T extends string>({ rotulo, valor, opcoes, onChange }:
  { rotulo: string; valor: T; opcoes: Opcao<T>[]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={rotulo} className="seg">
      {opcoes.map((o) => (
        <button key={o.valor} type="button" aria-pressed={o.valor === valor} onClick={() => onChange(o.valor)}>{o.rotulo}</button>
      ))}
    </div>
  )
}
