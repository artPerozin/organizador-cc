import { useId, useState, type ChangeEvent, type FormEvent, type ReactNode, type Ref } from 'react'
import type { Aula } from '@/domain/types'
import { useStore } from '@/store/store'
import { aulasAtivas } from '@/domain/selectors'
import { Modal } from '@/ui/Modal'
import { confirmar, sucesso } from '@/ui/feedback'
import { adicionarAula, definirSemestre, editarAula } from './actions'
import { conflitoAula, materiasDoSemestre, NOMES_DIA, rascunhoDeAula, siglaNome, validarAula, validarSemestre, type ErrosAula, type RascunhoAula } from './domain'

type Campo = keyof RascunhoAula
const VAZIO: RascunhoAula = { materiaId: '', dia: '1', inicio: '08:00', fim: '10:00', sala: '', professor: '' }

/** RF-S7 + RF-S8 (cartão lateral da Semana·A). `focoRef` vai no primeiro campo (botão "+ Aula"). */
export function FormAula({ focoRef, onFechar, aula }: { focoRef?: Ref<HTMLSelectElement>; onFechar?: () => void; aula?: Aula }) {
  const { state, update } = useStore()
  const uid = useId()
  const materias = materiasDoSemestre(state)
  const [r, setR] = useState(() => (aula ? rascunhoDeAula(aula) : VAZIO))
  const [erros, setErros] = useState<ErrosAula>({})
  const [aviso, setAviso] = useState('')
  const materiaId = materias.some((m) => m.id === r.materiaId) ? r.materiaId : materias[0]?.id ?? ''

  const campo = (k: Campo) => ({
    id: `${uid}-${k}`,
    name: k,
    className: 'input',
    value: k === 'materiaId' ? materiaId : r[k],
    onChange: (ev: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setR({ ...r, materiaId, [k]: ev.target.value })
      setErros({ ...erros, [k]: undefined })
      setAviso('')
    },
    'aria-invalid': erros[k] ? true : undefined,
    'aria-describedby': erros[k] ? `${uid}-${k}-erro` : undefined,
  })
  // Erro fora do <label> para não entrar no nome acessível do campo.
  const linha = (k: Campo, rotulo: string, controle: ReactNode) => (
    <div className="field">
      <label htmlFor={`${uid}-${k}`}>{rotulo}</label>
      {controle}
      {erros[k] && <p id={`${uid}-${k}-erro`} className="sem-erro">{erros[k]}</p>}
    </div>
  )

  const salvar = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    const dados = { ...r, materiaId }
    const e = validarAula(dados, materias.map((m) => m.id))
    setErros(e)
    const primeiro = Object.keys(e)[0]
    if (primeiro) {
      setAviso('')
      ;(ev.currentTarget.elements.namedItem(primeiro) as HTMLElement | null)?.focus()
      return
    }
    const dia = Number(dados.dia) as Aula['dia']
    const outra = conflitoAula(dados, aulasAtivas(state), aula?.id)
    if (outra && !(await confirmar('Horário sobreposto',
      `${siglaNome(outra.materiaId).sigla} já tem aula ${NOMES_DIA[outra.dia]}, ${outra.inicio}–${outra.fim}. Salvar mesmo assim?`, 'Salvar mesmo assim'))) return
    const dadosAula = { materiaId, dia, inicio: dados.inicio, fim: dados.fim, sala: dados.sala.trim(), professor: dados.professor.trim() }
    const sigla = materias.find((m) => m.id === materiaId)?.sigla
    update(aula ? editarAula(aula.id, dadosAula) : adicionarAula(dadosAula))
    const msg = `Aula de ${sigla} ${aula ? 'atualizada' : 'salva'}: ${NOMES_DIA[dia]}, ${dados.inicio}–${dados.fim}.`
    sucesso(msg)
    if (aula) { onFechar?.(); return }
    setR({ ...dados, sala: '', professor: '' })
    setAviso(msg)
  }

  return (
    <aside aria-label={aula ? 'Editar aula' : 'Adicionar aula'} className="card sem-form">
      <div className="sem-form-head">
        <h2>{aula ? 'Editar aula' : 'Adicionar aula'}</h2>
        {onFechar && <button type="button" className="btn" onClick={onFechar}>Fechar</button>}
      </div>
      <form noValidate onSubmit={salvar}>
        {materias.length === 0 && (
          <p className="sem-erro">Nenhuma matéria marcada como cursando. <a href="#/mapa">Marque no Mapa de matérias</a>.</p>
        )}
        {linha('materiaId', 'Matéria',
          <select ref={focoRef} required {...campo('materiaId')}>
            {materias.map((m) => <option key={m.id} value={m.id}>{m.sigla} — {m.nome}</option>)}
          </select>)}
        {linha('dia', 'Dia da semana',
          <select required {...campo('dia')}>
            {NOMES_DIA.slice(1).map((n, i) => <option key={n} value={String(i + 1)}>{n}</option>)}
          </select>)}
        <div className="sem-par">
          {linha('inicio', 'Início', <input type="time" required {...campo('inicio')} />)}
          {linha('fim', 'Fim', <input type="time" required {...campo('fim')} />)}
        </div>
        {linha('sala', 'Sala', <input type="text" required placeholder="Ex.: F-205" {...campo('sala')} />)}
        {linha('professor', 'Professor(a)', <input type="text" placeholder="Opcional" {...campo('professor')} />)}
        <button type="submit" className="btn btn--primary">{aula ? 'Salvar alterações' : 'Salvar aula'}</button>
        <p role="status" className="sem-ok">{aviso}</p>
      </form>
      {!aula && <PeriodoSemestre />}
    </aside>
  )
}

/** RF-S8: salva a cada mudança válida; aulas só aparecem dentro do período. */
function PeriodoSemestre() {
  const { state, update } = useStore()
  const uid = useId()
  const [p, setP] = useState({ inicio: state.semestre.inicio, fim: state.semestre.fim })
  const erro = validarSemestre(p.inicio, p.fim)
  const mudar = (k: 'inicio' | 'fim') => (ev: ChangeEvent<HTMLInputElement>) => {
    const novo = { ...p, [k]: ev.target.value }
    setP(novo)
    if (!validarSemestre(novo.inicio, novo.fim)) update(definirSemestre(novo))
  }
  return (
    <div className="sem-periodo" role="group" aria-labelledby={`${uid}-t`}>
      <div id={`${uid}-t`} className="sem-periodo-titulo">Período do semestre</div>
      <div className="sem-par">
        <label className="field">Começa<input type="date" className="input" value={p.inicio} onChange={mudar('inicio')} /></label>
        <label className="field">Termina
          <input type="date" className="input" value={p.fim} onChange={mudar('fim')}
            aria-invalid={erro ? true : undefined} aria-describedby={erro ? `${uid}-erro` : undefined} />
        </label>
      </div>
      {erro && <p id={`${uid}-erro`} role="alert" className="sem-erro">{erro}</p>}
    </div>
  )
}

/** Edita uma aula existente em modal (grade e agenda). */
export function EditarAula({ aula, onFechar }: { aula: Aula; onFechar: () => void }) {
  return (
    <Modal titulo="Editar aula" onFechar={onFechar}>
      <FormAula aula={aula} onFechar={onFechar} />
    </Modal>
  )
}
