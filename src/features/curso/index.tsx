// Curso — "O que já fiz, o que posso cursar, como estou no curso?"; ação principal: marcar a matéria (Cursei / Cursando / Não cursei).
import type { KeyboardEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useStore } from '@/store/store'
import { Page, PageHeader } from '@/ui/Page'
import Mapa from '@/features/mapa'
import { calcular } from '@/features/mapa/domain'
import { textoResumo } from './domain'
import { Historico } from './Historico'
import './curso.css'

const ABAS = [{ id: 'mapa', rotulo: 'Mapa', titulo: 'Mapa de matérias' }, { id: 'historico', rotulo: 'Histórico', titulo: 'Histórico' }] as const

export default function Curso() {
  const { state } = useStore()
  const [params, setParams] = useSearchParams()
  const aba = params.get('aba') === 'historico' ? ABAS[1] : ABAS[0] // ?aba=historico sobrevive a recarregar
  const ir = (id: string, focar = false) => {
    setParams(id === 'mapa' ? {} : { aba: id }, { replace: true })
    if (focar) document.getElementById(`curso-aba-${id}`)?.focus()
  }
  const setas = (ev: KeyboardEvent) => {
    if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return
    ev.preventDefault()
    ir(aba.id === 'mapa' ? 'historico' : 'mapa', true)
  }
  return (
    <Page className="curso">
      <PageHeader olho="Curso" titulo={aba.titulo} contexto={textoResumo(calcular(state.status))}
        visoes={
          <div role="tablist" aria-label="Seções do curso" className="seg curso-abas">
            {ABAS.map((a) => (
              <button key={a.id} id={`curso-aba-${a.id}`} type="button" role="tab" aria-selected={a.id === aba.id}
                aria-controls="curso-painel" tabIndex={a.id === aba.id ? 0 : -1} onClick={() => ir(a.id)} onKeyDown={setas}>
                {a.rotulo}
              </button>
            ))}
          </div>
        } />
      <div id="curso-painel" role="tabpanel" aria-labelledby={`curso-aba-${aba.id}`} key={aba.id} className="curso-painel anim-visao">
        {aba.id === 'mapa' ? <Mapa /> : <Historico />}
      </div>
    </Page>
  )
}
