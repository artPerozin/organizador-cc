import type { Preferencias } from '@/domain/types'
import { useStore } from '@/store/store'
import { Segmented, type Opcao } from '@/ui/Segmented'
import { definirVisao } from './actions'
import { VisaoCalendario } from './Calendario'
import { VisaoLista } from './Lista'
import './entregas.css'

// Variantes A (lista) e B (calendário) dos wireframes como visões alternáveis (ADR 0002).
const VISOES: Opcao<Preferencias['entregas']>[] = [{ valor: 'lista', rotulo: 'Lista' }, { valor: 'calendario', rotulo: 'Calendário' }]

export default function Page() {
  const { state, update } = useStore()
  const visao = state.prefs.entregas
  const seg = <Segmented rotulo="Visão" valor={visao} opcoes={VISOES} onChange={(v) => update(definirVisao(v))} />
  return <main className="page ent">{visao === 'calendario' ? <VisaoCalendario seg={seg} /> : <VisaoLista seg={seg} />}</main>
}
