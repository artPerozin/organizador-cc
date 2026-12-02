import { CURRICULO } from '@/data/curriculo'
import { DetalheLateral, Legenda, type VisaoProps } from './Comuns'
import { FASES, LOOK, relacoes } from './domain'

/** Visão A (Mapa·A): 9 colunas por fase + painel lateral. Realce só dos pré-requisitos diretos. */
export function VisaoFase(props: VisaoProps) {
  const { sel, calc, onSelect } = props
  const rel = relacoes(sel.id, false)
  return (
    <>
      <Legenda calc={calc}>
        <div className="mapa-marcas"><span className="mapa-marca">pré-requisito</span> · <span className="mapa-marca mapa-marca--libera">libera</span></div>
      </Legenda>
      <div className="row">
        <section aria-label="Matérias por fase" className="mapa-grade-box">
          <div className="mapa-grade">
            {FASES.map((f) => (
              <div key={f} className="mapa-col">
                <h2 className="mapa-col-tit">{f}ª fase</h2>
                {CURRICULO.filter((c) => c.fase === f).map((c) => {
                  const e = calc.estado[c.id]
                  return (
                    <button key={c.id} type="button" onClick={() => onSelect(c.id)}
                      className={`mapa-card mapa-st-${e} mapa-rel-${rel.get(c.id) ?? 'dim'}`}
                      aria-label={`${c.nome} — ${LOOK[e].rotulo}`} aria-current={c.id === sel.id || undefined}>
                      <span className="mapa-card-top"><span>{c.sigla}</span><span aria-hidden="true">{LOOK[e].glifo}</span></span>
                      <span className="mapa-card-nome">{c.nome}</span>
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </section>
        <DetalheLateral {...props} />
      </div>
    </>
  )
}
