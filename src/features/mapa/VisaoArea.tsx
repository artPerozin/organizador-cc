import { Fragment, useState } from 'react'
import { CURRICULO } from '@/data/curriculo'
import { useStore } from '@/store/store'
import { nomeNoCurso } from '@/features/curso/domain'
import { Glifo, Legenda, nomeDoCartao, useRoving, type VisaoProps } from './Comuns'
import { arestas, FAIXA_DE, FASES, GEO, LAYOUT, POS_AREA, relacoes, tracado } from './domain'

/** Visão por área: faixas de área × fase com a trilha da selecionada em setas (ou todas as ligações). */
export function VisaoArea({ sel, calc, onSelect, painel }: VisaoProps) {
  const { state } = useStore()
  const [todas, setTodas] = useState(false)
  const rel = relacoes(sel.id, true)
  const roving = useRoving(sel.id, POS_AREA)
  const { pos, faixas, largura, altura } = LAYOUT
  return (
    <>
      {painel}
      <Legenda calc={calc}>
        <div className="mapa-legenda-extra">
          <p className="mapa-marcas">
            <span><span className="mapa-traco" aria-hidden="true" />trilha até a matéria</span>
            <span><span className="mapa-traco mapa-traco--libera" aria-hidden="true" />o que ela libera</span>
          </p>
          <button type="button" className={todas ? 'btn mapa-toggle mapa-toggle--on' : 'btn mapa-toggle'} onClick={() => setTodas(!todas)}>
            {todas ? 'Esconder as outras ligações' : 'Mostrar todas as ligações'}
          </button>
        </div>
      </Legenda>
      <p className="mapa-dica-rolar t-eyebrow" aria-hidden="true">Deslize para ver as 9 fases →</p>
      <div className="mapa-area-moldura">
        <section aria-label="Matérias por área e fase" className="mapa-area-box">
          <div className="mapa-area" style={{ minWidth: largura, height: altura }}>
            {faixas.map((f, i) => (
              <Fragment key={f.rotulo}>
                <div aria-hidden="true" className={i % 2 ? 'mapa-faixa mapa-faixa--alt' : 'mapa-faixa'} style={{ top: f.top, height: f.h }} />
                <div aria-hidden="true" className="mapa-faixa-rot" style={{ top: f.top + GEO.PADT + 10 }}>{f.rotulo}</div>
              </Fragment>
            ))}
            {FASES.map((f) => (
              <div key={f} aria-hidden="true" className="t-eyebrow mapa-fase-rot" style={{ left: GEO.LABEL + (f - 1) * GEO.COLW, width: GEO.COLW }}>{f}ª fase</div>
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
                <button key={c.id} type="button" {...roving(c.id)} onClick={() => onSelect(c.id)}
                  className={`mapa-no mapa-st-${e}${r ? ` mapa-rel-${r}` : todas ? '' : ' mapa-rel-dim'}`}
                  style={{ left: pos[c.id].l, top: pos[c.id].t }}
                  aria-label={`${nomeDoCartao(c, e, r, sel, nomeNoCurso(state, c.id))} (${FAIXA_DE[c.id]}, ${c.fase}ª fase)`} aria-current={c.id === sel.id || undefined}>
                  <span>{c.sigla}</span><Glifo e={e} />
                </button>
              )
            })}
          </div>
        </section>
      </div>
    </>
  )
}
