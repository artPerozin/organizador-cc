// Visão B (Notas-B): um cartão por matéria com simulador "E se eu tirar X no que falta?". RF-N6.
import { useState } from 'react'
import { useStore } from '@/store/store'
import { materia } from '@/domain/selectors'
import { Pill } from '@/ui/Pill'
import { calc, fmt, fmtEntrada, fmtNum, passa, projetar, ROTULO_TOM } from './domain'
import { Barra } from './Barra'

const H_INICIAL = 7 // valor inicial do slider no wireframe

export function Simulador({ ids, onEditar }: { ids: string[]; onEditar: (id: string) => void }) {
  const { state } = useStore()
  const [hs, setHs] = useState<Record<string, number>>({})
  return (
    <div className="nt-cards anim-lista">
      {ids.map((id) => {
        const m = materia(id)
        const avs = state.notas[id] ?? []
        const r = calc(avs)
        const h = hs[id] ?? H_INICIAL
        const proj = projetar(r, h)
        const ok = passa(proj)
        const h2 = `nt-card-${id}`
        return (
          <section key={id} className="card nt-card" aria-labelledby={h2}>
            <div className="nt-topo">
              <div><h2 id={h2}>{m?.sigla ?? id}</h2><div className="nt-sub">{m?.nome}</div></div>
              {avs.length > 0 && <Pill tom={r.tom}>{ROTULO_TOM[r.tom]}</Pill>}
            </div>
            {avs.length === 0 ? <>
              <p className="nt-vazio">Nenhuma avaliação cadastrada.</p>
              <button type="button" className="btn" onClick={() => onEditar(id)}>Adicionar avaliações</button>
            </> : <>
              <div className="nt-metricas">
                <div><div className="nt-rot">Garantido</div><div className="nt-valor">{fmt(r.g)}</div></div>
                <div><div className="nt-rot">Média parcial</div><div className="nt-valor nt-valor--parcial">{r.media === null ? '—' : fmt(r.media)}</div></div>
              </div>
              <Barra g={r.g} proj={proj} />
              <p className="nt-msg">{r.msg}</p>
              <div className="nt-sim">
                <label className="field">E se eu tirar {fmt(h)} no que falta ({fmtNum(r.rw)}%)?
                  <input type="range" min="0" max="10" step="0.5" value={h} aria-valuetext={fmt(h)}
                    onChange={(e) => setHs({ ...hs, [id]: Number(e.target.value) })} />
                </label>
                <output className="nt-proj-linha">Média final: <strong className={ok ? 'nt-ok' : 'nt-bad'}>{fmt(proj)} · {ok ? 'passa' : 'não passa'}</strong></output>
              </div>
              <ul className="nt-itens">
                {avs.map((a) => (
                  <li key={a.id}>
                    <span>{a.nome} <span className="nt-sub">· {fmtNum(a.peso)}%</span></span>
                    <span className={a.nota === null ? 'nt-pend' : 'nt-lanc'}>{a.nota === null ? '—' : fmtEntrada(a.nota)}</span>
                  </li>
                ))}
              </ul>
            </>}
          </section>
        )
      })}
    </div>
  )
}
