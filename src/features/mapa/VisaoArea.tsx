import { Fragment, useState } from 'react'
import { CURRICULO } from '@/data/curriculo'
import { DetalheTopo, Legenda, type VisaoProps } from './Comuns'
import { arestas, FASES, fraseTrilha, GEO, LAYOUT, LOOK, relacoes, tracado } from './domain'

/** Visão B (Mapa·B): faixas de área × fases, mostrando só a trilha da selecionada (ou todas as ligações). */
export function VisaoArea(props: VisaoProps) {
  const { sel, calc, status, onSelect } = props
  const [todas, setTodas] = useState(false)
  const rel = relacoes(sel.id, true)
  const { pos, faixas, largura, altura } = LAYOUT
  return (
    <>
      <DetalheTopo {...props} trilha={fraseTrilha(sel.id, status)} />
      <Legenda calc={calc}>
        <div className="mapa-legenda-extra">
          <span className="mapa-marcas">
            <span className="mapa-traco" aria-hidden="true" />trilha até a matéria · <span className="mapa-traco mapa-traco--libera" aria-hidden="true" />o que ela libera
          </span>
          <button type="button" className={todas ? 'btn mapa-toggle mapa-toggle--on' : 'btn mapa-toggle'} onClick={() => setTodas(!todas)}>
            {todas ? 'Esconder as outras ligações' : 'Mostrar todas as ligações'}
          </button>
        </div>
      </Legenda>
      <section aria-label="Matérias por área e fase" className="mapa-area-box">
        <div className="mapa-area" style={{ width: largura, height: altura }}>
          {faixas.map((f, i) => (
            <Fragment key={f.rotulo}>
              <div aria-hidden="true" className={i % 2 ? 'mapa-faixa mapa-faixa--alt' : 'mapa-faixa'} style={{ top: f.top, height: f.h }} />
              <div className="mapa-faixa-rot" style={{ top: f.top + GEO.PADT + 8 }}>{f.rotulo}</div>
            </Fragment>
          ))}
          {FASES.map((f) => (
            <div key={f} className="mapa-fase-rot" style={{ left: GEO.LABEL + (f - 1) * GEO.COLW }}>{f}ª fase</div>
          ))}
          <svg className="mapa-arestas" width={largura} height={altura} aria-hidden="true">
            {arestas(sel.id, todas).map((a) => {
              const { d, seta } = tracado(pos[a.de], pos[a.para])
              return <g key={a.de + '>' + a.para} className={`mapa-aresta mapa-aresta--${a.tipo}`}><path d={d} /><polygon points={seta} /></g>
            })}
          </svg>
          {CURRICULO.map((c) => {
            const e = calc.estado[c.id], r = rel.get(c.id)
            return (
              <button key={c.id} type="button" onClick={() => onSelect(c.id)}
                className={`mapa-no mapa-st-${e}${r ? ` mapa-rel-${r}` : todas ? '' : ' mapa-rel-dim'}`}
                style={{ left: pos[c.id].l, top: pos[c.id].t }}
                aria-label={`${c.nome} — ${LOOK[e].rotulo}`} aria-current={c.id === sel.id || undefined}>
                <span>{c.sigla}</span><span aria-hidden="true">{LOOK[e].glifo}</span>
              </button>
            )
          })}
        </div>
      </section>
    </>
  )
}
