// Página Notas: visões tabela (Notas-A) | simulador (Notas-B), alternáveis e persistidas em prefs.notas.
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore, materiasCursando } from '@/store/store'
import { Page as Pagina, PageHeader } from '@/ui/Page'
import { Segmented, type Opcao } from '@/ui/Segmented'
import type { Preferencias } from '@/domain/types'
import { mudarVisao } from './actions'
import { Tabela } from './Tabela'
import { Simulador } from './Simulador'
import { LancarNota } from './LancarNota'
import './notas.css'

const VISOES: Opcao<Preferencias['notas']>[] = [{ valor: 'tabela', rotulo: 'Tabela' }, { valor: 'simulador', rotulo: 'Simulador' }]

export default function Page() {
  const { state, update } = useStore()
  const ids = materiasCursando(state)
  const visao = state.prefs.notas
  const [tab, setTab] = useState<string>()
  const atual = tab && ids.includes(tab) ? tab : ids[0]
  const [lancando, setLancando] = useState(false)
  const [aviso, setAviso] = useState('')
  const [focarNovo, setFocarNovo] = useState(false)
  const botao = useRef<HTMLButtonElement>(null)

  const fechar = () => { setLancando(false); botao.current?.focus() }
  const trocarVisao = (v: Preferencias['notas']) => { setFocarNovo(false); update(mudarVisao(v)) }

  return (
    <Pagina className="nt">
      <PageHeader olho={`${state.semestre.rotulo} · ${visao === 'tabela' ? 'avaliações' : 'simulador'}`} titulo="Notas"
        visoes={<Segmented rotulo="Visão" valor={visao} opcoes={VISOES} onChange={trocarVisao} />}
        acao={ids.length > 0 && (
          <button ref={botao} type="button" className="btn btn--primary" aria-expanded={lancando}
            onClick={() => { setAviso(''); setLancando(!lancando) }}>+ Lançar nota</button>
        )} />
      {lancando && (
        <LancarNota ids={ids} preferida={visao === 'tabela' ? atual : undefined} onFechar={fechar}
          onLancada={(id, texto) => { setTab(id); setAviso(texto); fechar() }} />
      )}
      <p role="status" className="sr-only">{aviso}</p>
      {ids.length === 0 ? (
        <p className="nt-vazio">Nenhuma matéria cursando. Marque matérias como “Cursando” no <Link to="/mapa">Mapa de matérias</Link>.</p>
      ) : visao === 'tabela' ? (
        <Tabela ids={ids} atual={atual} onTab={(id) => { setFocarNovo(false); setTab(id) }} focarNovo={focarNovo} />
      ) : (
        <Simulador ids={ids} onEditar={(id) => { setTab(id); setFocarNovo(true); update(mudarVisao('tabela')) }} />
      )}
    </Pagina>
  )
}
