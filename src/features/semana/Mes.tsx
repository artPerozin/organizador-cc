import { useStore } from '@/store/store'
import { entregasDoDia } from '@/domain/selectors'
import { gradeDoMes, nomeMes, toISO } from '@/lib/datas'
import { aulasDoDia, siglaNome } from './domain'
import { ChipEntrega } from './Chip'

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

/** Visão mês (ADR 0004): grade Dom–Sáb com aulas do dia (sigla) e chips de entregas. */
export function Mes({ ano, mes0, agora }: { ano: number; mes0: number; agora: Date }) {
  const { state } = useStore()
  const hoje = toISO(agora)
  const celulas = gradeDoMes(ano, mes0)
  const semanas = Array.from({ length: celulas.length / 7 }, (_, i) => celulas.slice(i * 7, i * 7 + 7))
  return (
    <section aria-label="Grade do mês" className="sem-mes-box">
      <table className="sem-mes">
        <caption className="sr-only">{nomeMes(ano, mes0)}</caption>
        <thead><tr>{DIAS.map((d) => <th key={d} scope="col">{d}</th>)}</tr></thead>
        <tbody>
          {semanas.map((sem) => (
            <tr key={sem[0].data}>
              {sem.map((c) => (
                <td key={c.data} className={c.doMes ? undefined : 'sem-mes-fora'} aria-current={c.data === hoje ? 'date' : undefined}>
                  <span className="sem-mes-num">{Number(c.data.slice(8))}</span>
                  {c.doMes && (
                    <ul className="sem-mes-itens">
                      {aulasDoDia(state, c.data).map((a) => <li key={a.id} className="sem-mes-aula">{a.inicio} {siglaNome(a.materiaId).sigla}</li>)}
                      {entregasDoDia(state, c.data).map((e) => <li key={e.id}><ChipEntrega e={e} hoje={hoje} /></li>)}
                    </ul>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
