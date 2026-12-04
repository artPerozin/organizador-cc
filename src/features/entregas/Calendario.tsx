import type { Entrega } from '@/domain/types'
import { porPrazo, siglaMateria, textoPeso } from '@/domain/selectors'
import { diaCurto, gradeDoMes, nomeMes } from '@/lib/datas'
import { useHoje } from '@/lib/useHoje'
import { useStore } from '@/store/store'
import { cx } from '@/ui/cx'
import { corDaMateria, MateriaDot } from '@/ui/MateriaDot'
import { atrasadas, dataCompleta, estadoDe, proximos7Dias, textoRelativo } from './domain'
import { GlifoEstado } from './GlifoEstado'
import { BotaoConcluir } from './Quadro'

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

/** Chip do dia: ponto da matéria + título; na 2ª linha o estado em texto (atrasada / aguardando nota) ou a hora, e a sigla. */
function Chip({ e, onAbrir }: { e: Entrega; onAbrir: (id: string) => void }) {
  const { state } = useStore()
  const ref = useHoje()
  const est = estadoDe(e, ref)
  // célula estreita: estado de alerta sozinho (não pode ser cortado); senão hora · sigla
  const alerta = est === 'atrasada' || est === 'aguardando'
  const sigla = siglaMateria(state, e.materiaId)
  const detalhe = alerta ? textoRelativo(e, ref).replace(/ há .*/, '') : `${e.entregue ? 'entregue' : e.hora || 'fim do dia'} · ${sigla}`
  const nome = [`${e.titulo} · ${sigla}`, e.tipo, est !== 'pendente' && textoRelativo(e, ref), dataCompleta(e, ref)].filter(Boolean).join(', ')
  return (
    <button type="button" className={`ent-chip ent-chip--${est}`} aria-label={nome} onClick={() => onAbrir(e.id)}>
      <span className="ent-chip-l1"><MateriaDot cor={corDaMateria(state, e.materiaId)} />{e.titulo}</span>
      <span className="ent-chip-l2"><GlifoEstado estado={est} />{detalhe}</span>
    </button>
  )
}

/** Linha do painel lateral: concluir + abrir. */
function Linha({ e, onAbrir }: { e: Entrega; onAbrir: (id: string) => void }) {
  const { state } = useStore()
  const ref = useHoje()
  const est = estadoDe(e, ref)
  const peso = textoPeso(e, state.notas)
  return (
    <li className="ent-lp">
      <BotaoConcluir e={e} />
      <button type="button" className="ent-lp-corpo" onClick={() => onAbrir(e.id)}
        aria-label={[`${e.titulo} · ${siglaMateria(state, e.materiaId)}`, textoRelativo(e, ref), e.tipo, dataCompleta(e, ref), peso].filter(Boolean).join(', ')}>
        <span className={`ent-prazo ent-prazo--${est}`}><GlifoEstado estado={est} />{textoRelativo(e, ref)}</span>
        <span className="ent-lp-titulo"><MateriaDot cor={corDaMateria(state, e.materiaId)} />{e.titulo} · {siglaMateria(state, e.materiaId)}</span>
        <span className="ent-lp-sub">{e.tipo} · {dataCompleta(e, ref)}{peso && ` · ${peso}`}</span>
      </button>
    </li>
  )
}

/** Visão Calendário: mês com chips (mesmos filtros do quadro), atrasadas e "Próximos 7 dias" ao lado; dia vazio cria entrega. */
export function Calendario({ entregas, mes, onAbrir, onNova }:
  { entregas: Entrega[]; mes: { ano: number; mes0: number }; onAbrir: (id: string) => void; onNova: (data: string) => void }) {
  const ref = useHoje()
  const celulas = gradeDoMes(mes.ano, mes.mes0)
  const semanas = Array.from({ length: celulas.length / 7 }, (_, i) => celulas.slice(i * 7, i * 7 + 7))
  const doDia = (d: string) => entregas.filter((e) => e.data === d).sort(porPrazo)
  const atras = atrasadas(entregas, ref)
  const prox = proximos7Dias(entregas, ref)

  return (
    <div className="ent-corpo">
      <section className="ent-cal" aria-label={`Calendário de ${nomeMes(mes.ano, mes.mes0).toLowerCase()}`}>
        <table>
          <thead><tr>{DIAS.map((d) => <th key={d} scope="col">{d}</th>)}</tr></thead>
          <tbody>
            {semanas.map((sem) => (
              <tr key={sem[0].data}>
                {sem.map((c) => {
                  const es = doDia(c.data)
                  const ehHoje = c.data === ref
                  // dia vazio: clicar cria uma entrega com essa data (atalho de mouse/toque; no teclado, "+ Nova entrega")
                  const criar = es.length ? undefined : () => onNova(c.data)
                  return (
                    <td key={c.data} className={cx(!c.doMes && 'ent-fora', criar && 'ent-livre')} aria-current={ehHoje ? 'date' : undefined}
                      onClick={criar} title={criar && `Nova entrega em ${diaCurto(c.data)}`}>
                      <span className={cx('ent-dia', ehHoje && 'ent-dia--hoje')}>
                        {Number(c.data.slice(8))}{ehHoje && <span className="sr-only">, hoje</span>}
                      </span>
                      {es.length > 0 && <ul>{es.map((e) => <li key={e.id}><Chip e={e} onAbrir={onAbrir} /></li>)}</ul>}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <aside className="ent-lado" aria-label="Atrasadas e próximos 7 dias">
        {atras.length > 0 && (
          <section className="ent-lado-sec">
            <h2 className="ent-lado-h ent-lado-h--atr">Atrasadas <span className="ent-conta">{atras.length}</span></h2>
            <ul className="ent-lp-lista">{atras.map((e) => <Linha key={e.id} e={e} onAbrir={onAbrir} />)}</ul>
          </section>
        )}
        <section className="ent-lado-sec">
          <h2 className="ent-lado-h">Próximos 7 dias <span className="ent-conta">{prox.length}</span></h2>
          {prox.length > 0
            ? <ul className="ent-lp-lista">{prox.map((e) => <Linha key={e.id} e={e} onAbrir={onAbrir} />)}</ul>
            : <p className="ent-lado-vazio">Nada vence nos próximos 7 dias.</p>}
        </section>
      </aside>
    </div>
  )
}
