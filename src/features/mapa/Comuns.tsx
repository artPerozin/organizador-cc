import { useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Materia, StatusMateria } from '@/domain/types'
import { estaCursando, materia, siglaMateria } from '@/domain/selectors'
import { useStore } from '@/store/store'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Pill } from '@/ui/Pill'
import { Segmented, type Opcao } from '@/ui/Segmented'
import { nomeNoCurso, tentativas } from '@/features/curso/domain'
import { dependentes, ESTADOS, fraseTrilha, LOOK, vizinho, type Calculo, type Estado, type Ponto, type Relacao } from './domain'

/** Props das duas visões. A seleção vive na página (compartilhada); `painel` = detalhe no desktop (no mobile vira folha). */
export interface VisaoProps {
  sel: Materia
  calc: Calculo
  onSelect: (id: string) => void
  painel: ReactNode
}

export const Glifo = ({ e }: { e: Estado }) => <Icon nome={LOOK[e].glifo} tamanho={14} className="mapa-glifo" />

/** Nome acessível do cartão/nó: sigla primeiro (o que está escrito), nome, estado e a relação com a selecionada (C7). */
export function nomeDoCartao(c: Materia, e: Estado, rel: Relacao | undefined, sel: Materia, nome: string) {
  const r = rel === 'pre' ? `, pré-requisito de ${sel.sigla}` : rel === 'dep' ? `, liberada por ${sel.sigla}` : ''
  return `${c.sigla} · ${nome} — ${LOOK[e].rotulo}${r}`
}

const ESTREITO = '(max-width: 899px)'
const assinar = (aviso: () => void) => {
  const m = window.matchMedia?.(ESTREITO)
  m?.addEventListener('change', aviso)
  return () => m?.removeEventListener('change', aviso)
}
/** Abaixo de 900 px o detalhe vira folha inferior. Sem matchMedia (jsdom) = desktop. */
export const useEstreito = () => useSyncExternalStore(assinar, () => window.matchMedia?.(ESTREITO).matches ?? false)

/** Roving tabindex (C8): a grade é uma parada de Tab; setas andam entre cartões; Enter/Espaço seleciona. */
export function useRoving(selId: string, pos: Record<string, Ponto>) {
  const [foco, setFoco] = useState(selId)
  const [ultimaSel, setUltimaSel] = useState(selId)
  if (ultimaSel !== selId) { setUltimaSel(selId); setFoco(selId) } // seleção mudou pelo painel: a grade volta a ela
  return (id: string) => ({
    id: `mapa-m-${id}`,
    tabIndex: id === foco ? 0 : -1,
    onFocus: () => setFoco(id),
    onKeyDown: (ev: KeyboardEvent) => {
      const prox = vizinho(pos, id, ev.key)
      if (!prox) return
      ev.preventDefault()
      setFoco(prox)
      document.getElementById(`mapa-m-${prox}`)?.focus()
    },
  })
}

/** Legenda com contagem por estado (glifo + texto, nunca só cor); `children` = marcas da visão. */
export function Legenda({ calc, children }: { calc: Calculo; children: ReactNode }) {
  return (
    <div className="mapa-legenda-linha">
      <ul className="mapa-legenda" aria-label="Legenda">
        {ESTADOS.map((e) => (
          <li key={e}><span className={`mapa-sw mapa-st-${e}`}><Glifo e={e} /></span>{LOOK[e].rotulo}<strong className="num">{calc.contagem[e]}</strong></li>
        ))}
      </ul>
      {children}
    </div>
  )
}

/** Interruptor (checkbox com papel de switch), alvo de 44 px. */
export function Chave({ marcado, onChange, children }: { marcado: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="mapa-chave">
      <input type="checkbox" role="switch" checked={marcado} onChange={(ev) => onChange(ev.target.checked)} />
      <span>{children}</span>
    </label>
  )
}

const MARCAR: Opcao<StatusMateria>[] = [
  { valor: 'done', rotulo: 'Cursei' }, { valor: 'doing', rotulo: 'Cursando' }, { valor: 'none', rotulo: 'Não cursei' },
]
/** Ação principal da tela. Sempre sobre o dado real (mesmo durante a simulação). */
export function Marcar({ id, onMarcar }: { id: string; onMarcar: (st: StatusMateria) => void }) {
  const { state } = useStore()
  return <div className="mapa-marcar"><Segmented rotulo="Marcar como" valor={state.status[id] ?? 'none'} opcoes={MARCAR} onChange={onMarcar} /></div>
}

/**
 * Detalhe da selecionada. `lateral` = painel de 340 px (por fase) · `topo` = faixa acima do diagrama (por área) ·
 * `folha` = dentro do Dialog no mobile (Marcar vai para o rodapé da folha). Navegar pelas listas leva o foco ao título.
 */
export function Detalhe({ modo, sel, calc, real, onSelect, onMarcar }: {
  modo: 'lateral' | 'topo' | 'folha'; sel: Materia; calc: Calculo; real: Calculo
  onSelect: (id: string) => void; onMarcar: (st: StatusMateria) => void
}) {
  const { state } = useStore()
  const titulo = useRef<HTMLHeadingElement>(null)
  const e = calc.estado[sel.id]
  const simulado = e !== real.estado[sel.id]
  const cursando = estaCursando(state, sel.id)
  const nome = nomeNoCurso(state, sel.id)
  const historico = tentativas(state, sel.id)
  const temNotas = cursando && (state.notas[sel.id] ?? []).some((a) => a.nota !== null)
  const ir = (id: string) => { onSelect(id); titulo.current?.focus() }

  const lista = (ms: Materia[], vazio: string) => ms.length ? (
    <ul className="mapa-lista">
      {ms.map((m) => {
        const em = calc.estado[m.id]
        return (
          <li key={m.id}>
            <button type="button" className={`mapa-item mapa-st-${em}`} aria-label={`${m.sigla} · ${nomeNoCurso(state, m.id)} — ${LOOK[em].rotulo}`} onClick={() => ir(m.id)}>
              <Glifo e={em} />{m.sigla}
            </button>
          </li>
        )
      })}
    </ul>
  ) : <p className="mapa-vazio">{vazio}</p>

  return (
    <section aria-label="Detalhes da matéria" className={`mapa-det mapa-det--${modo}${modo === 'folha' ? '' : ' card'}`}>
      <div className="mapa-det-info">
        <div className="mapa-det-cab">
          <p className="t-eyebrow mapa-meta">{sel.codigo} · {sel.fase}ª fase · {sel.creditos} créditos</p>
          {modo === 'folha' && <Button variante="ghost" icone="fechar" aria-label="Fechar" data-fechar className="mapa-det-fechar" />}
        </div>
        <h2 ref={titulo} tabIndex={-1} className="mapa-det-tit">{sel.sigla} · {nome}</h2>
        <div className="mapa-det-estado">
          <Pill tom={e}>{LOOK[e].rotulo}{simulado ? ' (simulação)' : ''}</Pill>
          {calc.motivo[sel.id] && <p className="mapa-motivo">{calc.motivo[sel.id]}</p>}
        </div>
        <p className="mapa-trilha">{fraseTrilha(sel.id, state.status)}</p>
        {sel.optativa && cursando && !state.disciplinas[sel.id]?.nome && (
          <Link className="mapa-link" to={`/disciplinas/${sel.id}`}>Dar nome a esta optativa</Link>
        )}
        {historico.length > 0 && (
          <div className="mapa-hist">
            <p className="mapa-hist-ult">{historico[0]}</p>
            {historico.slice(1).map((h) => <p key={h} className="mapa-hist-antes">Antes: {h}</p>)}
          </div>
        )}
      </div>
      {modo !== 'folha' && (
        <div className="mapa-det-marcar">
          <h3 className="t-eyebrow">Marcar como</h3>
          <Marcar id={sel.id} onMarcar={onMarcar} />
        </div>
      )}
      {temNotas && (
        <p className="mapa-dica">
          Terminou {siglaMateria(state, sel.id)}? Para guardar as notas no histórico, <Link className="mapa-link" to="/ajustes">encerre o semestre em Ajustes</Link>.
        </p>
      )}
      <div className="mapa-det-rel">
        <h3 className="t-eyebrow">{modo === 'topo' ? 'Requer' : 'Pré-requisitos'}</h3>
        {lista(sel.preReqs.map((p) => materia(p)).filter((m): m is Materia => !!m), 'Nenhum')}
      </div>
      <div className="mapa-det-rel">
        <h3 className="t-eyebrow">Libera</h3>
        {lista(dependentes(sel.id), 'Não é pré-requisito de nenhuma')}
      </div>
    </section>
  )
}
