import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useStore } from '@/store/store'
import { Segmented } from '@/ui/Segmented'
import { addDias, hoje, inicioSemana, nomeMes, toISO } from '@/lib/datas'
import type { Preferencias } from '@/domain/types'
import { definirPeriodo, definirVisao } from './actions'
import { faixaSemana } from './domain'
import { Grade } from './Grade'
import { Agenda, MateriasSemestre, MiniCalendario } from './Agenda'
import { Mes } from './Mes'
import { FormAula } from './FormAula'
import './semana.css'

type Periodo = 'semana' | 'mes'
interface MesRef { ano: number; mes0: number }
const mesDe = (iso: string): MesRef => ({ ano: Number(iso.slice(0, 4)), mes0: Number(iso.slice(5, 7)) - 1 })
const moverMes = ({ ano, mes0 }: MesRef, n: number): MesRef => mesDe(toISO(new Date(ano, mes0 + n, 1)))

/** Relógio da página: atualiza a linha "agora", "terminou" e "hoje" a cada 30 s. */
function useAgora() {
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])
  return agora
}

function NavPeriodo({ rotulo, ant, prox, onMover, onHoje }:
  { rotulo: string; ant: string; prox: string; onMover: (n: number) => void; onHoje: () => void }) {
  return (
    <div className="sem-nav">
      <button type="button" className="btn btn--icon" aria-label={ant} onClick={() => onMover(-1)}>‹</button>
      <span className="sem-nav-faixa" aria-live="polite">{rotulo}</span>
      <button type="button" className="btn btn--icon" aria-label={prox} onClick={() => onMover(1)}>›</button>
      <button type="button" className="btn" onClick={onHoje}>Hoje</button>
    </div>
  )
}

export default function Page() {
  const { state, update } = useStore()
  const agora = useAgora()
  const hj = toISO(agora)
  const visao = state.prefs.semana
  const [semana, setSemana] = useState(() => inicioSemana(hoje()))
  const [mes, setMes] = useState(() => mesDe(hoje()))
  const periodo = state.prefs.semanaPeriodo
  const setPeriodo = (p: Periodo) => update(definirPeriodo(p))
  const [formAberto, setFormAberto] = useState(false)
  const focoRef = useRef<HTMLSelectElement>(null)
  const botaoAulaRef = useRef<HTMLButtonElement>(null)

  const irHoje = () => {
    setSemana(inicioSemana(hoje()))
    setMes(mesDe(hoje()))
  }
  const novaAula = () => {
    // Na grade o formulário está sempre visível; na agenda ele abre (montado antes do foco).
    if (visao === 'agenda') flushSync(() => setFormAberto(true))
    focoRef.current?.focus()
  }
  const fecharForm = () => {
    setFormAberto(false)
    botaoAulaRef.current?.focus()
  }

  const nav = periodo === 'semana'
    ? <NavPeriodo rotulo={faixaSemana(semana)} ant="Semana anterior" prox="Próxima semana"
        onMover={(n) => setSemana(addDias(semana, 7 * n))} onHoje={irHoje} />
    : <NavPeriodo rotulo={nomeMes(mes.ano, mes.mes0)} ant="Mês anterior" prox="Próximo mês"
        onMover={(n) => setMes(moverMes(mes, n))} onHoje={irHoje} />
  const principal = periodo === 'mes'
    ? <Mes ano={mes.ano} mes0={mes.mes0} agora={agora} />
    : visao === 'grade' ? <Grade semana={semana} agora={agora} /> : <Agenda semana={semana} agora={agora} />

  return (
    <main className="page sem">
      <div className="page-head">
        <h1>Grade da semana</h1>
        <div className="sem-acoes">
          <Segmented<Preferencias['semana']> rotulo="Formato" valor={visao} onChange={(v) => update(definirVisao(v))}
            opcoes={[{ valor: 'grade', rotulo: 'Grade' }, { valor: 'agenda', rotulo: 'Agenda' }]} />
          <Segmented<Periodo> rotulo="Visualização" valor={periodo} onChange={setPeriodo}
            opcoes={[{ valor: 'semana', rotulo: 'Semana' }, { valor: 'mes', rotulo: 'Mês' }]} />
          <button ref={botaoAulaRef} type="button" className="btn btn--primary" onClick={novaAula}>+ Aula</button>
          {visao === 'grade' && nav}
        </div>
      </div>
      {visao === 'grade' ? (
        <div className="row">
          <div className="sem-principal">{principal}</div>
          <div className="sem-lateral"><FormAula focoRef={focoRef} /></div>
        </div>
      ) : (
        <div className="row">
          <div className="sem-lateral">
            {formAberto && <FormAula focoRef={focoRef} onFechar={fecharForm} />}
            {periodo === 'semana' && (
              <MiniCalendario ano={mes.ano} mes0={mes.mes0} hoje={hj} onMover={(n) => setMes(moverMes(mes, n))} />
            )}
            <MateriasSemestre />
          </div>
          <div className="sem-coluna">{nav}{principal}</div>
        </div>
      )}
    </main>
  )
}
