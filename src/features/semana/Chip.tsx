import type { Entrega, TipoEntrega } from '@/domain/types'
import { Pill, type Tom } from '@/ui/Pill'
import { estadoEntrega, rotuloEntrega } from './domain'

export const TOM: Record<'Aula' | TipoEntrega, Tom> = { Aula: 'aula', Lista: 'lista', Trabalho: 'trabalho', Prova: 'prova', Estudo: 'aula' }

/** Chip "Lista 6 · EDA II" (topo do dia na grade e células do mês). Atrasada = anel vermelho; entregue = riscado. */
export function ChipEntrega({ e, hoje }: { e: Entrega; hoje: string }) {
  const est = estadoEntrega(e, hoje)
  return (
    <span className={`sem-chip sem-chip--${est}`}>
      <Pill tom={TOM[e.tipo]}>{rotuloEntrega(e)}{est !== 'pendente' && <span className="sr-only"> ({est})</span>}</Pill>
    </span>
  )
}
