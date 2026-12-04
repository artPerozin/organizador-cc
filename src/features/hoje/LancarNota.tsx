// Diálogo pequeno "Lançar nota" de uma prova que já passou: grava na avaliação vinculada (mesma validação de Notas).
import { useId, useRef, useState, type FormEvent } from 'react'
import type { Entrega } from '@/domain/types'
import { useStore } from '@/store/store'
import { textoPeso } from '@/domain/selectors'
import { ERRO_NOTA, fmtNum, lerNota } from '@/features/notas/domain'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { Field, Input } from '@/ui/Field'
import { toast } from '@/ui/feedback'
import { desfazerNotaDaProva, lancarNotaDaProva } from './actions'
import { diaRelativo, rotuloEntrega } from './domain'

const ERRO_VAZIA = 'Digite a nota que você tirou (ex.: 7,5).'
const erroDe = (texto: string) => {
  const r = lerNota(texto)
  return !r.ok ? ERRO_NOTA : r.valor === null ? ERRO_VAZIA : ''
}

export function LancarNota({ entrega: e, hoje, onFechar }: { entrega: Entrega; hoje: string; onFechar: () => void }) {
  const { state, update } = useStore()
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState('')
  const campo = useRef<HTMLInputElement>(null)
  const formId = useId()
  const nome = rotuloEntrega(state, e)
  const peso = textoPeso(e, state.notas)

  const salvar = (ev: FormEvent) => {
    ev.preventDefault()
    const r = lerNota(texto)
    if (!r.ok || r.valor === null) { setErro(erroDe(texto)); campo.current?.focus(); return }
    update(lancarNotaDaProva(e, r.valor))
    toast(`Nota ${fmtNum(r.valor)} lançada em ${nome}.`, { acao: { rotulo: 'Desfazer', aoClicar: () => update(desfazerNotaDaProva(e)) } })
    onFechar()
  }

  return (
    <Dialog titulo={`Lançar nota · ${nome}`} onFechar={onFechar} className="hoje-dlg"
      rodape={<>
        <Button data-fechar>Cancelar</Button>
        <Button type="submit" form={formId} variante="primary">Salvar nota</Button>
      </>}>
      <form id={formId} className="hoje-dlg-form" onSubmit={salvar} noValidate>
        <p className="hoje-dlg-contexto">Prova de {diaRelativo(e.data, hoje)}{peso && `, ${peso}`}. A nota vai para Notas.</p>
        <Field rotulo="Nota (0 a 10)" erro={erro || undefined} dica="Aceita vírgula: 7,5">
          <Input ref={campo} inputMode="decimal" autoComplete="off" value={texto}
            onChange={(ev) => { setTexto(ev.target.value); setErro('') }}
            onBlur={() => { if (texto.trim()) setErro(erroDe(texto)) }} />
        </Field>
      </form>
    </Dialog>
  )
}
