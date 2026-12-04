import type { CSSProperties } from 'react'
import { entregasDoDia, nomeMateria, siglaMateria } from '@/domain/selectors'
import { diaMes, diaSemanaCurto, diaSemanaLongo, toISO } from '@/lib/datas'
import { useStore } from '@/store/store'
import { cx } from '@/ui/cx'
import { corDaMateria } from '@/ui/MateriaDot'
import { ChipEntrega } from './Chip'
import { aulasDoDia, diasDaSemana, emColunas, encerrada, faixaHoras, hhmm, horasDaFaixa, posicaoAgora, posicaoBloco, salaDaAula } from './domain'

const vars = (v: Record<string, number | string>) => v as CSSProperties

/** Visão grade: Seg–Sáb (e Dom com item) × horas recortadas às aulas; chips de entrega no topo do dia; linha "agora". */
export function Grade({ semana, agora, onAula, onEntrega }:
  { semana: string; agora: Date; onAula: (id: string, data: string) => void; onEntrega: (id: string) => void }) {
  const { state } = useStore()
  const hoje = toISO(agora)
  const dias = diasDaSemana(semana, state).map((d) => ({ d, aulas: aulasDoDia(state, d), entregas: entregasDoDia(state, d) }))
  const faixa = faixaHoras(dias.flatMap((x) => x.aulas))
  const horas = horasDaFaixa(faixa)
  const agoraMin = posicaoAgora(agora, faixa)

  return (
    <section aria-label="Grade semanal" className="sem-grade-box">
      <div className="sem-grade" style={vars({ '--sem-dias': dias.length, '--sem-horas': horas.length })}>
        <div className="sem-canto" aria-hidden="true" />
        {dias.map(({ d, entregas }) => (
          <div key={d} className={cx('sem-dia', d === hoje && 'sem-dia--hoje')}>
            <p className="sem-dia-nome">
              <span className="t-eyebrow">{diaSemanaCurto(d)}</span> <span className="sem-dia-num">{diaMes(d)}</span>
              {d === hoje && <span className="sem-hoje">hoje</span>}
            </p>
            {entregas.length > 0 && (
              <ul className="sem-chips" aria-label={`Entregas de ${diaSemanaLongo(d)}`}>
                {entregas.map((e) => <li key={e.id}><ChipEntrega e={e} hoje={hoje} onAbrir={onEntrega} /></li>)}
              </ul>
            )}
          </div>
        ))}
        <div className="sem-horas" aria-hidden="true">{horas.map((h) => <div key={h} className="sem-hora">{h}</div>)}</div>
        {dias.map(({ d, aulas }) => (
          <div key={d} className={cx('sem-col', d === hoje && 'sem-col--hoje')}>
            <ul className="sem-col-lista" aria-label={`Aulas de ${diaSemanaLongo(d)}, ${diaMes(d)}`}>
              {emColunas(aulas).map(({ aula: a, col, cols }) => {
                const p = posicaoBloco(a.inicio, a.fim, faixa)
                if (!p) return null
                const sala = salaDaAula(state, a)
                const sigla = siglaMateria(state, a.materiaId)
                const passada = encerrada(a, d, agora)
                // nome explícito: os spans em linha virariam "MFO08:00–10:00" no leitor de tela
                const nome = [`${sigla} ${a.inicio}–${a.fim}`, sala, nomeMateria(state, a.materiaId), diaSemanaLongo(d), passada && 'encerrada']
                  .filter(Boolean).join(', ')
                return (
                  <li key={a.id} className="sem-bloco-li"
                    style={vars({ '--ini': p.ini, '--dur': p.dur, '--col': col, '--cols': cols, '--cor': corDaMateria(state, a.materiaId) })}>
                    <button type="button" className={cx('sem-bloco', passada && 'sem-bloco--passada')} aria-label={nome} onClick={() => onAula(a.id, d)}>
                      <span className="sem-bloco-sigla">{sigla}</span>
                      <span className="sem-bloco-hora">{a.inicio}–{a.fim}</span>
                      {sala && <span className="sem-bloco-sala">{sala}</span>}
                    </button>
                  </li>
                )
              })}
            </ul>
            {d === hoje && agoraMin !== null && (
              <div className="sem-agora" role="img" aria-label={`Agora, ${hhmm(agora)}`} style={vars({ '--ini': agoraMin })} />
            )}
          </div>
        ))}
      </div>
    </section>
  )
}
