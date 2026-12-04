import { useMemo, useState } from 'react'
import type { Materia, StatusMateria } from '@/domain/types'
import { dadosDaMateria, estaCursando, materia, siglaMateria } from '@/domain/selectors'
import { useStore } from '@/store/store'
import { confirmar } from '@/ui/feedback'
import { Page as Pagina, PageHeader } from '@/ui/Page'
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
  /** Sair de "cursando" esconde aulas, entregas e notas da matéria nos outros módulos: avisa antes. */
  const onMarcar = async (st: StatusMateria) => {
    if (estaCursando(state, selId) && st !== 'doing') {
      const { aulas, entregas, avaliacoes } = dadosDaMateria(state, selId)
      if (aulas + entregas + avaliacoes > 0 && !(await confirmar(`Tirar ${siglaMateria(state, selId)} de "Cursando"?`,
        `${aulas} aula(s), ${entregas} entrega(s) e ${avaliacoes} avaliação(ões) dela deixam de aparecer na Grade, em Entregas e em Notas. Os dados são mantidos se você voltar a marcar como Cursando.`, 'Tirar de Cursando'))) return
    }
    update(marcar(selId, st))
  }
  const props = {
    sel: materia(selId) as Materia, calc, status: state.status,
    onSelect: setSelId, onMarcar,
  }
  return (
    <Pagina className="mapa">
      <PageHeader olho={`Curso · ${state.prefs.mapa === 'area' ? 'por área' : 'por fase'}`} titulo="Mapa de matérias"
        visoes={<Segmented rotulo="Visão do mapa" valor={state.prefs.mapa === 'area' ? 'area' : 'fase'}
          opcoes={[{ valor: 'fase', rotulo: 'Por fase' }, { valor: 'area', rotulo: 'Por área' }]}
          onChange={(v) => update(mudarVisao(v))} />}
        barra={<Creditos calc={calc} />} />
      {state.prefs.mapa === 'area' ? <VisaoArea {...props} /> : <VisaoFase {...props} />}
    </Pagina>
  )
}
