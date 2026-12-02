import { useState, type ReactNode } from 'react'
import { entregasAtivas, textoPeso } from '@/domain/selectors'
import { useHoje } from '@/lib/useHoje'
import { materiasCursando, useStore } from '@/store/store'
import { Pill } from '@/ui/Pill'
import { alternarEntregue } from './actions'
import {
  agrupar, estaAtrasada, filtrar, pendentes, sigla, textoData, textoPendentes, textoRelativo, TIPOS, tom, type FiltroTipo,
} from './domain'
import { NovaEntrega } from './NovaEntrega'

const FILTROS: FiltroTipo[] = ['Todos', ...TIPOS]

/** Visão A: grupos Atrasadas / Esta semana / Próximas / Entregues + filtros + formulário (RF-E1…E6). */
export function VisaoLista({ seg }: { seg: ReactNode }) {
  const { state, update } = useStore()
  const [tipo, setTipo] = useState<FiltroTipo>('Todos')
  const [materiaId, setMateriaId] = useState('')
  const ref = useHoje()
  const ativas = entregasAtivas(state)
  const grupos = agrupar(filtrar(ativas, tipo, materiaId), ref).filter((g) => g.itens.length > 0)

  return (
    <>
      <div className="page-head">
        <h1>Entregas e provas <span className="ent-h1-sub">{textoPendentes(pendentes(ativas))}</span></h1>
        {seg}
      </div>
      <div className="ent-filtros">
        <div role="group" aria-label="Filtrar por tipo" className="ent-chips">
          {FILTROS.map((t) => (
            <button key={t} type="button" className="ent-filtro" aria-pressed={t === tipo} onClick={() => setTipo(t)}>
              {t === 'Todos' ? t : `${t}s`}
            </button>
          ))}
        </div>
        <label className="ent-materia">Matéria
          <select aria-label="Filtrar por matéria" value={materiaId} onChange={(e) => setMateriaId(e.target.value)}>
            <option value="">Todas</option>
            {materiasCursando(state).map((m) => <option key={m} value={m}>{sigla(m)}</option>)}
          </select>
        </label>
      </div>
      <div className="ent-corpo">
        <div className="ent-grupos">
          {grupos.map((g) => (
            <section key={g.id} className="ent-grupo" aria-label={g.rotulo}>
              <h2>{g.rotulo} <span>· {g.itens.length}</span></h2>
              <ul className="ent-itens">
                {g.itens.map((e) => (
                  <li key={e.id}>
                    <label className={e.entregue ? 'ent-item ent-item--feito' : 'ent-item'}>
                      <input type="checkbox" checked={e.entregue} onChange={() => update(alternarEntregue(e.id))} />
                      <span className="ent-titulo">{e.titulo} <span>· {sigla(e.materiaId)}</span></span>
                      <Pill tom={tom(e.tipo)}>{e.tipo}</Pill>
                      <span className="ent-data">{textoData(e)}</span>
                      <span className={estaAtrasada(e, ref) ? 'ent-rel ent-rel--atrasada' : 'ent-rel'}>{textoRelativo(e, ref)}</span>
                      <span className="ent-peso">{textoPeso(e, state.notas)}</span>
                      {e.observacao && <span className="ent-obs">{e.observacao}</span>}
                    </label>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {grupos.length === 0 && (
            <p className="card ent-vazio">
              {ativas.length ? 'Nenhuma entrega com esses filtros.' : 'Nenhuma entrega ainda. Cadastre a primeira em "Nova entrega".'}
            </p>
          )}
        </div>
        <NovaEntrega />
      </div>
    </>
  )
}
