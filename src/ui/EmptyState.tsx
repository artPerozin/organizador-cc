import type { ReactNode } from 'react'

/** Estado vazio: uma frase + (opcional) um detalhe + uma ação. Sem ilustração. */
export function EmptyState({ frase, detalhe, acao }: { frase: ReactNode; detalhe?: ReactNode; acao?: ReactNode }) {
  return (
    <div className="vazio">
      <p className="vazio-frase">{frase}</p>
      {detalhe && <p className="vazio-detalhe">{detalhe}</p>}
      {acao}
    </div>
  )
}
