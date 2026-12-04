// Diálogos da matéria: "Adicionar avaliação" e "Ajustar pesos".
import { useId, useState, type FormEvent } from 'react'
import { useStore } from '@/store/store'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { toast } from '@/ui/feedback'
import { Field, Input } from '@/ui/Field'
import { adicionarAvaliacao, ajustarPesos } from './actions'
import { calc, fmtNum, lerNome, lerPeso } from './domain'

const rodape = (formId: string, rotulo: string) =>
  <><Button data-fechar>Cancelar</Button><Button variante="primary" type="submit" form={formId}>{rotulo}</Button></>

/** Soma dos pesos em texto: "Somam 100%." / "Faltam 10% para 100%." / "Passam 10% de 100%." */
export const textoSoma = (tw: number) =>
  tw === 100 ? 'Os pesos somam 100%.' : tw < 100 ? `Faltam ${fmtNum(100 - tw)}% para os pesos somarem 100%.` : `Os pesos passam ${fmtNum(tw - 100)}% de 100%.`

export function NovaAvaliacao({ materiaId, sigla, onFechar }: { materiaId: string; sigla: string; onFechar: () => void }) {
  const { state, update } = useStore()
  const tw = calc(state.notas[materiaId] ?? []).tw
  const [nome, setNome] = useState('')
  const [peso, setPeso] = useState(() => fmtNum(Math.max(0, 100 - tw))) // default: o que falta para 100%
  const [erros, setErros] = useState<{ nome?: string; peso?: string }>({})
  const formId = useId()
  const erroDe = (r: { ok: boolean; erro?: string }) => (r.ok ? undefined : r.erro)

  const salvar = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    const n = lerNome(nome), p = lerPeso(peso)
    const e = { nome: erroDe(n), peso: erroDe(p) }
    setErros(e)
    if (!n.ok || !p.ok) { ev.currentTarget.querySelector<HTMLElement>('[aria-invalid=true]')?.focus(); return }
    update(adicionarAvaliacao(materiaId, n.valor, p.valor))
    toast(`“${n.valor}” adicionada em ${sigla}.`)
    onFechar()
  }

  return (
    <Dialog titulo={`Adicionar avaliação em ${sigla}`} onFechar={onFechar} rodape={rodape(formId, 'Adicionar avaliação')}>
      <form id={formId} className="nt-form" noValidate onSubmit={salvar}>
        <Field rotulo="Nome" erro={erros.nome}>
          <Input value={nome} placeholder="Ex.: Seminário" onChange={(e) => { setNome(e.target.value); setErros({ ...erros, nome: undefined }) }}
            onBlur={() => setErros({ ...erros, nome: erroDe(lerNome(nome)) })} />
        </Field>
        <Field rotulo="Peso (%)" erro={erros.peso} dica={erros.peso ? undefined : textoSoma(tw)}>
          <Input className="nt-in-peso" type="text" inputMode="decimal" value={peso}
            onChange={(e) => { setPeso(e.target.value); setErros({ ...erros, peso: undefined }) }}
            onBlur={() => setErros({ ...erros, peso: erroDe(lerPeso(peso)) })} />
        </Field>
      </form>
    </Dialog>
  )
}

export function AjustarPesos({ materiaId, sigla, onFechar }: { materiaId: string; sigla: string; onFechar: () => void }) {
  const { state, update } = useStore()
  const avs = state.notas[materiaId] ?? []
  const [textos, setTextos] = useState(() => Object.fromEntries(avs.map((a) => [a.id, fmtNum(a.peso)])))
  const [erros, setErros] = useState<Record<string, string | undefined>>({})
  const formId = useId()
  const leituras = avs.map((a) => ({ a, r: lerPeso(textos[a.id] ?? '') }))
  const soma = leituras.reduce((t, { a, r }) => t + (r.ok ? r.valor : a.peso), 0)
  const tw = Math.round(soma * 1e9) / 1e9

  const salvar = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    const e = Object.fromEntries(leituras.map(({ a, r }) => [a.id, r.ok ? undefined : r.erro]))
    setErros(e)
    if (leituras.some(({ r }) => !r.ok)) { ev.currentTarget.querySelector<HTMLElement>('[aria-invalid=true]')?.focus(); return }
    update(ajustarPesos(materiaId, Object.fromEntries(leituras.map(({ a, r }) => [a.id, r.ok ? r.valor : a.peso]))))
    toast(`Pesos de ${sigla} salvos. ${textoSoma(tw)}`)
    onFechar()
  }

  return (
    <Dialog titulo={`Ajustar pesos de ${sigla}`} onFechar={onFechar} rodape={rodape(formId, 'Salvar pesos')}>
      <form id={formId} className="nt-form" noValidate onSubmit={salvar}>
        <div className="nt-pesos">{leituras.map(({ a, r }) => (
          <Field key={a.id} className="nt-peso-linha" rotulo={`${a.nome} (%)`} erro={erros[a.id]}>
            <Input className="nt-in-peso" type="text" inputMode="decimal" value={textos[a.id] ?? ''}
              onChange={(e) => { setTextos({ ...textos, [a.id]: e.target.value }); setErros({ ...erros, [a.id]: undefined }) }}
              onBlur={() => setErros({ ...erros, [a.id]: r.ok ? undefined : r.erro })} />
          </Field>
        ))}</div>
        <p className={tw === 100 ? 'nt-soma nt-soma--ok' : 'nt-soma'} role="status">
          Soma: <strong className="num">{fmtNum(tw)}%</strong>. {textoSoma(tw)}
        </p>
      </form>
    </Dialog>
  )
}
