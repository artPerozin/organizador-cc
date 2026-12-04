// Detalhe de uma disciplina do semestre: ficha, frequência, links, anotações; ao lado, atalhos e tentativas anteriores.
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '@/store/store'
import { atualizarDisciplina, registrarFalta } from '@/domain/disciplinas'
import { calc, fmt } from '@/domain/notas'
import { estaCursando, infoDisciplina, materia } from '@/domain/selectors'
import { historicoDaMateria } from '@/domain/semestres'
import type { Resultado } from '@/domain/types'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { toast } from '@/ui/feedback'
import { Icon } from '@/ui/Icon'
import { corDaMateria, MateriaDot } from '@/ui/MateriaDot'
import { PageHeader } from '@/ui/Page'
import { Pill } from '@/ui/Pill'
import { numeroChave } from '@/features/notas/domain'
import { entregasPendentes, horarios, nomesExibidos } from './domain'
import { Ficha } from './Ficha'
import { Frequencia } from './Frequencia'
import { Links } from './Links'

export function Detalhe({ id }: { id: string }) {
  const { state, update } = useStore()
  const base = useId()
  const m = materia(id)
  if (!m || !estaCursando(state, id)) {
    return <>
      <PageHeader olho={state.semestre.rotulo} titulo="Disciplinas" />
      <EmptyState frase="Essa matéria não está no semestre atual"
        detalhe="Ela pode ter sido tirada de “Cursando” no Curso, ou o endereço está errado."
        acao={<Link className="btn" to="/disciplinas">Ver disciplinas do semestre</Link>} />
    </>
  }
  const info = infoDisciplina(state, id)
  const { sigla, nome } = nomesExibidos(state, id)
  const registrar = () => {
    update(registrarFalta(id, 1))
    toast(`Falta registrada em ${sigla}.`, { acao: { rotulo: 'Desfazer', aoClicar: () => update(registrarFalta(id, -1)) } })
  }
  const contexto = [info.professor && `Prof. ${info.professor}`, info.sala && `Sala ${info.sala}`].filter(Boolean).join(' · ')

  return <>
    <Link to="/disciplinas" className="dc-voltar"><Icon nome="seta-esq" tamanho={18} />Disciplinas</Link>
    <PageHeader olho={`${m.codigo} · ${state.semestre.rotulo}`} contexto={contexto || 'Preencha a ficha: professor, e-mail e sala.'}
      titulo={<span className="dc-titulo"><MateriaDot cor={corDaMateria(state, id)} /><span>{sigla}{nome && ` · ${nome}`}</span></span>}
      acao={<Button variante="primary" icone="adicionar" onClick={registrar}>Registrar falta</Button>} />
    <div className="dc-corpo">
      <div className="dc-principal">
        <Ficha id={id} tituloId={`${base}-ficha`} />
        <Frequencia id={id} tituloId={`${base}-freq`} onRegistrar={registrar} />
        <Links id={id} tituloId={`${base}-links`} />
        <Anotacoes key={id} id={id} tituloId={`${base}-anot`} />
      </div>
      <aside className="dc-lado" aria-label={`${sigla} neste semestre e antes`}>
        <NesteSemestre id={id} tituloId={`${base}-sem`} />
        <Tentativas id={id} tituloId={`${base}-tent`} />
      </aside>
    </div>
  </>
}

/** Texto puro com salvamento automático (pausa de 0,8 s, ao sair do campo e ao sair da tela). */
function Anotacoes({ id, tituloId }: { id: string; tituloId: string }) {
  const { state, update } = useStore()
  const salvo = infoDisciplina(state, id).anotacoes
  const [texto, setTexto] = useState(salvo)
  const [visto, setVisto] = useState(salvo)
  if (salvo !== visto) { setVisto(salvo); if (texto === visto) setTexto(salvo) } // mudou por fora sem edição local pendente
  const ultimo = useRef({ texto, salvo })
  useEffect(() => { ultimo.current = { texto, salvo } })
  useEffect(() => {
    if (texto === salvo) return
    const t = setTimeout(() => update(atualizarDisciplina(id, { anotacoes: texto })), 800)
    return () => clearTimeout(t)
  }, [texto, salvo, id, update])
  useEffect(() => () => {
    const u = ultimo.current
    if (u.texto !== u.salvo) update(atualizarDisciplina(id, { anotacoes: u.texto }))
  }, [id, update])
  const n = texto.length
  return (
    <section className="dc-secao" aria-labelledby={tituloId}>
      <h2 id={tituloId}>Anotações</h2>
      <textarea className="input dc-anotacoes" rows={6} value={texto} aria-labelledby={tituloId} aria-describedby={`${tituloId}-c`}
        placeholder="Critérios do professor, combinados da turma, o que cai na prova…"
        onChange={(e) => setTexto(e.target.value)}
        onBlur={() => { if (texto !== salvo) update(atualizarDisciplina(id, { anotacoes: texto })) }} />
      <p id={`${tituloId}-c`} className="dc-contador-texto">
        {n} {n === 1 ? 'caractere' : 'caracteres'} · {texto === salvo ? 'salvo' : 'salvando…'}
      </p>
    </section>
  )
}

function NesteSemestre({ id, tituloId }: { id: string; tituloId: string }) {
  const { state } = useStore()
  const avs = state.notas[id] ?? []
  const r = calc(avs)
  const chave = numeroChave(r)
  const notas = !avs.length ? 'nenhuma avaliação' : chave ? `${chave.antes} ${chave.valor}` : r.msg
  const pend = entregasPendentes(state, id)
  const aulas = horarios(state, id)
  return (
    <section className="dc-secao" aria-labelledby={tituloId}>
      <h2 id={tituloId}>Neste semestre</h2>
      <ul className="dc-atalhos">
        <li><Link className="dc-atalho" to={`/notas?m=${encodeURIComponent(id)}`}>
          <span className="t-eyebrow">Notas</span>{' '}<span className="dc-atalho-valor">{notas}</span><Icon nome="seta-dir" className="dc-seta" />
        </Link></li>
        <li><Link className="dc-atalho" to="/entregas">
          <span className="t-eyebrow">Entregas</span>{' '}
          <span className="dc-atalho-valor">{pend === 0 ? 'nada pendente' : `${pend} ${pend === 1 ? 'pendente' : 'pendentes'}`}</span>
          <Icon nome="seta-dir" className="dc-seta" />
        </Link></li>
        <li><Link className="dc-atalho" to="/semana">
          <span className="t-eyebrow">Aulas</span>{' '}
          <span className="dc-atalho-valor">
            {aulas.length ? aulas.map((a, i) => <span key={a} className="dc-aula num">{i > 0 && <span className="sr-only">, </span>}{a}</span>) : 'nenhuma aula na grade'}
          </span>
          <Icon nome="seta-dir" className="dc-seta" />
        </Link></li>
      </ul>
    </section>
  )
}

const RESULTADO: Record<Resultado, { rotulo: string; tom: 'ok' | 'bad' | 'neutro' }> = {
  aprovado: { rotulo: 'Aprovado', tom: 'ok' }, reprovado: { rotulo: 'Reprovado', tom: 'bad' }, trancado: { rotulo: 'Trancado', tom: 'neutro' },
}

function Tentativas({ id, tituloId }: { id: string; tituloId: string }) {
  const { state } = useStore()
  const h = historicoDaMateria(state, id)
  if (!h.length) return null
  return (
    <section className="dc-secao" aria-labelledby={tituloId}>
      <h2 id={tituloId}>Tentativas anteriores</h2>
      <ul className="dc-tentativas">
        {h.map(({ semestre, cursada }) => (
          <li key={semestre.id}>
            <span className="num dc-tent-sem">{semestre.rotulo}</span>
            <Pill tom={RESULTADO[cursada.resultado].tom}>{RESULTADO[cursada.resultado].rotulo}</Pill>
            <span className="num dc-tent-nota">{cursada.notaFinal === null ? 'sem nota' : `nota ${fmt(cursada.notaFinal)}`}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
