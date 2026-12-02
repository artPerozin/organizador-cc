import { useRef, type ReactNode } from 'react'
import type { AppState, Materia, StatusMateria } from '@/domain/types'
import { materia } from '@/domain/selectors'
import { Pill } from '@/ui/Pill'
import { Segmented, type Opcao } from '@/ui/Segmented'
import { dependentes, ESTADOS, LOOK, type Calculo } from './domain'

/** Props comuns às duas visões; a seleção vive na página e é compartilhada. */
export interface VisaoProps {
  sel: Materia
  calc: Calculo
  status: AppState['status']
  onSelect: (id: string) => void
  onMarcar: (st: StatusMateria) => void
}

export function Creditos({ calc }: { calc: Calculo }) {
  return (
    <div className="mapa-cred">
      <div className="mapa-cred-txt"><span>Créditos cursados</span><strong>{calc.creditos} de {calc.total}</strong></div>
      <div className="mapa-barra" aria-hidden="true"><div style={{ width: `${Math.round((calc.creditos / calc.total) * 100)}%` }} /></div>
    </div>
  )
}

/** Legenda com contagem por estado; `children` = marcas específicas da visão, à direita. */
export function Legenda({ calc, children }: { calc: Calculo; children: ReactNode }) {
  return (
    <div className="mapa-legenda-linha">
      <div className="mapa-legenda" role="group" aria-label="Legenda">
        {ESTADOS.map((e) => (
          <span key={e}><span className={`mapa-sw mapa-st-${e}`} aria-hidden="true">{LOOK[e].glifo}</span>{`${LOOK[e].rotulo} · ${calc.contagem[e]}`}</span>
        ))}
      </div>
      {children}
    </div>
  )
}

const MARCAR: Opcao<StatusMateria>[] = [
  { valor: 'done', rotulo: 'Cursei' }, { valor: 'doing', rotulo: 'Cursando' }, { valor: 'none', rotulo: 'Não cursei' },
]

/** Estado compartilhado pelos dois painéis de detalhe. Navegar pela lista leva o foco ao título (não se perde no teclado). */
function useDetalhe({ sel, calc, status, onSelect, onMarcar }: VisaoProps) {
  const titulo = useRef<HTMLHeadingElement>(null)
  const e = calc.estado[sel.id]
  return {
    titulo, e,
    ir: (id: string) => { onSelect(id); titulo.current?.focus() },
    meta: `${sel.codigo} · ${sel.fase}ª fase · ${sel.creditos} créditos`,
    pill: <Pill tom={e}>{LOOK[e].rotulo}</Pill>,
    motivo: calc.motivo[sel.id],
    pre: sel.preReqs.map((p) => materia(p) as Materia),
    deps: dependentes(sel.id),
    marcar: <div className="mapa-marcar"><Segmented rotulo="Marcar como" valor={status[sel.id] ?? 'none'} opcoes={MARCAR} onChange={onMarcar} /></div>,
  }
}

/** Painel lateral da visão por fase (Mapa·A). */
export function DetalheLateral(props: VisaoProps) {
  const { titulo, meta, pill, motivo, pre, deps, marcar, ir } = useDetalhe(props)
  const item = (m: Materia) => {
    const e = props.calc.estado[m.id]
    return (
      <li key={m.id}>
        <button type="button" onClick={() => ir(m.id)}>
          <span aria-hidden="true" className="mapa-lista-g">{LOOK[e].glifo}</span><strong>{m.sigla}</strong>
          <span className="mapa-lista-n">{m.nome}</span><span className="mapa-lista-r">{LOOK[e].rotulo}</span>
        </button>
      </li>
    )
  }
  return (
    <aside aria-label="Detalhes da matéria" className="card mapa-det">
      <div>
        <div className="mapa-meta">{meta}</div>
        <h2 ref={titulo} tabIndex={-1}>{props.sel.nome}</h2>
        {pill}
        {motivo && <p className="mapa-motivo">{motivo}</p>}
      </div>
      <div>
        <h3>Pré-requisitos</h3>
        {pre.length ? <ul className="mapa-lista">{pre.map(item)}</ul> : <p className="mapa-vazio">Nenhum</p>}
      </div>
      <div>
        <h3>Libera</h3>
        {deps.length ? <ul className="mapa-lista">{deps.map(item)}</ul> : <p className="mapa-vazio">Não é pré-requisito de nenhuma</p>}
      </div>
      <div>
        <h3 className="mapa-det-marcar">Marcar como</h3>
        {marcar}
      </div>
    </aside>
  )
}

/** Faixa "Matéria selecionada" da visão por área (Mapa·B), com a frase da trilha. */
export function DetalheTopo({ trilha, ...props }: VisaoProps & { trilha: string }) {
  const { titulo, meta, pill, motivo, pre, deps, marcar, ir } = useDetalhe(props)
  const chip = (m: Materia) => {
    const e = props.calc.estado[m.id]
    return (
      <button key={m.id} type="button" className={`pill pill--${e} mapa-chip`} aria-label={`${m.sigla} — ${LOOK[e].rotulo}`} onClick={() => ir(m.id)}>
        <span aria-hidden="true">{LOOK[e].glifo}</span> {m.sigla}
      </button>
    )
  }
  return (
    <section aria-label="Matéria selecionada" className="card mapa-sel">
      <div className="mapa-sel-info">
        <div className="mapa-meta">{meta}</div>
        <div className="mapa-sel-tit"><h2 ref={titulo} tabIndex={-1}>{props.sel.sigla} · {props.sel.nome}</h2>{pill}</div>
        <div className="mapa-trilha">{trilha}</div>
        {motivo && <div className="mapa-motivo">{motivo}</div>}
      </div>
      <div className="mapa-sel-grupo">
        <h3>Requer</h3>
        <div className="mapa-chips">{pre.length ? pre.map(chip) : <span className="mapa-vazio">Nenhum</span>}</div>
      </div>
      <div className="mapa-sel-grupo">
        <h3>Libera</h3>
        <div className="mapa-chips">{deps.length ? deps.map(chip) : <span className="mapa-vazio">Nada</span>}</div>
      </div>
      <div className="mapa-sel-acoes">{marcar}</div>
    </section>
  )
}
