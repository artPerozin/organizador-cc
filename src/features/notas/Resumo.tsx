// Resumo da matéria: o número-chave, a frase do cálculo, o medidor e o simulador "E se eu tirar X?" embutido.
import { useId, useState } from 'react'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Pill } from '@/ui/Pill'
import { Meter } from '@/ui/Progress'
import { fmt, fmtNum, inicioSimulador, numeroChave, passa, projetar, rotuloSituacao, type Resumo as R } from './domain'

export const TOM_METER = { ok: 'ok', warn: 'warn', bad: 'danger', neutro: undefined } as const

export function Resumo({ r, temAvaliacoes, onAjustarPesos, onNova }:
  { r: R; temAvaliacoes: boolean; onAjustarPesos: () => void; onNova: () => void }) {
  const [h, setH] = useState(() => inicioSimulador(r))
  const id = useId()
  const chave = numeroChave(r)
  const simula = r.situacao === 'calculado' && r.rw > 0
  const proj = projetar(r, h)
  const ok = passa(proj)
  return (
    <section className="card nt-resumo" aria-labelledby={`${id}-t`}>
      <div className="nt-resumo-principal">
        <div className="nt-resumo-topo">
          <h2 id={`${id}-t`} className="t-eyebrow nt-olho">Resumo</h2>
          {temAvaliacoes && <Pill tom={r.tom}>{rotuloSituacao(r)}</Pill>}
        </div>
        {chave && (
          <p className="nt-chave">
            <span className="nt-chave-antes">{chave.antes}</span>
            <span className="t-display nt-chave-valor">{chave.valor}</span>
          </p>
        )}
        <p className="nt-frase">{temAvaliacoes ? r.msg : 'Nenhuma avaliação cadastrada ainda.'}</p>
        {r.situacao === 'calculado' && <>
          <Meter valor={r.g} marca={6} projecao={simula ? proj : undefined} tom={TOM_METER[r.tom]} />
          <div className="nt-escala num" aria-hidden="true"><span>0</span><span>6,0</span><span>10</span></div>
        </>}
        {r.media !== null && (
          <p className="nt-secundario num">
            {r.situacao === 'calculado' && <>Garantido <strong>{fmt(r.g)}</strong> de 10 · </>}
            Média até agora <strong>{fmt(r.media)}</strong> em {fmtNum(r.lw)}% do peso
          </p>
        )}
        {r.situacao === 'pesos' && <Button onClick={onAjustarPesos}>Ajustar pesos</Button>}
        {r.situacao === 'sem-peso' && (temAvaliacoes
          ? <Button onClick={onAjustarPesos}>Ajustar pesos</Button>
          : <Button onClick={onNova}>Cadastrar avaliações</Button>)}
      </div>
      {!simula && (
        <p className="nt-sim nt-sim--fora">
          {r.situacao === 'calculado' ? 'Todas as avaliações têm nota: esta é a média final.'
            : r.situacao === 'pesos' ? 'O simulador volta quando os pesos somarem 100%.'
            : 'Cadastre as avaliações com o peso de cada uma para simular quanto precisa tirar.'}
        </p>
      )}
      {simula && (
        <div className="nt-sim">
          <label htmlFor={`${id}-h`} className="nt-sim-pergunta">
            E se eu tirar <strong className="num">{fmtNum(h)}</strong> no que falta ({fmtNum(r.rw)}%)?
          </label>
          <input id={`${id}-h`} type="range" min="0" max="10" step="0.5" value={h} aria-valuetext={fmtNum(h)}
            onChange={(e) => setH(Number(e.target.value))} />
          <div className="nt-sim-escala num" aria-hidden="true"><span>0</span><span>5</span><span>10</span></div>
          <output htmlFor={`${id}-h`} className="nt-sim-res">
            Média final <strong className="num">{fmt(proj)}</strong>
            <span className={ok ? 'nt-passa' : 'nt-nao-passa'}><Icon nome={ok ? 'check' : 'fechar'} tamanho={16} />{ok ? 'passa' : 'não passa'}</span>
          </output>
        </div>
      )}
    </section>
  )
}
