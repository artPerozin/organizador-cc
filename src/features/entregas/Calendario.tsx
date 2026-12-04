import { useRef, useState, type ReactNode } from 'react'
import type { Entrega } from '@/domain/types'
import { Icon } from '@/ui/Icon'
import { Modal } from '@/ui/Modal'
import { PageHeader } from '@/ui/Page'
import { entregasAtivas, entregasDoDia } from '@/domain/selectors'
import { diaCurto, gradeDoMes, nomeMes, parseISO } from '@/lib/datas'
import { useHoje } from '@/lib/useHoje'
import { useStore } from '@/store/store'
import { Pill } from '@/ui/Pill'
import { atrasadas, estaAtrasada, proximos7Dias, rotulo, rotuloCurto, subPainel, textoAtrasadas, tom } from './domain'
import { NovaEntrega } from './NovaEntrega'

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

/** Visão B: mês navegável com chips por tipo, legenda, "Próximos 7 dias" e banner de atrasadas (RF-E7). */
export function VisaoCalendario({ seg }: { seg: ReactNode }) {
  const { state } = useStore()
  const ref = useHoje()
  const [mes, setMes] = useState(() => { const d = parseISO(ref); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const [formAberto, setFormAberto] = useState(false)
  const [editando, setEditando] = useState<Entrega | null>(null)
  const botaoNovo = useRef<HTMLButtonElement>(null)
  const ano = mes.getFullYear()
  const mes0 = mes.getMonth()
  const celulas = gradeDoMes(ano, mes0)
  const semanas = Array.from({ length: celulas.length / 7 }, (_, i) => celulas.slice(i * 7, i * 7 + 7))
  const atras = atrasadas(entregasAtivas(state), ref)
  const banner = textoAtrasadas(atras)
  const prox = proximos7Dias(entregasAtivas(state), ref)
  const fecharForm = () => { setFormAberto(false); botaoNovo.current?.focus() }

  return (
    <>
      <PageHeader olho={`${state.semestre.rotulo} · calendário`} titulo="Entregas e provas" visoes={seg}
        acao={<button ref={botaoNovo} type="button" className="btn btn--primary ent-novo" aria-expanded={formAberto}
          onClick={() => setFormAberto((v) => !v)}>+ Nova entrega</button>}
        barra={<>
          <div className="ent-acoes">
            <button type="button" className="btn btn--icon" aria-label="Mês anterior" title="Mês anterior" onClick={() => setMes(new Date(ano, mes0 - 1, 1))}><Icon nome="seta-esq" /></button>
            <strong className="ent-mes" aria-live="polite">{nomeMes(ano, mes0)}</strong>
            <button type="button" className="btn btn--icon" aria-label="Próximo mês" title="Próximo mês" onClick={() => setMes(new Date(ano, mes0 + 1, 1))}><Icon nome="seta-dir" /></button>
          </div>
          <ul className="ent-legenda" aria-label="Legenda">
            {(['Prova', 'Trabalho', 'Lista'] as const).map((t) => <li key={t}><span className={`pill pill--${tom(t)} ent-chip`}>{t}</span></li>)}
            <li><span className="ent-amostra" aria-hidden="true" />atrasada</li>
          </ul>
        </>} />
      <div className="ent-corpo anim-visao">
        <section className="ent-cal" aria-label="Calendário do mês">
          <table>
            <caption className="sr-only">{nomeMes(ano, mes0)}</caption>
            <thead><tr>{DIAS.map((d) => <th key={d} scope="col">{d}</th>)}</tr></thead>
            <tbody>
              {semanas.map((sem) => (
                <tr key={sem[0].data}>
                  {sem.map((c) => {
                    const es = entregasDoDia(state, c.data)
                    const ehHoje = c.data === ref
                    return (
                      <td key={c.data} className={c.doMes ? undefined : 'ent-fora'}>
                        <span className={ehHoje ? 'ent-dia ent-dia--hoje' : 'ent-dia'} aria-current={ehHoje ? 'date' : undefined}>
                          {Number(c.data.slice(8))}
                        </span>
                        {es.length > 0 && (
                          <ul>
                            {es.map((e) => {
                              const atrasada = estaAtrasada(e, ref)
                              return (
                                <li key={e.id} title={rotulo(e)} className={`pill pill--${tom(e.tipo)} ent-chip${atrasada ? ' ent-chip--atrasada' : ''}${e.entregue ? ' ent-chip--feita' : ''}`}>
                                  <button type="button" className="ent-chip-btn" onClick={() => setEditando(e)} aria-label={`Editar ${rotulo(e)}`}>
                                    <span className="sr-only">{e.tipo}: </span>{rotuloCurto(e)}
                                    {atrasada && <span className="sr-only"> (atrasada)</span>}
                                    {e.entregue && <span className="sr-only"> (entregue)</span>}
                                  </button>
                                </li>
                              )
                            })}
                          </ul>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <div className="ent-lado">
          {formAberto && <NovaEntrega onSalvo={fecharForm} onCancelar={fecharForm} />}
          <aside className="card ent-prox" aria-label="Próximos 7 dias">
            <h2>Próximos 7 dias</h2>
            {prox.length > 0 ? (
              <ul>
                {prox.map((e) => (
                  <li key={e.id}>
                    <div className="ent-prox-topo"><Pill tom={tom(e.tipo)}>{e.tipo}</Pill><span>{diaCurto(e.data)}</span></div>
                    <div className="ent-prox-titulo">{rotulo(e)}</div>
                    <div className="ent-prox-sub">{subPainel(e, state.notas, ref)}</div>
                  </li>
                ))}
              </ul>
            ) : <p className="ent-prox-vazio">Nada para os próximos 7 dias.</p>}
            {atras.length > 0 && <div className="ent-banner"><strong>{banner.titulo}</strong> {banner.lista}</div>}
          </aside>
        </div>
      </div>
      {editando && (
        <Modal titulo="Editar entrega" onFechar={() => setEditando(null)}>
          <NovaEntrega entrega={editando} onSalvo={() => setEditando(null)} onCancelar={() => setEditando(null)} />
        </Modal>
      )}
    </>
  )
}
