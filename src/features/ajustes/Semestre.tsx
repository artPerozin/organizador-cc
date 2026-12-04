// Seção "Semestre": rótulo e período (editados em diálogo), encerrar (assistente em 3 passos) e reabrir o último encerrado.
import { useId, useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router-dom'
import { useStore } from '@/store/store'
import { materiasCursando, siglaMateria } from '@/domain/selectors'
import { reabrirUltimoSemestre } from '@/domain/semestres'
import { definirSemestre } from '@/features/semana/actions'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { Field, Input } from '@/ui/Field'
import { confirmar, erro, sucesso, toast } from '@/ui/feedback'
import { reabrir } from './actions'
import { textoPeriodo, validarFormSemestre, type ErrosSemestre, type FormSemestre } from './domain'
import { EncerrarSemestre } from './EncerrarSemestre'
import { Item, Secao } from './Partes'

const juntar = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs.at(-1)}`)

export function SecaoSemestre() {
  const { state, update } = useStore()
  const [editando, setEditando] = useState(false)
  const [encerrando, setEncerrando] = useState(false)
  const sem = state.semestre
  const cursando = materiasCursando(state)
  const ultimo = state.historico.at(-1)
  const reabertura = ultimo ? reabrirUltimoSemestre(state) : null

  const pedirReabrir = async () => {
    if (!ultimo || !reabertura) return
    if (!reabertura.ok) { erro(`Não dá para reabrir ${ultimo.rotulo} agora`, reabertura.mensagem); return }
    const ok = await confirmar(`Reabrir ${ultimo.rotulo}?`,
      `${ultimo.rotulo} volta a ser o semestre atual, com as aulas, entregas, notas e fichas que foram para o histórico. O semestre ${sem.rotulo}, ainda vazio, deixa de existir.`,
      `Reabrir ${ultimo.rotulo}`)
    if (!ok) return
    update(reabrir)
    sucesso(`${ultimo.rotulo} reaberto.`)
  }

  return (
    <Secao id="aj-semestre" titulo="Semestre" descricao="O semestre que você está cursando e a virada para o próximo.">
      <Item titulo={<>Semestre atual · <span className="aj-destaque num">{sem.rotulo}</span></>}
        acao={<Button onClick={() => setEditando(true)}>Editar semestre</Button>}>
        <p>Aulas {textoPeriodo(sem)}.</p>
        {!sem.inicio && !sem.fim && <p>Com o período, a Semana mostra só as aulas dentro dele e as faltas ganham limite.</p>}
      </Item>

      <Item titulo={`Encerrar ${sem.rotulo}`}
        acao={cursando.length > 0
          ? <Button onClick={() => setEncerrando(true)}>Encerrar semestre</Button>
          : <Link className="btn" to="/curso">Escolher matérias</Link>}>
        {cursando.length > 0
          ? <p>Leva {juntar(cursando.map((id) => siglaMateria(state, id)))} para o histórico com a situação final de cada uma e começa o próximo semestre. Nada é apagado.</p>
          : <p>Nenhuma matéria cursando em {sem.rotulo}, então não há o que encerrar. Marque as matérias do semestre em Curso.</p>}
      </Item>

      {ultimo && reabertura && (
        <Item titulo={`Reabrir ${ultimo.rotulo}`} tom={reabertura.ok ? undefined : 'aviso'}
          acao={<Button onClick={pedirReabrir}>Reabrir {ultimo.rotulo}</Button>}>
          {reabertura.ok
            ? <p>Desfaz o último encerramento: {ultimo.rotulo} volta a ser o semestre atual. Só dá enquanto {sem.rotulo} estiver vazio.</p>
            : <p>{reabertura.mensagem}</p>}
        </Item>
      )}

      {editando && <EditarSemestre onFechar={() => setEditando(false)} />}
      {encerrando && <EncerrarSemestre onFechar={() => setEncerrando(false)} />}
    </Secao>
  )
}

function EditarSemestre({ onFechar }: { onFechar: () => void }) {
  const { state, update } = useStore()
  const [f, setF] = useState<FormSemestre>({ rotulo: state.semestre.rotulo, inicio: state.semestre.inicio, fim: state.semestre.fim })
  const [erros, setErros] = useState<ErrosSemestre>({})
  const form = useRef<HTMLFormElement>(null)
  const formId = useId()
  const usados = state.historico.map((h) => h.rotulo)

  // limpa ao digitar; o erro do período mora no "fim", mas depende das duas datas
  const mudar = (k: keyof FormSemestre, v: string) => {
    setF((x) => ({ ...x, [k]: v }))
    setErros((e) => ({ ...e, [k]: undefined, ...(k === 'inicio' ? { fim: undefined } : {}) }))
  }
  const validar = (k: keyof FormSemestre) => setErros((e) => ({ ...e, [k]: validarFormSemestre(f, usados)[k] }))

  const salvar = (ev: FormEvent) => {
    ev.preventDefault()
    const e = validarFormSemestre(f, usados)
    if (Object.keys(e).length) {
      flushSync(() => setErros(e))
      form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()
      return
    }
    update(definirSemestre({ rotulo: f.rotulo.trim(), inicio: f.inicio, fim: f.fim }))
    toast('Semestre salvo.')
    onFechar()
  }

  return (
    <Dialog titulo="Editar semestre" onFechar={onFechar} className="aj-dlg-curto"
      rodape={<><Button data-fechar>Cancelar</Button><Button type="submit" form={formId} variante="primary">Salvar semestre</Button></>}>
      <form id={formId} ref={form} className="aj-form" onSubmit={salvar} noValidate>
        <Field rotulo="Nome do semestre" erro={erros.rotulo} dica="Como ele aparece no app e no histórico (ex.: 2026/2).">
          <Input value={f.rotulo} autoComplete="off" onChange={(e) => mudar('rotulo', e.target.value)} onBlur={() => validar('rotulo')} />
        </Field>
        <div className="aj-form-par">
          <Field rotulo="Início das aulas" dica="Opcional">
            <Input type="date" value={f.inicio} onChange={(e) => mudar('inicio', e.target.value)} onBlur={() => f.fim && validar('fim')} />
          </Field>
          <Field rotulo="Fim das aulas" erro={erros.fim} dica="Opcional">
            <Input type="date" value={f.fim} onChange={(e) => mudar('fim', e.target.value)} onBlur={() => validar('fim')} />
          </Field>
        </div>
      </form>
    </Dialog>
  )
}
