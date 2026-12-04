import { useId, useState } from 'react'
import type { Aula } from '@/domain/types'
import { aulasAtivas, infoDisciplina, materiasCursando, nomeMateria, siglaMateria } from '@/domain/selectors'
import { frequencia, registrarFalta } from '@/domain/disciplinas'
import { diaCurto, inicioSemana } from '@/lib/datas'
import { useHoje } from '@/lib/useHoje'
import { useStore } from '@/store/store'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { confirmarExclusao, sucesso, toast } from '@/ui/feedback'
import { Field, Input, Select } from '@/ui/Field'
import { Icon } from '@/ui/Icon'
import { adicionarAula, editarAula, removerAula } from './actions'
import { conflitoAula, horarioLivre, NOMES_DIA, rascunhoDeAula, rascunhoNovaAula, validarAula, type ErrosAula, type RascunhoAula } from './domain'

const textoFaltas = (f: ReturnType<typeof frequencia>) =>
  f.limite === null ? `${f.faltas} ${f.faltas === 1 ? 'falta' : 'faltas'} no semestre` : `${f.faltas} de ${f.limite} faltas permitidas`

/**
 * Diálogo da aula: criar ("+ Aula") ou abrir uma aula da grade/agenda (editar, excluir e, se for de hoje ou passada
 * nesta semana, "Faltei"). `data` = o dia clicado.
 */
export function DialogoAula({ id, data, onFechar }: { id?: string; data?: string; onFechar: () => void }) {
  const { state, update } = useStore()
  const hj = useHoje()
  const uid = useId()
  const aula = id ? state.aulas.find((a) => a.id === id) : undefined
  const [r, setR] = useState<RascunhoAula>(() => (aula ? rascunhoDeAula(aula) : rascunhoNovaAula(state)))
  const [horaMexida, setHoraMexida] = useState(!!aula) // enquanto não mexer na hora, ela segue o 1º horário livre
  const [erros, setErros] = useState<ErrosAula>({})

  const cursando = materiasCursando(state)
  const ativas = aulasAtivas(state)
  const materiaId = cursando.includes(r.materiaId) ? r.materiaId : (cursando[0] ?? '')
  const atual = { ...r, materiaId }
  const sigla = siglaMateria(state, materiaId)
  const ficha = infoDisciplina(state, materiaId)
  const horasOk = !validarAula(atual, cursando).fim && !validarAula(atual, cursando).inicio
  const outra = horasOk ? conflitoAula(atual, ativas, aula?.id) : undefined

  if (id && !aula) return null

  const mudar = (k: keyof RascunhoAula, v: string) => {
    setR((x) => {
      const n = { ...x, materiaId, [k]: v }
      return !horaMexida && (k === 'materiaId' || k === 'dia') ? { ...n, ...horarioLivre(ativas, n.materiaId, n.dia, aula?.id) } : n
    })
    if (k === 'inicio' || k === 'fim') setHoraMexida(true)
    setErros((e) => ({ ...e, [k]: undefined }))
  }
  const aoSair = (k: 'inicio' | 'fim') => () => setErros((e) => ({ ...e, [k]: validarAula(atual, cursando)[k] }))

  const salvar = () => {
    const e = validarAula(atual, cursando)
    setErros(e)
    const primeiro = Object.keys(e)[0]
    if (primeiro) { document.getElementById(uid)?.querySelector<HTMLElement>(`[name="${primeiro}"]`)?.focus(); return }
    const dia = Number(atual.dia) as Aula['dia']
    const dados = { materiaId, dia, inicio: atual.inicio, fim: atual.fim, sala: atual.sala.trim(), professor: atual.professor.trim() }
    update(aula ? editarAula(aula.id, dados) : adicionarAula(dados))
    onFechar()
    sucesso(`Aula de ${sigla} ${aula ? 'atualizada' : 'salva'}: ${NOMES_DIA[dia]}, ${dados.inicio}–${dados.fim}.`)
  }

  const excluir = async (a: Aula) => {
    const s = siglaMateria(state, a.materiaId)
    if (!(await confirmarExclusao(`Excluir a aula de ${s}?`, `${NOMES_DIA[a.dia]}, ${a.inicio}–${a.fim}. Ela sai de todas as semanas.`))) return
    update(removerAula(a.id))
    onFechar()
    const { id: idAula, ...dados } = a
    toast(`Aula de ${s} excluída.`, { acao: { rotulo: 'Desfazer', aoClicar: () => update(adicionarAula(dados, idAula)) } })
  }

  const faltei = (a: Aula) => {
    const s = siglaMateria(state, a.materiaId)
    const n = infoDisciplina(state, a.materiaId).faltas + 1
    update(registrarFalta(a.materiaId, 1))
    onFechar()
    toast(`Falta registrada em ${s} (${n} no semestre).`, { acao: { rotulo: 'Desfazer', aoClicar: () => update(registrarFalta(a.materiaId, -1)) } })
  }
  // "Faltei": aula de hoje ou já passada nesta semana
  const podeFaltar = !!aula && !!data && data <= hj && data >= inicioSemana(hj)

  return (
    <Dialog titulo={aula ? `Aula de ${siglaMateria(state, aula.materiaId)}` : 'Nova aula'} onFechar={onFechar} className="sem-dlg"
      rodape={<>
        {aula && <Button variante="danger" icone="excluir" onClick={() => excluir(aula)}>Excluir{' '}<span className="sem-so-largo">aula</span></Button>}
        <Button data-fechar>Cancelar</Button>
        <Button variante="primary" type="submit" form={uid}>Salvar aula</Button>
      </>}>
      {aula && data && (
        <section className="sem-dlg-sit" aria-label="Esta aula">
          <p className="sem-dlg-sit-texto">
            <strong>{diaCurto(data)} · {aula.inicio}–{aula.fim}</strong>
            <span>{nomeMateria(state, aula.materiaId)} · {textoFaltas(frequencia(state, aula.materiaId))}</span>
          </p>
          {podeFaltar && <Button onClick={() => faltei(aula)}>{data === hj ? 'Faltei hoje' : `Faltei em ${diaCurto(data)}`}</Button>}
        </section>
      )}
      <form id={uid} className="sem-form" noValidate onSubmit={(ev) => { ev.preventDefault(); salvar() }}>
        <Field rotulo="Matéria" erro={erros.materiaId}>
          <Select name="materiaId" value={materiaId} onChange={(e) => mudar('materiaId', e.target.value)}>
            {cursando.map((m) => <option key={m} value={m}>{siglaMateria(state, m)} — {nomeMateria(state, m)}</option>)}
          </Select>
        </Field>
        <Field rotulo="Dia da semana" erro={erros.dia}>
          <Select name="dia" value={r.dia} onChange={(e) => mudar('dia', e.target.value)}>
            {NOMES_DIA.slice(1).map((n, i) => <option key={n} value={String(i + 1)}>{n}</option>)}
          </Select>
        </Field>
        <div className="sem-par">
          <Field rotulo="Início" erro={erros.inicio}>
            <Input type="time" name="inicio" value={r.inicio} onChange={(e) => mudar('inicio', e.target.value)} onBlur={aoSair('inicio')} />
          </Field>
          <Field rotulo="Fim" erro={erros.fim}>
            <Input type="time" name="fim" value={r.fim} onChange={(e) => mudar('fim', e.target.value)} onBlur={aoSair('fim')} />
          </Field>
        </div>
        {outra && (
          <p className="sem-conflito" role="status">
            <Icon nome="alerta" tamanho={16} />
            <span>Sobrepõe {siglaMateria(state, outra.materiaId)} ({NOMES_DIA[outra.dia]}, {outra.inicio}–{outra.fim}). Dá para salvar assim mesmo; as duas ficam lado a lado na grade.</span>
          </p>
        )}
        <div className="sem-par">
          <Field rotulo="Sala" dica={ficha.sala ? `Vazia: ${ficha.sala}, da ficha de ${sigla}` : 'Opcional'}>
            <Input name="sala" autoComplete="off" placeholder={ficha.sala || 'Ex.: F-205'} value={r.sala} onChange={(e) => mudar('sala', e.target.value)} />
          </Field>
          <Field rotulo="Professor(a)" dica={ficha.professor ? `Vazio: ${ficha.professor}` : 'Opcional'}>
            <Input name="professor" autoComplete="off" placeholder={ficha.professor} value={r.professor} onChange={(e) => mudar('professor', e.target.value)} />
          </Field>
        </div>
      </form>
    </Dialog>
  )
}
