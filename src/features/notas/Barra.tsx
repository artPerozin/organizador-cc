import { pct } from './domain'

/** Barra 0–10 com marca em 6,0. `proj` (simulador) desenha a projeção atrás do garantido. Decorativa: os números estão em texto ao lado. */
export function Barra({ g, proj }: { g: number; proj?: number }) {
  return (
    <div className={proj === undefined ? 'nt-barra' : 'nt-barra nt-barra--sim'} aria-hidden="true">
      <div className="nt-trilho">
        {proj !== undefined && <div className="nt-proj" style={{ width: pct(proj) }} />}
        <div className="nt-g" style={{ width: pct(g) }} />
        <div className="nt-meta" />
      </div>
      <div className="nt-escala"><span>0</span><span>6,0</span><span>10</span></div>
    </div>
  )
}
