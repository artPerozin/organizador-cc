import { confirmarExclusao } from '@/ui/feedback'
import { useState, type CSSProperties } from 'react'
import type { Aula } from '@/domain/types'
import { useStore } from '@/store/store'
import { entregasDoDia } from '@/domain/selectors'
import { diaCurto, diaMes, diaSemanaLongo, toISO } from '@/lib/datas'
import { removerAula } from './actions'
import { Icon } from '@/ui/Icon'
import { corDaMateria } from '@/ui/MateriaDot'
import { aulasDoDia, diasDaSemana, HORAS, hhmm, NOMES_DIA, posicaoAgora, posicaoBloco, siglaNome } from './domain'
import { ChipEntrega } from './Chip'
import { EditarAula } from './FormAula'

const pos = (vars: Record<string, number | string>) => vars as CSSProperties

/** Visão grade (Semana·A): Seg–Sáb × 07:00–21:00, chips de entrega no topo do dia, linha "agora". */
export function Grade({ semana, agora }: { semana: string; agora: Date }) {
  const { state, update } = useStore()
  const [editando, setEditando] = useState<Aula | null>(null)
  const hoje = toISO(agora)
  const dias = diasDaSemana(semana, state)
  const agoraMin = posicaoAgora(agora)
  const fora = dias.reduce((n, d) => n + aulasDoDia(state, d).filter((a) => !posicaoBloco(a.inicio, a.fim)).length, 0)

  return (
    <section aria-label="Grade semanal" className="sem-grade-box">
      <div className="sem-grade" style={pos({ '--sem-dias': dias.length })}>
        <div aria-hidden="true" />
        {dias.map((d) => (
          <div key={d} className={d === hoje ? 'sem-dia sem-dia--hoje' : 'sem-dia'}>
            <div className="sem-dia-nome">{diaCurto(d)}{d === hoje && ' · hoje'}</div>
            {entregasDoDia(state, d).length > 0 && (
              <div className="sem-chips">{entregasDoDia(state, d).map((e) => <ChipEntrega key={e.id} e={e} hoje={hoje} />)}</div>
            )}
          </div>
        ))}
        <div className="sem-horas" aria-hidden="true">{HORAS.map((h) => <div key={h} className="sem-hora">{h}</div>)}</div>
        {dias.map((d) => (
          <div key={d} className="sem-col">
            <ul className="sem-col-lista" aria-label={`Aulas de ${diaSemanaLongo(d)}, ${diaMes(d)}`}>
              {aulasDoDia(state, d).map((a) => {
                const p = posicaoBloco(a.inicio, a.fim)
                if (!p) return null
                const { sigla, nome } = siglaNome(a.materiaId)
                const remover = async () => {
                  if (await confirmarExclusao(`Remover a aula de ${sigla}?`, `${NOMES_DIA[a.dia]}, ${a.inicio}–${a.fim}. Ela some de todas as semanas.`)) update(removerAula(a.id))
                }
                return (
                  <li key={a.id} className="sem-bloco" style={pos({ '--ini': p.ini, '--dur': p.dur, '--cor': corDaMateria(state, a.materiaId) })}>
                    <div className="sem-bloco-sigla">{sigla}</div>
                    <div className="sem-bloco-nome">{nome}</div>
                    <div className="sem-bloco-info">{a.inicio}–{a.fim}{a.sala && ` · ${a.sala}`}</div>
                    {a.professor && <div className="sem-bloco-info">{a.professor}</div>}
                    <button type="button" className="sem-bloco-x sem-bloco-e" onClick={() => setEditando(a)}
                      aria-label={`Editar aula de ${sigla}, ${NOMES_DIA[a.dia]} ${a.inicio}–${a.fim}`} title="Editar aula">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></svg>
                    </button>
                    <button type="button" className="sem-bloco-x" onClick={remover}
                      aria-label={`Remover aula de ${sigla}, ${NOMES_DIA[a.dia]} ${a.inicio}–${a.fim}`} title="Remover aula"><Icon nome="fechar" tamanho={14} /></button>
                  </li>
                )
              })}
            </ul>
            {d === hoje && agoraMin !== null && (
              <div className="sem-agora" role="img" aria-label={`Agora, ${hhmm(agora)}`} style={pos({ '--ini': agoraMin })} />
            )}
          </div>
        ))}
      </div>
      {editando && <EditarAula aula={editando} onFechar={() => setEditando(null)} />}
      {fora > 0 && <p className="sem-aviso" role="note">{fora} aula(s) fora do horário 07:00–22:00 não aparece(m) na grade; veja na Agenda.</p>}
    </section>
  )
}
