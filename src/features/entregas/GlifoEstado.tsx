import { Icon, type NomeIcone } from '@/ui/Icon'
import type { Estado } from './domain'

const GLIFO: Record<Estado, NomeIcone | null> = { atrasada: 'alerta', aguardando: 'relogio', entregue: 'check', pendente: null }

/** Glifo do estado da entrega (estado nunca só por cor; o texto vem ao lado). */
export function GlifoEstado({ estado }: { estado: Estado }) {
  const g = GLIFO[estado]
  return g && <Icon nome={g} tamanho={14} className={estado === 'entregue' ? 'anim-check' : undefined} />
}
