import { useMemo, useState } from 'react'
import type { Materia, StatusMateria } from '@/domain/types'
import { materia } from '@/domain/selectors'
import { useStore } from '@/store/store'
import { Segmented } from '@/ui/Segmented'
import { marcar, mudarVisao } from './actions'
import { Creditos } from './Comuns'
import { calcular } from './domain'
import { VisaoArea } from './VisaoArea'
import { VisaoFase } from './VisaoFase'
import './mapa.css'

export default function Page() {
  const { state, update } = useStore()
  const [selId, setSelId] = useState('TEG') // compartilhada entre as visões
  const calc = useMemo(() => calcular(state.status), [state.status])
  const props = {
    sel: materia(selId) as Materia, calc, status: state.status,
    onSelect: setSelId, onMarcar: (st: StatusMateria) => update(marcar(selId, st)),
  }
  return (
    <main className="page mapa">
      <header className="page-head">
        <div className="mapa-titulo">
          <h1>Mapa de matérias</h1>
          <Segmented rotulo="Visão do mapa" valor={state.prefs.mapa === 'area' ? 'area' : 'fase'}
            opcoes={[{ valor: 'fase', rotulo: 'Por fase' }, { valor: 'area', rotulo: 'Por área' }]}
            onChange={(v) => update(mudarVisao(v))} />
        </div>
        <Creditos calc={calc} />
      </header>
      {state.prefs.mapa === 'area' ? <VisaoArea {...props} /> : <VisaoFase {...props} />}
    </main>
  )
}
