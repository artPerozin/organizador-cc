import { Fragment, useState } from 'react'
import { infoDisciplina } from '@/domain/selectors'
import { addDias, diaMes, diaSemanaLongo, nomeMes, toISO } from '@/lib/datas'
import { useStore } from '@/store/store'
import { Button } from '@/ui/Button'
import { cx } from '@/ui/cx'
import { corDaMateria, MateriaDot } from '@/ui/MateriaDot'
import { GlifoEstado } from '@/features/entregas/GlifoEstado'
import { agendaDoDia, diasDaSemana, gradeDoMesSeg, hhmm, indiceAgora, marcaDoDia, materiasDoSemestre, type ItemAgenda } from './domain'

/** Id da seção de hoje (o mobile abre rolado até ela). */
export const ID_HOJE = 'sem-ag-hoje'

function Item({ i, onAula, onEntrega }: { i: ItemAgenda; onAula: (id: string) => void; onEntrega: (id: string) => void }) {
  const { state } = useStore()
  const materiaId = (i.aula ?? i.entrega)?.materiaId ?? ''
  const alerta = i.estado === 'atrasada' || i.estado === 'aguardando'
  const tipo = i.entrega?.tipo ?? 'Aula'
  return (
    <li>
      <button type="button" className={cx('sem-ag-item', i.estado === 'encerrada' && 'sem-ag-item--passada', i.estado === 'entregue' && 'sem-ag-item--feita')}
        aria-label={[i.titulo, i.hora, i.aux || (i.estado === 'encerrada' && 'encerrada'), tipo].filter(Boolean).join(', ')}
        onClick={() => (i.aula ? onAula(i.aula.id) : onEntrega(i.chave))}>
        <span className="sem-ag-hora">{i.hora}</span>
        <span className="sem-ag-corpo">
          <span className="sem-ag-titulo"><MateriaDot cor={corDaMateria(state, materiaId)} />{i.titulo}</span>
          {i.aux && (
            <span className={cx('sem-ag-aux', alerta && `sem-ag-aux--${i.estado}`)}>
              {i.entrega && <GlifoEstado estado={i.estado === 'encerrada' || !i.estado ? 'pendente' : i.estado} />}{i.aux}
            </span>
          )}
        </span>
        <span className="tag">{tipo}</span>
      </button>
    </li>
  )
}

/** Visão agenda: dia a dia (dias com item, e hoje), aulas e entregas por hora; hoje em destaque com a linha "agora". */
export function Agenda({ semana, agora, onAula, onEntrega }:
  { semana: string; agora: Date; onAula: (id: string, data: string) => void; onEntrega: (id: string) => void }) {
  const { state } = useStore()
  const hoje = toISO(agora)
  const dias = diasDaSemana(semana, state).map((d) => ({ d, itens: agendaDoDia(state, d, agora) })).filter((x) => x.itens.length || x.d === hoje)
  return (
    <div className="sem-ag">
      {dias.map(({ d, itens }) => {
        const ehHoje = d === hoje
        const iAgora = ehHoje ? indiceAgora(itens, agora) : -1
        return (
          <section key={d} id={ehHoje ? ID_HOJE : undefined} className={cx('sem-ag-dia', ehHoje && 'sem-ag-dia--hoje')} aria-labelledby={`sem-ag-${d}`}>
            <h2 id={`sem-ag-${d}`} className="sem-ag-cab">
              <span className="t-eyebrow">{diaSemanaLongo(d)} · {diaMes(d)}</span>{ehHoje && <span className="sem-hoje">hoje</span>}
            </h2>
            {itens.length === 0 ? <p className="sem-ag-vazio">Nada marcado para hoje.</p> : (
              <ul className="sem-ag-lista">
                {itens.map((i, k) => (
                  <Fragment key={i.chave}>
                    {k === iAgora && <li className="sem-ag-agora"><span role="img" aria-label={`Agora, ${hhmm(agora)}`} /></li>}
                    <Item i={i} onAula={(id) => onAula(id, d)} onEntrega={onEntrega} />
                  </Fragment>
                ))}
                {iAgora === itens.length && <li className="sem-ag-agora"><span role="img" aria-label={`Agora, ${hhmm(agora)}`} /></li>}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}

const INICIAIS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']
const mesDe = (iso: string) => ({ ano: Number(iso.slice(0, 4)), mes0: Number(iso.slice(5, 7)) - 1 })

/** Mini calendário Seg–Dom: cada linha é uma semana clicável (leva a ela); acompanha a semana navegada (remonte com key).
 *  Ponto neutro = entrega pendente; vermelho = atrasada. */
export function MiniCalendario({ semana, hoje, onIr }: { semana: string; hoje: string; onIr: (seg: string) => void }) {
  const { state } = useStore()
  const [mes, setMes] = useState(() => mesDe(addDias(semana, 3)))
  const celulas = gradeDoMesSeg(mes.ano, mes.mes0)
  const semanas = Array.from({ length: celulas.length / 7 }, (_, i) => celulas.slice(i * 7, i * 7 + 7))
  const mover = (n: number) => setMes(({ ano, mes0 }) => mesDe(toISO(new Date(ano, mes0 + n, 1))))
  return (
    <section className="sem-mini" aria-labelledby="sem-mini-t">
      <div className="sem-mini-cab">
        <Button variante="ghost" icone="seta-esq" aria-label="Mês anterior" onClick={() => mover(-1)} />
        <h2 id="sem-mini-t" className="sem-mini-titulo">{nomeMes(mes.ano, mes.mes0)}</h2>
        <Button variante="ghost" icone="seta-dir" aria-label="Próximo mês" onClick={() => mover(1)} />
      </div>
      <div className="sem-mini-sem" aria-hidden="true">{INICIAIS.map((l, i) => <span key={i}>{l}</span>)}</div>
      <ul className="sem-mini-grade">
        {semanas.map((sem) => {
          const seg = sem[0].data
          const marcas = sem.map((c) => marcaDoDia(state, c.data, hoje))
          const n = marcas.filter(Boolean).length
          return (
            <li key={seg}>
              <button type="button" className="sem-mini-linha" aria-current={seg === semana ? 'true' : undefined} onClick={() => onIr(seg)}
                aria-label={`Semana de ${diaMes(seg)} a ${diaMes(sem[6].data)}${n ? `, ${n} ${n === 1 ? 'dia' : 'dias'} com entrega` : ''}`}>
                {sem.map((c, i) => (
                  <span key={c.data} className={cx('sem-mini-dia', !c.doMes && 'sem-mini-dia--fora', c.data === hoje && 'sem-mini-dia--hoje')}>
                    {Number(c.data.slice(8))}
                    {marcas[i] && <span className={`sem-mini-ponto sem-mini-ponto--${marcas[i]}`} />}
                  </span>
                ))}
              </button>
            </li>
          )
        })}
      </ul>
      <p className="sem-mini-legenda"><span className="sem-mini-ponto sem-mini-ponto--pendente" />entrega <span className="sem-mini-ponto sem-mini-ponto--atrasada" />atrasada</p>
    </section>
  )
}

/** RF-S5: "Matérias em 2026/2" com dias, horários e sala; cada uma leva à ficha da disciplina. */
export function MateriasSemestre() {
  const { state } = useStore()
  return (
    <section className="sem-materias" aria-labelledby="sem-mat-t">
      <h2 id="sem-mat-t" className="sem-materias-titulo">Matérias em {state.semestre.rotulo}</h2>
      <ul>
        {materiasDoSemestre(state).map((m) => {
          const { sala, professor } = infoDisciplina(state, m.id)
          return (
            <li key={m.id}>
              <a className="sem-mat-link" href={`#/disciplinas/${encodeURIComponent(m.id)}`}>
                <MateriaDot cor={corDaMateria(state, m.id)} /><span className="sem-mat-sigla">{m.sigla}</span>{' '}
                <span className="sem-mat-nome">{m.nome}</span>
              </a>
              <p className="sem-mat-info">{(m.horarios.length ? m.horarios : ['Sem aulas cadastradas']).join(' · ')}</p>
              {(sala || professor) && <p className="sem-mat-info">{[sala, professor].filter(Boolean).join(' · ')}</p>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
