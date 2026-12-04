import type { Entrega } from '@/domain/types'
import { siglaMateria } from '@/domain/selectors'
import { useStore } from '@/store/store'
import { corDaMateria, MateriaDot } from '@/ui/MateriaDot'
import { estadoDe, textoRelativo } from '@/features/entregas/domain'
import { GlifoEstado } from '@/features/entregas/GlifoEstado'

/** Chip "Lista 6 · EDA II" no topo do dia da grade. Abre a entrega; o nome acessível traz tipo, estado e hora. */
export function ChipEntrega({ e, hoje, onAbrir }: { e: Entrega; hoje: string; onAbrir: (id: string) => void }) {
  const { state } = useStore()
  const est = estadoDe(e, hoje)
  const texto = `${e.titulo} · ${siglaMateria(state, e.materiaId)}`
  const nome = [texto, e.tipo, est !== 'pendente' && textoRelativo(e, hoje), e.hora || 'fim do dia'].filter(Boolean).join(', ')
  return (
    <button type="button" className={`sem-chip sem-chip--${est}`} aria-label={nome} onClick={() => onAbrir(e.id)}>
      <MateriaDot cor={corDaMateria(state, e.materiaId)} /><GlifoEstado estado={est} />
      <span className="sem-chip-texto">{texto}</span>
    </button>
  )
}
