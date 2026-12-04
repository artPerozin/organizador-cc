// Frequência: contador de faltas (− / +), quanto ainda pode faltar e o total de aulas (calculado ou digitado).
import { Link } from 'react-router-dom'
import { useStore } from '@/store/store'
import { atualizarDisciplina, frequencia, registrarFalta } from '@/domain/disciplinas'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Progress } from '@/ui/Progress'
import { CampoFicha } from './Ficha'
import { lerTotalAulas, origemPrevistas, textoFrequencia, TOM_FALTAS, type Leitura } from './domain'

const GLIFO = { ok: 'check', warn: 'alerta', danger: 'alerta' } as const

const lerTotal = (t: string): Leitura<string> => {
  const r = lerTotalAulas(t)
  return r.ok ? { ok: true, valor: r.valor === null ? '' : String(r.valor) } : r
}

export function Frequencia({ id, tituloId, onRegistrar }: { id: string; tituloId: string; onRegistrar: () => void }) {
  const { state, update } = useStore()
  const f = frequencia(state, id)
  const tom = TOM_FALTAS[f.tom]
  return (
    <section className="dc-secao dc-freq" aria-labelledby={tituloId}>
      <h2 id={tituloId}>Frequência</h2>
      <div className="dc-contador">
        <Button className="dc-passo" aria-label="Tirar uma falta" title="Tirar uma falta" disabled={f.faltas === 0}
          onClick={() => update(registrarFalta(id, -1))}><span aria-hidden="true">−</span></Button>
        <p className="dc-faltas" aria-live="polite">
          <span className="t-display">{f.faltas}</span>
          <span className="dc-faltas-de">{f.faltas === 1 ? 'falta' : 'faltas'}{f.limite !== null && ` de ${f.limite} permitidas`}</span>
        </p>
        <Button className="dc-passo" aria-label="Registrar uma falta" title="Registrar uma falta" onClick={onRegistrar}>
          <span aria-hidden="true">+</span>
        </Button>
      </div>
      {f.limite !== null ? <>
        <p className={`dc-estado dc-tom--${tom}`}><Icon nome={GLIFO[tom]} tamanho={18} />{textoFrequencia(f)}</p>
        <Progress valor={f.faltas} max={f.limite} className={`dc-barra dc-barra--${tom}`} />
      </> : <p className="dc-estado dc-tom--neutro">Sem o total de aulas não dá para saber o limite de 25%.</p>}
      <Previstas id={id} onSalvar={(n) => update(atualizarDisciplina(id, { aulasPrevistas: n }))} />
    </section>
  )
}

function Previstas({ id, onSalvar }: { id: string; onSalvar: (n: number | null) => void }) {
  const { state } = useStore()
  const o = origemPrevistas(state, id)
  const atual = o.digitado ?? o.calculado
  const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
  const dica = o.digitado !== null ? <>
    Total digitado por você.{o.calculado !== null && o.calculado !== o.digitado && ` Pela grade seriam ${o.calculado}.`}{' '}
    {o.calculado !== null && <button type="button" className="dc-link-botao" onClick={() => onSalvar(null)}>Usar o cálculo ({o.calculado})</button>}
  </> : o.calculado !== null && o.semanas !== null ? (
    `Calculado: ${plural(o.porSemana, 'aula', 'aulas')} por semana × ${plural(o.semanas, 'semana', 'semanas')}. Corrija se não bater com o plano de ensino.`
  ) : o.porSemana === 0 ? (
    <>Sem aulas desta matéria na <Link to="/semana">Semana</Link>. Digite o total do plano de ensino.</>
  ) : (
    <>Sem o período do semestre (defina em <Link to="/ajustes">Ajustes</Link>). Digite o total do plano de ensino.</>
  )
  return (
    <CampoFicha className="dc-previstas" rotulo="Aulas previstas no semestre" valor={atual === null ? '' : String(atual)} ler={lerTotal}
      placeholder="Ex.: 36" dica={dica} salvar={(v) => onSalvar(v === '' ? null : Number(v))} />
  )
}
