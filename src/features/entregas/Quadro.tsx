import { useId, useState, type DragEvent, type FormEvent } from 'react'
import type { Entrega, TipoEntrega } from '@/domain/types'
import { materiasCursando, siglaMateria, textoPeso } from '@/domain/selectors'
import { novoId } from '@/lib/id'
import { useHoje } from '@/lib/useHoje'
import { useStore } from '@/store/store'
import { Button } from '@/ui/Button'
import { cx } from '@/ui/cx'
import { sucesso } from '@/ui/feedback'
import { Icon } from '@/ui/Icon'
import { corDaMateria, MateriaDot } from '@/ui/MateriaDot'
import { adicionar, mover } from './actions'
import {
  atrasadas, colunaDe, dataCompleta, estadoDe, LIMITE_ENTREGUES, linkNotas, porColuna, rascunhoNovo, rotulo, ROTULO_COLUNA,
  textoAtrasadas, textoRelativo, TIPOS, validar, type Coluna, type Rascunho,
} from './domain'
import { GlifoEstado } from './GlifoEstado'
import { useAcoesEntrega } from './useAcoes'

const VAZIO: Record<Coluna, string> = { fazer: 'Nada a fazer.', fazendo: 'Nada em andamento.', entregue: 'Nada entregue ainda.' }

/** Círculo de concluir (ou reabrir, se já entregue). Também usado no painel do calendário. */
export function BotaoConcluir({ e }: { e: Entrega }) {
  const { state } = useStore()
  const { concluir, moverPara } = useAcoesEntrega()
  const nome = rotulo(state, e)
  const rot = e.entregue ? `Reabrir ${nome}` : `Concluir ${nome}`
  return (
    <button type="button" className={cx('ent-concluir', e.entregue && 'ent-concluir--feito')} aria-label={rot} title={rot}
      onClick={() => (e.entregue ? moverPara(e, 'fazer') : concluir(e))}>
      <span className="ent-circ">{e.entregue && <Icon nome="check" tamanho={14} className="anim-check" />}</span>
    </button>
  )
}

/** Cartão: ponto + sigla, tipo (Tag), título, prazo relativo em destaque, data completa e peso. O nome acessível junta tudo, com vírgulas. */
function Cartao({ e, arrastando, onAbrir, onArrastar }:
  { e: Entrega; arrastando: boolean; onAbrir: (id: string) => void; onArrastar: (id: string | null) => void }) {
  const { state } = useStore()
  const ref = useHoje()
  const { moverPara } = useAcoesEntrega()
  const est = estadoDe(e, ref)
  const nome = rotulo(state, e)
  const peso = textoPeso(e, state.notas)
  const data = `${dataCompleta(e, ref)}${peso && ` · ${peso}`}`
  return (
    <li className={cx('ent-card elevavel', arrastando && 'inclinado')} draggable
      onDragStart={(ev) => { ev.dataTransfer.setData('text/plain', e.id); ev.dataTransfer.effectAllowed = 'move'; onArrastar(e.id) }}
      onDragEnd={() => onArrastar(null)}>
      <div className="ent-card-lado">
        <BotaoConcluir e={e} />
        {colunaDe(e) === 'fazer' && (
          <Button variante="ghost" icone="seta-dir" className="ent-card-avancar" aria-label={`Mover ${nome} para Em andamento`}
            onClick={() => moverPara(e, 'fazendo')} />
        )}
      </div>
      <button type="button" className="ent-card-corpo" aria-label={[nome, e.tipo, textoRelativo(e, ref), data].join(', ')} onClick={() => onAbrir(e.id)}>
        <span className="ent-card-topo">
          <span className="ent-card-mat"><MateriaDot cor={corDaMateria(state, e.materiaId)} />{siglaMateria(state, e.materiaId)}</span>
          <span className="tag">{e.tipo}</span>
        </span>
        <span className="ent-card-titulo">{e.titulo}</span>
        <span className={`ent-prazo ent-prazo--${est}`}><GlifoEstado estado={est} />{textoRelativo(e, ref)}</span>
        <span className="ent-card-data">{data}</span>
      </button>
      {est === 'aguardando' && (
        <a className="btn btn--ghost ent-card-nota" href={linkNotas(e.materiaId)}>Lançar nota{' '}<span className="sr-only">de {nome}</span></a>
      )}
    </li>
  )
}

/** Criação rápida no rodapé da coluna (como o "Adicionar um cartão" do Trello). Prazo padrão: daqui a 7 dias. */
function NovoCartao({ coluna, materiaPadrao, onFechar }: { coluna: Coluna; materiaPadrao: string; onFechar: () => void }) {
  const { state, update } = useStore()
  const ref = useHoje()
  const uid = useId()
  const materias = materiasCursando(state)
  const [r, setR] = useState<Rascunho>(() => rascunhoNovo(ref, { materiaId: materias.includes(materiaPadrao) ? materiaPadrao : materias[0] }))
  const [erros, setErros] = useState<ReturnType<typeof validar>>({})
  const mudar = (p: Partial<Rascunho>) => { setR((x) => ({ ...x, ...p })); setErros({}) }

  const salvar = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    const e = validar(r)
    setErros(e)
    if (e.titulo || e.data) { ev.currentTarget.querySelector<HTMLElement>(e.titulo ? 'textarea' : 'input')?.focus(); return }
    const id = novoId()
    update((s) => mover(id, coluna)(adicionar(r, id)(s)))
    sucesso(`“${r.titulo.trim()} · ${siglaMateria(state, r.materiaId)}” em ${ROTULO_COLUNA[coluna]}.`)
    mudar({ titulo: '' }) // segue aberto para adicionar várias
  }
  const erro = (k: 'titulo' | 'data') => erros[k] && <p id={`${uid}-${k}`} className="field-erro"><Icon nome="alerta" tamanho={16} />{erros[k]}</p>
  const inv = (k: 'titulo' | 'data') => (erros[k] ? { 'aria-invalid': true, 'aria-describedby': `${uid}-${k}` } : {})
  return (
    <form className="ent-novo" noValidate onSubmit={salvar} onKeyDown={(e) => { if (e.key === 'Escape') onFechar() }}>
      <textarea className="input" rows={2} autoFocus aria-label="Título da entrega" placeholder="Título, ex.: Lista 7" value={r.titulo}
        onChange={(e) => mudar({ titulo: e.target.value })} {...inv('titulo')}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit() } }} />
      {erro('titulo')}
      <div className="ent-novo-linha">
        <select className="input" aria-label="Matéria da entrega" value={r.materiaId} onChange={(e) => mudar({ materiaId: e.target.value })}>
          {materias.map((m) => <option key={m} value={m}>{siglaMateria(state, m)}</option>)}
        </select>
        <select className="input" aria-label="Tipo da entrega" value={r.tipo} onChange={(e) => mudar({ tipo: e.target.value as TipoEntrega })}>
          {TIPOS.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <input className="input" type="date" aria-label="Prazo da entrega" value={r.data} onChange={(e) => mudar({ data: e.target.value })} {...inv('data')} />
      </div>
      {erro('data')}
      <div className="ent-novo-botoes">
        <Button variante="primary" type="submit">Adicionar entrega</Button>
        <Button variante="ghost" icone="fechar" aria-label="Fechar criação rápida" onClick={onFechar} />
      </div>
    </form>
  )
}

/** Quadro A fazer / Em andamento / Entregue: sempre por prazo; arrastar entre colunas, ou os botões do cartão e "Mover para" no diálogo. */
export function Quadro({ entregas, materiaPadrao, onAbrir }: { entregas: Entrega[]; materiaPadrao: string; onAbrir: (id: string) => void }) {
  const ref = useHoje()
  const { moverPara } = useAcoesEntrega()
  const [adicionando, setAdicionando] = useState<Coluna | null>(null)
  const [arrastando, setArrastando] = useState<string | null>(null)
  const [alvo, setAlvo] = useState<Coluna | null>(null)
  const [verTodas, setVerTodas] = useState(false)
  const nAtrasadas = atrasadas(entregas, ref).length

  const soltar = (ev: DragEvent, c: Coluna) => {
    ev.preventDefault()
    const e = entregas.find((x) => x.id === (ev.dataTransfer.getData('text/plain') || arrastando))
    setArrastando(null); setAlvo(null)
    if (e) moverPara(e, c)
  }

  return (
    <div className="ent-quadro">
      {porColuna(entregas).map((c) => {
        const itens = c.id === 'entregue' && !verTodas ? c.itens.slice(0, LIMITE_ENTREGUES) : c.itens
        return (
          <section key={c.id} aria-label={c.rotulo} className={cx('ent-col', arrastando && alvo === c.id && 'ent-col--alvo')}
            onDragOver={(ev) => { if (arrastando) { ev.preventDefault(); setAlvo(c.id) } }}
            onDragLeave={(ev) => { if (!(ev.relatedTarget instanceof Node && ev.currentTarget.contains(ev.relatedTarget))) setAlvo(null) }}
            onDrop={(ev) => soltar(ev, c.id)}>
            <h2 className="ent-col-titulo">{c.rotulo} <span className="ent-conta">{c.itens.length}</span></h2>
            {c.id === 'fazer' && nAtrasadas > 0 && (
              <p className="ent-faixa"><Icon nome="alerta" tamanho={16} />{textoAtrasadas(nAtrasadas)}</p>
            )}
            <ul className="ent-cards anim-lista">
              {itens.map((e) => (
                <Cartao key={e.id} e={e} arrastando={arrastando === e.id} onAbrir={onAbrir}
                  onArrastar={(id) => { setArrastando(id); if (!id) setAlvo(null) }} />
              ))}
            </ul>
            {c.itens.length === 0 && <p className="ent-col-vazio">{VAZIO[c.id]}</p>}
            {c.id === 'entregue' && c.itens.length > LIMITE_ENTREGUES && (
              <button type="button" className="ent-add" aria-expanded={verTodas} onClick={() => setVerTodas(!verTodas)}>
                {verTodas ? `Mostrar só as ${LIMITE_ENTREGUES} mais recentes` : `Ver todas (${c.itens.length})`}
              </button>
            )}
            {c.id !== 'entregue' && (adicionando === c.id
              ? <NovoCartao coluna={c.id} materiaPadrao={materiaPadrao} onFechar={() => setAdicionando(null)} />
              : <button type="button" className="ent-add" onClick={() => setAdicionando(c.id)}>
                  <Icon nome="adicionar" tamanho={16} />Adicionar entrega{' '}<span className="sr-only">em {c.rotulo}</span>
                </button>)}
          </section>
        )
      })}
    </div>
  )
}
