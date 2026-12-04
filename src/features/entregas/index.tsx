import type { Preferencias } from '@/domain/types'
import { useStore } from '@/store/store'
import { Page as Pagina } from '@/ui/Page'
import { Segmented, type Opcao } from '@/ui/Segmented'
import { definirVisao } from './actions'
import { VisaoCalendario } from './Calendario'
import { VisaoQuadro } from './Quadro'
import './entregas.css'

// Quadro (estilo Trello, substitui a lista) e Calendário dos wireframes como visões alternáveis (ADR 0002).
const VISOES: Opcao<Preferencias['entregas']>[] = [{ valor: 'quadro', rotulo: 'Quadro' }, { valor: 'calendario', rotulo: 'Calendário' }]

export default function Page() {
  const { state, update } = useStore()
  const visao = state.prefs.entregas
  const seg = <Segmented rotulo="Visão" valor={visao} opcoes={VISOES} onChange={(v) => update(definirVisao(v))} />
  return <Pagina className="ent">{visao === 'calendario' ? <VisaoCalendario seg={seg} /> : <VisaoQuadro seg={seg} />}</Pagina>
}
