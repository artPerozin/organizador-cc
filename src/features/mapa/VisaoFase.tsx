import { CURRICULO } from '@/data/curriculo'
import { useStore } from '@/store/store'
import { nomeNoCurso } from '@/features/curso/domain'
import { Glifo, Legenda, nomeDoCartao, useRoving, type VisaoProps } from './Comuns'
import { FASES, POS_FASE, relacoes } from './domain'

/** Visão por fase: 9 colunas fluidas de cartões compactos (sigla + glifo) + painel de 340 px. Realce só dos pré-requisitos diretos. */
export function VisaoFase({ sel, calc, onSelect, painel }: VisaoProps) {
  const { state } = useStore()
  const rel = relacoes(sel.id, false)
  const roving = useRoving(sel.id, POS_FASE)
  return (
    <>
      <Legenda calc={calc}>
        <p className="mapa-marcas"><span className="mapa-marca">pré-requisito</span><span className="mapa-marca mapa-marca--libera">libera</span></p>
      </Legenda>
      <div className="mapa-fase">
        <section aria-label="Matérias por fase" className="mapa-grade">
          {FASES.map((f) => (
            <div key={f} role="group" aria-labelledby={`mapa-f${f}`} className="mapa-col">
              <h2 id={`mapa-f${f}`} className="t-eyebrow mapa-col-tit">{f}ª fase</h2>
              {CURRICULO.filter((c) => c.fase === f).map((c) => {
                const e = calc.estado[c.id], r = rel.get(c.id)
                return (
                  <button key={c.id} type="button" {...roving(c.id)} onClick={() => onSelect(c.id)}
                    className={`mapa-card mapa-st-${e} mapa-rel-${r ?? 'dim'}`}
                    aria-label={nomeDoCartao(c, e, r, sel, nomeNoCurso(state, c.id))} aria-current={c.id === sel.id || undefined}>
                    <span className="mapa-card-sigla">{c.sigla}</span><Glifo e={e} />
                  </button>
                )
              })}
            </div>
          ))}
        </section>
        {painel}
      </div>
    </>
  )
}
