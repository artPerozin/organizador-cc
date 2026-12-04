import { useState } from 'react'
import type { Aula } from '@/domain/types'
import { useStore } from '@/store/store'
import { EditarAula } from './FormAula'
import { Pill } from '@/ui/Pill'
import { diaMes, diaSemanaLongo, gradeDoMes, nomeMes, toISO } from '@/lib/datas'
import { agendaDoDia, diasComEntregaPendente, diasDaSemana, materiasDoSemestre } from './domain'
import { TOM } from './Chip'

/** Visão agenda (Semana·B): dia a dia, aulas e entregas por hora. Dias sem nada ficam de fora (como o Sábado no wireframe). */
export function Agenda({ semana, agora }: { semana: string; agora: Date }) {
  const { state } = useStore()
  const [editando, setEditando] = useState<Aula | null>(null)
  const hoje = toISO(agora)
  const dias = diasDaSemana(semana, state).map((d) => ({ d, itens: agendaDoDia(state, d, agora) })).filter((x) => x.itens.length)
  if (!dias.length) return <p className="card sem-vazio">Nenhuma aula ou entrega nesta semana.</p>
  return (
    <>
      {dias.map(({ d, itens }) => (
        <section key={d} className={d === hoje ? 'sem-ag-dia sem-ag-dia--hoje' : 'sem-ag-dia'} aria-labelledby={`sem-ag-${d}`}>
          <h2 id={`sem-ag-${d}`}>{diaSemanaLongo(d)}, {diaMes(d)}{d === hoje && ' · hoje'}</h2>
          <ul className="sem-ag-lista">
            {itens.map((i) => (
              <li key={i.chave} className="sem-ag-item">
                <span className="sem-ag-hora">{i.hora}</span>
                <Pill tom={TOM[i.tipo]}>{i.tipo}</Pill>
                <span className="sem-ag-titulo">{i.titulo}</span>
                {i.aux && <span className={i.alerta ? 'sem-ag-aux sem-ag-aux--alerta' : 'sem-ag-aux'}>{i.aux}</span>}
                {i.tipo === 'Aula' && (
                  <button type="button" className="btn btn--ghost btn--icon" aria-label={`Editar aula ${i.titulo}, ${i.hora}`} title="Editar aula"
                    onClick={() => setEditando(state.aulas.find((a) => a.id === i.chave) ?? null)}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></svg>
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {editando && <EditarAula aula={editando} onFechar={() => setEditando(null)} />}
    </>
  )
}

const INICIAIS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

/** RF-S4: mini calendário Dom–Sáb; ponto vermelho = dia do mês exibido com entrega/prova pendente. */
export function MiniCalendario({ ano, mes0, hoje, onMover }: { ano: number; mes0: number; hoje: string; onMover: (n: number) => void }) {
  const { state } = useStore()
  const marcados = diasComEntregaPendente(state, ano, mes0)
  return (
    <section aria-label={`Calendário de ${nomeMes(ano, mes0).toLowerCase()}`} className="card sem-mini">
      <div className="sem-mini-head">
        <button type="button" className="sem-mini-nav" aria-label="Mês anterior" onClick={() => onMover(-1)}>‹</button>
        <strong>{nomeMes(ano, mes0)}</strong>
        <button type="button" className="sem-mini-nav" aria-label="Próximo mês" onClick={() => onMover(1)}>›</button>
      </div>
      <div className="sem-mini-grade">
        {INICIAIS.map((l, i) => <div key={i} className="sem-mini-sem" aria-hidden="true">{l}</div>)}
        {gradeDoMes(ano, mes0).map((c) => {
          const marcado = marcados.has(c.data)
          const cls = ['sem-mini-dia', !c.doMes && 'sem-mini-dia--fora', marcado && 'sem-mini-dia--entrega'].filter(Boolean).join(' ')
          return (
            <div key={c.data} className={cls} aria-current={c.data === hoje ? 'date' : undefined}>
              {Number(c.data.slice(8))}
              {marcado && <><span className="sem-mini-ponto" aria-hidden="true" /><span className="sr-only">, com entrega ou prova</span></>}
            </div>
          )
        })}
      </div>
      <div className="sem-legenda">dia com entrega ou prova</div>
    </section>
  )
}

/** RF-S5: "Matérias em 2026/2" com dias e horários agrupados. */
export function MateriasSemestre() {
  const { state } = useStore()
  const lista = materiasDoSemestre(state)
  return (
    <section aria-label="Matérias do semestre" className="card sem-materias">
      <h2>Matérias em {state.semestre.rotulo}</h2>
      {lista.length === 0 ? (
        <p className="sem-mat-hora">Nenhuma matéria marcada como cursando.</p>
      ) : (
        <ul>
          {lista.map((m) => (
            <li key={m.id}>
              <div className="sem-mat-nome">{m.sigla} <span>· {m.nome}</span></div>
              {(m.horarios.length ? m.horarios : ['Sem aulas cadastradas']).map((h) => <div key={h} className="sem-mat-hora">{h}</div>)}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
