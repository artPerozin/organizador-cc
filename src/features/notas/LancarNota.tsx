// "+ Lançar nota": avaliações pendentes de todas as matérias (as que já aconteceram primeiro) e a nota (vírgula ou ponto).
import { useId, useRef, useState, type FormEvent } from 'react'
import { useStore } from '@/store/store'
import { siglaMateria } from '@/domain/selectors'
import { diaCurto, relativo } from '@/lib/datas'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { toast } from '@/ui/feedback'
import { Field, Input, Select } from '@/ui/Field'
import { desfazerLancamento, lancarNotaPendente, provasPendentes } from './actions'
import { ERRO_NOTA, fmtNum, lerNota, pendentesParaLancar, type GrupoPendente, type Pendente } from './domain'

const GRUPOS: [GrupoPendente, string][] = [['aconteceu', 'Já aconteceram'], ['proxima', 'Próximas'], ['sem-data', 'Sem data']]
const chave = (p: Pendente) => `${p.materiaId}\n${p.avaliacao.id}`

export function LancarNota({ ids, hoje, preferida, onFechar }: { ids: string[]; hoje: string; preferida?: string; onFechar: () => void }) {
  const { state, update } = useStore()
  const pend = pendentesParaLancar(state, ids, hoje)
  const [escolha, setEscolha] = useState(() => {
    const p = pend.find((x) => x.materiaId === preferida) ?? pend[0]
    return p ? chave(p) : ''
  })
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState<string>()
  const campo = useRef<HTMLInputElement>(null)
  const formId = useId()
  const sel = pend.find((p) => chave(p) === escolha) ?? pend[0]
  const rotulo = (p: Pendente) => `${siglaMateria(state, p.materiaId)} · ${p.avaliacao.nome}`

  const lancar = (ev: FormEvent) => {
    ev.preventDefault()
    const r = lerNota(texto)
    if (!sel) return
    if (!r.ok || r.valor === null) { setErro(ERRO_NOTA); campo.current?.focus(); return }
    const { materiaId, avaliacao } = sel
    const provas = provasPendentes(state, avaliacao.id)
    update(lancarNotaPendente(materiaId, avaliacao.id, r.valor))
    toast(`Nota ${fmtNum(r.valor)} lançada em ${rotulo(sel)}.`,
      { acao: { rotulo: 'Desfazer', aoClicar: () => update(desfazerLancamento(materiaId, avaliacao.id, provas)) } })
    onFechar()
  }

  if (!sel) {
    return (
      <Dialog titulo="Lançar nota" onFechar={onFechar} rodape={<Button data-fechar>Fechar</Button>}>
        <p className="nt-dlg-texto">Todas as avaliações já têm nota.</p>
      </Dialog>
    )
  }
  const provas = provasPendentes(state, sel.avaliacao.id).length
  return (
    <Dialog titulo="Lançar nota" onFechar={onFechar}
      rodape={<><Button data-fechar>Cancelar</Button><Button variante="primary" type="submit" form={formId}>Lançar nota</Button></>}>
      <form id={formId} className="nt-form" noValidate onSubmit={lancar}>
        <Field rotulo="Avaliação pendente"
          dica={<>Vale {fmtNum(sel.avaliacao.peso)}%{sel.data && ` · ${diaCurto(sel.data)} (${relativo(sel.data, hoje).replace('atrasada ', '')})`}
            {provas > 0 && '. A prova será marcada como feita.'}</>}>
          <Select value={chave(sel)} onChange={(e) => setEscolha(e.target.value)}>
            {GRUPOS.map(([g, nome]) => {
              const itens = pend.filter((p) => p.grupo === g)
              return itens.length > 0 && (
                <optgroup key={g} label={nome}>
                  {itens.map((p) => (
                    <option key={chave(p)} value={chave(p)}>
                      {rotulo(p)} ({fmtNum(p.avaliacao.peso)}%){p.data ? ` — ${diaCurto(p.data)}` : ''}
                    </option>
                  ))}
                </optgroup>
              )
            })}
          </Select>
        </Field>
        <Field rotulo="Nota (0 a 10)" erro={erro} dica={erro ? undefined : 'Vírgula ou ponto: 7,5 ou 7.5.'}>
          <Input ref={campo} className="nt-in-nota" type="text" inputMode="decimal" placeholder="Ex.: 7,5" value={texto}
            onChange={(e) => { setTexto(e.target.value); setErro(undefined) }}
            onBlur={() => { const r = lerNota(texto); if (texto.trim() && !r.ok) setErro(ERRO_NOTA) }} />
        </Field>
      </form>
    </Dialog>
  )
}
