import { useState, type DragEvent, type FormEvent, type ReactNode } from 'react'
import { entregasAtivas, textoPeso } from '@/domain/selectors'
import type { Entrega, TipoEntrega } from '@/domain/types'
import { diaMes } from '@/lib/datas'
import { useHoje } from '@/lib/useHoje'
import { materiasCursando, useStore } from '@/store/store'
import { confirmarExclusao, sucesso } from '@/ui/feedback'
import { Icon } from '@/ui/Icon'
import { corDaMateria, MateriaDot } from '@/ui/MateriaDot'
import { Modal } from '@/ui/Modal'
import { PageHeader } from '@/ui/Page'
import { adicionar, idNovo, mover, remover } from './actions'
import {
  COLUNAS, colunaDe, estaAtrasada, filtrar, pendentes, porColuna, RASCUNHO_VAZIO, sigla, textoPendentes, textoRelativo, TIPOS, tom, validar,
  type Coluna, type FiltroTipo,
} from './domain'
import { NovaEntrega } from './NovaEntrega'

const FILTROS: FiltroTipo[] = ['Todos', ...TIPOS]
const ROTULO = Object.fromEntries(COLUNAS.map((c) => [c.id, c.rotulo])) as Record<Coluna, string>
const Icone = ({ d }: { d: string }) => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)

/** Adicionar rápido, no rodapé da lista (como o "Adicionar um cartão" do Trello). */
function NovoCartao({ coluna, materiaPadrao, onFechar }: { coluna: Coluna; materiaPadrao: string; onFechar: () => void }) {
  const { state, update } = useStore()
  const hoje = useHoje()
  const materias = materiasCursando(state)
  const [titulo, setTitulo] = useState('')
  const [materiaId, setMateriaId] = useState(materias.includes(materiaPadrao) ? materiaPadrao : (materias[0] ?? ''))
  const [tipo, setTipo] = useState<TipoEntrega>('Lista')
  const [data, setData] = useState(hoje)
  const [erro, setErro] = useState('')

  const salvar = (ev: FormEvent) => {
    ev.preventDefault()
    const r = { ...RASCUNHO_VAZIO, titulo, materiaId, tipo, data }
    const e = validar(r)
    const msg = e.titulo ?? e.materiaId ?? e.data
    if (msg) { setErro(msg); return }
    const id = idNovo('e', state.entregas.map((x) => x.id))
    update((s) => mover(id, coluna)(adicionar(r)(s)))
    sucesso(`Cartão "${titulo.trim()}" adicionado.`)
    setTitulo(''); setErro('') // segue aberto para adicionar vários, como no Trello
  }
  return (
    <form className="ent-novo-cartao" noValidate onSubmit={salvar} onKeyDown={(e) => { if (e.key === 'Escape') onFechar() }}>
      <textarea className="input" rows={2} autoFocus aria-label="Título do cartão" placeholder="Insira um título para este cartão…" value={titulo}
        onChange={(e) => { setTitulo(e.target.value); setErro('') }}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit() } }} />
      <div className="ent-novo-linha">
        <select className="input" aria-label="Matéria do cartão" value={materiaId} onChange={(e) => setMateriaId(e.target.value)}>
          {materias.length === 0 && <option value="">Sem matéria</option>}
          {materias.map((m) => <option key={m} value={m}>{sigla(m)}</option>)}
        </select>
        <select className="input" aria-label="Tipo do cartão" value={tipo} onChange={(e) => setTipo(e.target.value as TipoEntrega)}>
          {TIPOS.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <input className="input" type="date" aria-label="Data do cartão" value={data} onChange={(e) => setData(e.target.value)} />
      </div>
      {erro && <p className="ent-erro" role="alert">{erro}</p>}
      <div className="ent-novo-botoes">
        <button type="submit" className="btn btn--primary">Adicionar cartão</button>
        <button type="button" className="btn btn--ghost btn--icon" aria-label="Cancelar" title="Cancelar" onClick={onFechar}><Icon nome="fechar" /></button>
      </div>
    </form>
  )
}

/** Visão principal: quadro estilo Trello (A fazer / Em andamento / Entregue). Arraste cartões; clique para abrir. */
export function VisaoQuadro({ seg }: { seg: ReactNode }) {
  const { state, update } = useStore()
  const [tipo, setTipo] = useState<FiltroTipo>('Todos')
  const [materiaId, setMateriaId] = useState('')
  const [aberto, setAberto] = useState<string | 'novo' | null>(null)
  const [adicionando, setAdicionando] = useState<Coluna | null>(null)
  const [arrastando, setArrastando] = useState<string | null>(null)
  const [pos, setPos] = useState<{ col: Coluna; antes: string | null } | null>(null)
  const ref = useHoje()
  const ativas = entregasAtivas(state)
  const colunas = porColuna(filtrar(ativas, tipo, materiaId))
  const atual = aberto && aberto !== 'novo' ? ativas.find((e) => e.id === aberto) : undefined

  const moverPara = (e: Entrega, c: Coluna, antes: string | null = null) => {
    if (colunaDe(e) !== c) sucesso(c === 'entregue' ? `"${e.titulo}" marcada como entregue.` : `"${e.titulo}" movida para ${ROTULO[c]}.`)
    update(mover(e.id, c, antes))
  }
  const excluir = async (e: Entrega) => {
    const ok = await confirmarExclusao(`Excluir "${e.titulo}"?`,
      e.valeNota ? 'A entrega some do quadro e do calendário. A avaliação e a nota em Notas continuam.' : 'A entrega some do quadro e do calendário. Não dá para desfazer.')
    if (!ok) return
    setAberto(null)
    update(remover(e.id))
    sucesso(`"${e.titulo}" excluída.`)
  }
  const sobreCartao = (ev: DragEvent<HTMLLIElement>, col: Coluna, ids: string[], i: number) => {
    if (!arrastando) return
    ev.preventDefault(); ev.stopPropagation()
    const r = ev.currentTarget.getBoundingClientRect()
    setPos({ col, antes: ev.clientY < r.top + r.height / 2 ? ids[i] : (ids[i + 1] ?? null) })
  }
  const soltar = (ev: DragEvent) => {
    ev.preventDefault()
    const e = ativas.find((x) => x.id === (ev.dataTransfer.getData('text/plain') || arrastando))
    const p = pos
    setArrastando(null); setPos(null)
    if (e && p) moverPara(e, p.col, p.antes === e.id ? null : p.antes)
  }

  return (
    <>
      <PageHeader olho={`${state.semestre.rotulo} · quadro`}
        titulo={<>Entregas e provas <span className="ent-h1-sub">{textoPendentes(pendentes(ativas))}</span></>}
        visoes={seg} acao={<button type="button" className="btn btn--primary" onClick={() => setAberto('novo')}>+ Nova entrega</button>}
        barra={
          <div className="ent-filtros">
            <div role="group" aria-label="Filtrar por tipo" className="ent-chips">
              {FILTROS.map((t) => (
                <button key={t} type="button" className="ent-filtro" aria-pressed={t === tipo} onClick={() => setTipo(t)}>
                  {t === 'Todos' ? t : `${t}s`}
                </button>
              ))}
            </div>
            <label className="ent-materia">Matéria
              <select className="input" aria-label="Filtrar por matéria" value={materiaId} onChange={(e) => setMateriaId(e.target.value)}>
                <option value="">Todas</option>
                {materiasCursando(state).map((m) => <option key={m} value={m}>{sigla(m)}</option>)}
              </select>
            </label>
          </div>
        } />
      <div className="ent-quadro anim-visao">
        {colunas.map((c) => {
          const ids = c.itens.map((e) => e.id)
          const marca = arrastando && pos?.col === c.id ? pos.antes : undefined // undefined = sem marcador nesta coluna
          const marcador = <li key="marca" className="ent-marca" aria-hidden="true" />
          return (
            <section key={c.id} aria-label={c.rotulo} className={`ent-col${marca !== undefined ? ' ent-col--alvo' : ''}`}
              onDragOver={(ev) => { if (arrastando) { ev.preventDefault(); setPos({ col: c.id, antes: null }) } }}
              onDragLeave={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget as Node)) setPos(null) }}
              onDrop={soltar}>
              <h2>{c.rotulo} <span>{c.itens.length}</span></h2>
              <ul className="ent-cards anim-lista">
                {c.itens.flatMap((e, i) => {
                  const atrasada = estaAtrasada(e, ref)
                  const feito = e.entregue
                  const card = (
                    <li key={e.id} className={`ent-card elevavel${arrastando === e.id ? ' ent-card--arrastando' : ''}`}
                      draggable onDragStart={(ev) => { ev.dataTransfer.setData('text/plain', e.id); ev.dataTransfer.effectAllowed = 'move'; setArrastando(e.id) }}
                      onDragEnd={() => { setArrastando(null); setPos(null) }}
                      onDragOver={(ev) => sobreCartao(ev, c.id, ids, i)}>
                      <button type="button" className="ent-card-corpo" aria-label={`Editar ${e.titulo}`} onClick={() => setAberto(e.id)}>
                        <span className={`tag ent-etiqueta ent-etiqueta--${tom(e.tipo)}`}>{e.tipo}</span>
                        <span className="ent-card-titulo">{e.titulo}</span>
                        <span className="ent-selos">
                          <span className="ent-selo ent-selo--materia"><MateriaDot cor={corDaMateria(state, e.materiaId)} />{sigla(e.materiaId)}</span>
                          <span className={`ent-selo ${feito ? 'ent-selo--ok' : atrasada ? 'ent-selo--atrasada' : ''}`} title={textoRelativo(e, ref)}>
                            {feito ? <Icon nome="check" tamanho={13} className="anim-check" /> : <Icone d="M12 6v6l4 2M12 3a9 9 0 100 18 9 9 0 000-18z" />}
                            {diaMes(e.data)}{e.hora && ` ${e.hora}`}
                            <span className="sr-only"> — {textoRelativo(e, ref)}</span>
                          </span>
                          {e.valeNota && <span className="ent-selo"><Icone d="M5 20V11M11 20V5M17 20v-6" />{textoPeso(e, state.notas).replace(/^.*?(\d+%).*$/, '$1')}<span className="sr-only"> {textoPeso(e, state.notas)}</span></span>}
                          {e.observacao && <span className="ent-selo" title={e.observacao}><Icone d="M4 6h16M4 12h16M4 18h10" /><span className="sr-only">Tem observação</span></span>}
                        </span>
                      </button>
                    </li>
                  )
                  return marca === e.id ? [marcador, card] : [card]
                })}
                {marca === null && marcador}
              </ul>
              {c.itens.length === 0 && marca === undefined && (
                <p className="ent-col-vazio">{ativas.length ? 'Nada aqui. Arraste um cartão para esta lista.' : 'Nenhuma entrega ainda.'}</p>
              )}
              {c.id !== 'entregue' && (adicionando === c.id
                ? <NovoCartao coluna={c.id} materiaPadrao={materiaId} onFechar={() => setAdicionando(null)} />
                : <button type="button" className="ent-add" onClick={() => setAdicionando(c.id)}>+ Adicionar um cartão<span className="sr-only"> em {c.rotulo}</span></button>)}
            </section>
          )
        })}
      </div>
      {aberto && (aberto === 'novo' || atual) && (
        <Modal titulo={atual ? 'Editar entrega' : 'Nova entrega'} onFechar={() => setAberto(null)}>
          <NovaEntrega entrega={atual} onSalvo={() => setAberto(null)} onCancelar={() => setAberto(null)} />
          {atual && (
            <div className="ent-detalhe">
              <label className="field">Mover para
                <select className="input" aria-label={`Mover ${atual.titulo} para`} value={colunaDe(atual)} onChange={(ev) => moverPara(atual, ev.target.value as Coluna)}>
                  {COLUNAS.map((x) => <option key={x.id} value={x.id}>{x.rotulo}</option>)}
                </select>
              </label>
              <button type="button" className="btn btn--danger" onClick={() => excluir(atual)}>Excluir entrega</button>
            </div>
          )}
        </Modal>
      )}
    </>
  )
}
