import type { StatusSync } from './sync'
import { useSync } from './EstadoNuvem'

const TEXTO: Record<StatusSync, string> = {
  salvo: 'Salvo',
  salvando: 'Salvando…',
  pendente: 'Não enviado',
  'somente-leitura': 'Somente leitura',
  conflito: 'Conflito',
}

/** Indicador discreto para a casca. Sem estilo próprio: `data-status` serve de gancho para o CSS. Nada no modo local. */
export function IndicadorSync({ className }: { className?: string }) {
  const s = useSync()
  if (!s) return null
  return <span role="status" className={className} data-status={s.status} title={s.aviso}>{TEXTO[s.status]}</span>
}
