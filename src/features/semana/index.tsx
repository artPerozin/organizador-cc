// Semana — pergunta: "Onde e quando tenho aula nesta semana?" · ação principal: "+ Aula" (Nova aula).
import { useEffect, useState } from 'react'
import type { Preferencias } from '@/domain/types'
import { aulasAtivas, entregasDoDia, materiasCursando } from '@/domain/selectors'
import { addDias, hoje, toISO } from '@/lib/datas'
import { useStore } from '@/store/store'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { Page as Pagina, PageHeader } from '@/ui/Page'
import { Segmented } from '@/ui/Segmented'
import { DialogoEntrega } from '@/features/entregas/DialogoEntrega'
import { definirVisao } from './actions'
import { Agenda, ID_HOJE, MateriasSemestre, MiniCalendario } from './Agenda'
import { DialogoAula } from './DialogoAula'
import { aulasDoDia, diasDaSemana, faixaSemana, numeroSemana, semanaForaDoPeriodo, semanaInicial } from './domain'
import { Grade } from './Grade'
import './semana.css'

const estreito = () => typeof matchMedia === 'function' && matchMedia('(max-width: 899px)').matches
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/** Relógio da página: atualiza a linha "agora", "encerrada" e "hoje" a cada 30 s. */
function useAgora() {
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])
  return agora
}

type Aberto = { aula: string; data: string } | { novaAula: true } | { entrega: string }

export default function Page() {
  const { state, update } = useStore()
  const agora = useAgora()
  const hj = toISO(agora)
  const [semana, setSemana] = useState(() => semanaInicial(hoje()))
  // No celular abre sempre na Agenda (a grade larga vem depois, rolando só dentro da caixa).
  const [visao, setVisao] = useState<Preferencias['semana']>(() => (estreito() ? 'agenda' : state.prefs.semana))
  const [aberto, setAberto] = useState<Aberto | null>(null)

  // Agenda: traz "hoje" à vista (no celular, no topo; no desktop, só o necessário para não esconder o cabeçalho).
  useEffect(() => {
    if (visao === 'agenda') document.getElementById(ID_HOJE)?.scrollIntoView?.({ block: estreito() ? 'start' : 'nearest' })
  }, [visao])

  const cursando = materiasCursando(state)
  const dias = diasDaSemana(semana, state)
  const nAulas = dias.reduce((n, d) => n + aulasDoDia(state, d).length, 0)
  const nEntregas = dias.reduce((n, d) => n + entregasDoDia(state, d).filter((e) => !e.entregue).length, 0)
  const fora = semanaForaDoPeriodo(semana, state.semestre)
  const trocar = (v: Preferencias['semana']) => { setVisao(v); update(definirVisao(v)) }
  const abrirAula = (id: string, data: string) => setAberto({ aula: id, data })
  const abrirEntrega = (id: string) => setAberto({ entrega: id })
  const novaAula = <Button variante="primary" icone="adicionar" onClick={() => setAberto({ novaAula: true })}>Nova aula</Button>

  const nav = (
    <div className="sem-nav">
      <Button icone="seta-esq" aria-label="Semana anterior" onClick={() => setSemana(addDias(semana, -7))} />
      <span className="sem-nav-faixa" aria-live="polite">{faixaSemana(semana)}</span>
      <Button icone="seta-dir" aria-label="Próxima semana" onClick={() => setSemana(addDias(semana, 7))} />
      <Button variante="ghost" onClick={() => setSemana(semanaInicial(hoje()))}>Hoje</Button>
      {fora && <p className="sem-fora">Fora do período do semestre</p>}
    </div>
  )

  let corpo
  if (cursando.length === 0) {
    corpo = <EmptyState frase="Escolha as matérias do semestre" detalhe="A semana mostra as aulas e entregas das matérias que você está cursando."
      acao={<a className="btn btn--primary" href="#/curso">Escolher matérias</a>} />
  } else if (visao === 'grade') {
    corpo = (
      <>
        {aulasAtivas(state).length === 0 && <EmptyState frase="Nenhuma aula cadastrada" detalhe="Cadastre as aulas do semestre para ver onde e quando elas acontecem." acao={novaAula} />}
        <Grade semana={semana} agora={agora} onAula={abrirAula} onEntrega={abrirEntrega} />
      </>
    )
  } else {
    corpo = (
      <div className="sem-ag-layout">
        {nAulas + dias.reduce((n, d) => n + entregasDoDia(state, d).length, 0) === 0
          ? <EmptyState frase="Nada nesta semana" detalhe={`Sem aulas nem entregas entre ${faixaSemana(semana)}.`} acao={novaAula} />
          : <Agenda semana={semana} agora={agora} onAula={abrirAula} onEntrega={abrirEntrega} />}
        <aside className="sem-lateral" aria-label="Calendário e matérias">
          <MiniCalendario key={semana} semana={semana} hoje={hj} onIr={setSemana} />
          <MateriasSemestre />
        </aside>
      </div>
    )
  }

  return (
    <Pagina className="sem">
      <PageHeader olho={`${state.semestre.rotulo} · semana ${numeroSemana(semana)}`} titulo="Semana"
        contexto={cursando.length > 0 ? `${plural(nAulas, 'aula', 'aulas')} · ${plural(nEntregas, 'entrega pendente', 'entregas pendentes')}` : undefined}
        visoes={cursando.length > 0 && <Segmented<Preferencias['semana']> rotulo="Visão" valor={visao} onChange={trocar}
          opcoes={[{ valor: 'grade', rotulo: 'Grade' }, { valor: 'agenda', rotulo: 'Agenda' }]} />}
        acao={cursando.length > 0 && novaAula}
        barra={cursando.length > 0 && nav} />
      <div key={visao} className="anim-visao">{corpo}</div>
      {aberto && 'aula' in aberto && <DialogoAula key={aberto.aula} id={aberto.aula} data={aberto.data} onFechar={() => setAberto(null)} />}
      {aberto && 'novaAula' in aberto && <DialogoAula onFechar={() => setAberto(null)} />}
      {aberto && 'entrega' in aberto && <DialogoEntrega key={aberto.entrega} id={aberto.entrega} onFechar={() => setAberto(null)} />}
    </Pagina>
  )
}
