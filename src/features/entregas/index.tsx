// Entregas — pergunta: "O que preciso entregar e até quando?" · ação principal: "+ Nova entrega".
import { useState } from 'react'
import type { Preferencias } from '@/domain/types'
import { entregasAtivas, materiasCursando, siglaMateria } from '@/domain/selectors'
import { nomeMes, toISO } from '@/lib/datas'
import { useHoje } from '@/lib/useHoje'
import { useStore } from '@/store/store'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { Page as Pagina, PageHeader } from '@/ui/Page'
import { Segmented, type Opcao } from '@/ui/Segmented'
import { definirVisao } from './actions'
import { Calendario } from './Calendario'
import { DialogoEntrega } from './DialogoEntrega'
import { filtrar, rotuloFiltro, textoContexto, TIPOS, type FiltroTipo } from './domain'
import { Quadro } from './Quadro'
import './entregas.css'

const VISOES: Opcao<Preferencias['entregas']>[] = [{ valor: 'quadro', rotulo: 'Quadro' }, { valor: 'calendario', rotulo: 'Calendário' }]
const FILTROS: FiltroTipo[] = ['Todos', ...TIPOS]
const mesDe = (iso: string) => ({ ano: Number(iso.slice(0, 4)), mes0: Number(iso.slice(5, 7)) - 1 })

type Aberto = { id: string } | { nova: { data?: string; materiaId?: string } }

export default function Page() {
  const { state, update } = useStore()
  const ref = useHoje()
  const visao = state.prefs.entregas
  const [tipo, setTipo] = useState<FiltroTipo>('Todos')
  const [filtroMateria, setFiltroMateria] = useState('')
  const [mes, setMes] = useState(() => mesDe(ref))
  const [aberto, setAberto] = useState<Aberto | null>(null)

  const cursando = materiasCursando(state)
  const materiaId = cursando.includes(filtroMateria) ? filtroMateria : '' // matéria que saiu de "cursando" deixa de filtrar
  const ativas = entregasAtivas(state)
  const visiveis = filtrar(ativas, tipo, materiaId)
  const nova = (data?: string) => setAberto({ nova: { data, materiaId: materiaId || undefined } })
  const limpar = () => { setTipo('Todos'); setFiltroMateria('') }
  const moverMes = (n: number) => setMes(({ ano, mes0 }) => mesDe(toISO(new Date(ano, mes0 + n, 1))))

  const filtros = (
    <div className="ent-filtros">
      <div role="group" aria-label="Filtrar por tipo" className="ent-chips">
        {FILTROS.map((t) => (
          <button key={t} type="button" className="ent-filtro" aria-pressed={t === tipo} onClick={() => setTipo(t)}>{rotuloFiltro(t)}</button>
        ))}
      </div>
      <label className="ent-materia">Matéria
        <select className="input" aria-label="Filtrar por matéria" value={materiaId} onChange={(e) => setFiltroMateria(e.target.value)}>
          <option value="">Todas</option>
          {cursando.map((m) => <option key={m} value={m}>{siglaMateria(state, m)}</option>)}
        </select>
      </label>
    </div>
  )
  const navMes = (
    <div className="ent-nav">
      <Button icone="seta-esq" aria-label="Mês anterior" onClick={() => moverMes(-1)} />
      <span className="ent-mes" aria-live="polite">{nomeMes(mes.ano, mes.mes0)}</span>
      <Button icone="seta-dir" aria-label="Próximo mês" onClick={() => moverMes(1)} />
      <Button variante="ghost" onClick={() => setMes(mesDe(ref))}>Hoje</Button>
    </div>
  )

  let corpo
  if (cursando.length === 0) {
    corpo = <EmptyState frase="Escolha as matérias do semestre" detalhe="Entregas e provas aparecem para as matérias que você está cursando."
      acao={<a className="btn btn--primary" href="#/curso">Escolher matérias</a>} />
  } else if (ativas.length === 0) {
    corpo = <EmptyState frase="Nenhuma entrega ainda" detalhe="Anote listas, trabalhos, provas e sessões de estudo com o prazo de cada uma."
      acao={<Button variante="primary" icone="adicionar" onClick={() => nova()}>Nova entrega</Button>} />
  } else if (visiveis.length === 0) {
    corpo = <EmptyState frase="Nenhuma entrega com esse filtro" acao={<Button onClick={limpar}>Limpar filtros</Button>} />
  } else if (visao === 'calendario') {
    corpo = <Calendario entregas={visiveis} mes={mes} onAbrir={(id) => setAberto({ id })} onNova={nova} />
  } else {
    corpo = <Quadro entregas={visiveis} materiaPadrao={materiaId} onAbrir={(id) => setAberto({ id })} />
  }

  return (
    <Pagina className="ent">
      <PageHeader olho={`${state.semestre.rotulo} · ${visao === 'calendario' ? 'calendário' : 'quadro'}`} titulo="Entregas e provas"
        contexto={textoContexto(ativas, ref) || undefined}
        visoes={cursando.length > 0 && <Segmented rotulo="Visão" valor={visao} opcoes={VISOES} onChange={(v) => update(definirVisao(v))} />}
        acao={cursando.length > 0 && <Button variante="primary" icone="adicionar" onClick={() => nova()}>Nova entrega</Button>}
        barra={ativas.length > 0 && <>{visao === 'calendario' && navMes}{filtros}</>} />
      <div key={visao} className="anim-visao">{corpo}</div>
      {aberto && (
        <DialogoEntrega key={'id' in aberto ? aberto.id : 'nova'} id={'id' in aberto ? aberto.id : undefined}
          inicial={'nova' in aberto ? aberto.nova : undefined} onFechar={() => setAberto(null)} />
      )}
    </Pagina>
  )
}
