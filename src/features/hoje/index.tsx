// Pergunta: "O que tenho hoje e o que está pegando fogo?" · Ação principal: resolver o item (marcar entregue, lançar nota, registrar falta).
import { useEffect, useState, type MouseEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import type { Entrega } from '@/domain/types'
import { useStore } from '@/store/store'
import { entregasAtivas, materiasCursando, siglaMateria, textoPeso } from '@/domain/selectors'
import { frequencia, registrarFalta } from '@/domain/disciplinas'
import { atrasadas } from '@/features/entregas/domain'
import { hhmm } from '@/features/semana/domain'
import { relativo, toISO } from '@/lib/datas'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { toast } from '@/ui/feedback'
import { Icon } from '@/ui/Icon'
import { MateriaDot, corDaMateria } from '@/ui/MateriaDot'
import { Page } from '@/ui/Page'
import { Tag } from '@/ui/Pill'
import { Meter } from '@/ui/Progress'
import { cx } from '@/ui/cx'
import { concluir, restaurarEntrega } from './actions'
import {
  agendaDeHoje, aguardandoNotaHoje, diaRelativo, fraseDoDia, olhoDoDia, precisaDe, proximaEntrega, proximos7Dias, quando, quandoFrase,
  rotuloEntrega, suasMaterias, temAvaliacao, textoFaltas, type ItemDia,
} from './domain'
import { LancarNota } from './LancarNota'
import './hoje.css'

const SAIDA_MS = 420 // = --d-3: o check se desenha e a linha sai antes de o item deixar a lista
const semMovimento = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Relógio da tela: a marca "agora" e a frase do herói andam sozinhas. */
function useAgora() {
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])
  return agora
}

const TOM_METER = { ok: 'ok', warn: 'warn', bad: 'danger', neutro: undefined } as const

export default function Hoje() {
  const { state, update } = useStore()
  const navigate = useNavigate()
  const agora = useAgora()
  const hoje = toISO(agora)
  const [saindo, setSaindo] = useState<ReadonlySet<string>>(new Set())
  const [faltou, setFaltou] = useState<ReadonlySet<string>>(new Set()) // aulas com falta registrada nesta visita
  const [lancando, setLancando] = useState<Entrega | null>(null)

  const cursando = materiasCursando(state).length > 0
  const cor = (id: string) => corDaMateria(state, id)

  // ---- ações ----
  const concluirEntrega = (e: Entrega, ev: MouseEvent<HTMLButtonElement>) => {
    if (saindo.has(e.id)) return
    // para onde o foco vai quando a linha sair: próximo item, anterior, título da seção, título da seção seguinte
    const li = ev.currentTarget.closest('li')
    const sec = li?.closest('section')
    const candidatos = [li?.nextElementSibling, li?.previousElementSibling].map((x) => x?.querySelector<HTMLElement>('button, a'))
      .concat(sec?.querySelector<HTMLElement>('h2'), sec?.nextElementSibling?.querySelector<HTMLElement>('h2'))
    setSaindo((s) => new Set(s).add(e.id))
    setTimeout(() => {
      flushSync(() => {
        update(concluir(e.id))
        setSaindo((s) => { const n = new Set(s); n.delete(e.id); return n })
      })
      if (!document.activeElement || document.activeElement === document.body) candidatos.find((c) => c?.isConnected)?.focus()
      toast(`${rotuloEntrega(state, e)} entregue.`, { acao: { rotulo: 'Desfazer', aoClicar: () => update(restaurarEntrega(e)) } })
    }, semMovimento() ? 0 : SAIDA_MS)
  }

  const alternarFalta = (aulaId: string, materiaId: string) => {
    const desfazer = faltou.has(aulaId)
    const delta = desfazer ? -1 : 1
    update(registrarFalta(materiaId, delta))
    setFaltou((s) => { const n = new Set(s); if (desfazer) n.delete(aulaId); else n.add(aulaId); return n })
    if (desfazer) return
    const f = frequencia(registrarFalta(materiaId, 1)(state), materiaId)
    toast(`Falta registrada em ${rotuloMat(materiaId)}: ${textoFaltas(f)}.`, {
      acao: { rotulo: 'Desfazer', aoClicar: () => { update(registrarFalta(materiaId, -1)); setFaltou((s) => { const n = new Set(s); n.delete(aulaId); return n }) } },
    })
  }
  const rotuloMat = (id: string) => siglaMateria(state, id)

  const lancar = (e: Entrega) => {
    if (temAvaliacao(state, e)) { setLancando(e); return }
    // sem avaliação vinculada não há onde gravar aqui: marca a prova como feita e leva a Notas
    update(concluir(e.id))
    toast(`${rotuloEntrega(state, e)} marcada como feita. Lance a nota em Notas.`)
    navigate('/notas')
  }

  // ---- peças ----
  const check = (e: Entrega, contexto: string) => (
    <button type="button" className="hoje-check" aria-label={`Marcar como entregue: ${rotuloEntrega(state, e)}, ${contexto}`}
      title="Marcar como entregue" onClick={(ev) => concluirEntrega(e, ev)}>
      <span className="hoje-check-caixa">{saindo.has(e.id) && <Icon nome="check" tamanho={16} className="anim-check" />}</span>
    </button>
  )
  const acaoDe = (e: Entrega, contexto: string) =>
    (e.tipo === 'Prova' ? <span className="hoje-check-vago" aria-hidden="true" /> : check(e, contexto))
  const titulo = (materiaId: string, texto: ReactNode, extra?: ReactNode, ponto = true) => (
    <p className="hoje-titulo">{ponto && <MateriaDot cor={cor(materiaId)} />}<span className="hoje-sigla">{rotuloMat(materiaId)}</span>{' '}
      <span className="hoje-nome">{texto}</span>{extra && <>{' '}{extra}</>}</p>
  )
  // na linha do tempo o ponto da matéria fica no trilho
  const marco = (materiaId: string) => <span className="hoje-tl-marco"><MateriaDot cor={cor(materiaId)} /></span>
  const classeLinha = (e: Entrega) => cx('hoje-linha', saindo.has(e.id) && 'hoje-linha--saindo')

  // ---- dados ----
  const atras = atrasadas(entregasAtivas(state), hoje)
  const { itens, agoraEm } = agendaDeHoje(state, agora)
  const proximos = proximos7Dias(state, hoje)
  const aguardando = aguardandoNotaHoje(state, hoje)
  const materias = suasMaterias(state)
  const proxima = proximaEntrega(state, agora)

  const itemAgenda = (i: ItemDia) => {
    if (i.tipo === 'entrega') {
      const e = i.entrega
      const extra = precisaDe(state, e) || textoPeso(e, state.notas)
      return (
        <li key={i.chave} className={cx('hoje-tl-item', i.passou && 'hoje-tl-item--encerrada', saindo.has(e.id) && 'hoje-linha--saindo')}>
          <span className="hoje-tl-hora num">{e.hora || <span title="sem hora">—</span>}</span>
          {marco(e.materiaId)}
          <div className="hoje-tl-corpo">
            {titulo(e.materiaId, e.titulo, undefined, false)}
            <p className="hoje-meta"><Tag>{e.tipo}</Tag>
              <span>{e.hora ? `${e.tipo === 'Prova' ? 'às' : 'até'} ${e.hora}` : 'até o fim do dia'}{extra && <> · {extra}</>}</span></p>
          </div>
          <div className="hoje-tl-acao">{e.tipo !== 'Prova' && check(e, `vence hoje${e.hora ? ` às ${e.hora}` : ''}`)}</div>
        </li>
      )
    }
    const a = i.aula
    const f = frequencia(state, a.materiaId)
    const marcada = faltou.has(a.id)
    return (
      <li key={i.chave} className={cx('hoje-tl-item', `hoje-tl-item--${i.estado}`)}>
        <span className="hoje-tl-hora num">{a.inicio}</span>
        {marco(a.materiaId)}
        <div className="hoje-tl-corpo">
          {titulo(a.materiaId, 'Aula', i.estado !== 'depois' && (
            <span className="hoje-tl-estado t-eyebrow">{i.estado === 'agora' ? 'em andamento' : 'encerrada'}</span>
          ), false)}
          <p className="hoje-meta num">{[`${a.inicio}–${a.fim}`, i.sala, i.professor].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="hoje-tl-acao">
          {i.podeFaltar && <>
            {(f.limite !== null || f.faltas > 0) && <span className={`hoje-faltas hoje-faltas--${f.tom}`}>{textoFaltas(f)}</span>}
            <Button variante="ghost" className="hoje-faltei" aria-pressed={marcada} onClick={() => alternarFalta(a.id, a.materiaId)}
              aria-label={`${marcada ? 'Desfazer falta' : 'Faltei'} na aula de ${rotuloMat(a.materiaId)} das ${a.inicio}`}>
              {marcada ? 'Desfazer falta' : 'Faltei'}
            </Button>
          </>}
        </div>
      </li>
    )
  }

  return (
    <Page className="hoje">
      <header className="heroi hoje-heroi">
        <p className="t-eyebrow hoje-olho">{olhoDoDia(hoje, state.semestre.rotulo)}</p>
        <h1 className="t-display">Hoje</h1>
        <p className="hoje-frase">{fraseDoDia(state, agora)}</p>
      </header>

      {!cursando ? (
        <EmptyState frase="Seu semestre ainda está vazio"
          detalhe="Escolha as matérias que você está cursando: aulas, entregas, notas e faltas aparecem aqui."
          acao={<Link className="btn btn--primary" to="/curso">Escolher matérias</Link>} />
      ) : <>
        {atras.length > 0 && (
          <Secao id="hoje-atrasadas" titulo="Atrasadas" conta={atras.length} className="hoje-secao--atrasadas">
            <ul className="hoje-lista anim-lista">
              {atras.map((e) => (
                <li key={e.id} className={classeLinha(e)}>
                  {check(e, relativo(e.data, hoje))}
                  <div className="hoje-corpo">
                    {titulo(e.materiaId, e.titulo)}
                    <p className="hoje-meta"><span className="hoje-atraso">{relativo(e.data, hoje)}</span></p>
                  </div>
                  <span className="hoje-peso num">{textoPeso(e, state.notas)}</span>
                </li>
              ))}
            </ul>
          </Secao>
        )}

        <Secao id="hoje-agenda" titulo="Agenda de hoje">
          {itens.length === 0 ? (
            <p className="hoje-livre">
              Nada hoje.{proxima ? ` Próxima entrega: ${rotuloEntrega(state, proxima)}, ${quandoFrase(proxima, hoje)}.` : ' Nada marcado para os próximos dias.'}
            </p>
          ) : (
            <ol className="hoje-tl anim-lista">
              {itens.slice(0, agoraEm).map(itemAgenda)}
              <li className="hoje-tl-agora" aria-label={`Agora, ${hhmm(agora)}`}>
                <span className="hoje-tl-hora num">{hhmm(agora)}</span><span className="hoje-tl-marco" aria-hidden="true" />
                <span className="t-eyebrow" aria-hidden="true">agora</span>
              </li>
              {itens.slice(agoraEm).map(itemAgenda)}
            </ol>
          )}
        </Secao>

        <Secao id="hoje-proximos" titulo="Próximos 7 dias" conta={proximos.length || undefined}>
          {proximos.length === 0 ? <p className="hoje-livre">Nada vence nos próximos 7 dias.</p> : (
            <ul className="hoje-lista anim-lista">
              {proximos.map((e) => {
                const precisa = precisaDe(state, e)
                return (
                  <li key={e.id} className={classeLinha(e)}>
                    {acaoDe(e, quando(e, hoje))}
                    <div className="hoje-corpo">
                      {titulo(e.materiaId, e.titulo)}
                      <p className="hoje-meta num">
                        {e.tipo === 'Prova' && <Tag>Prova</Tag>}
                        <span>{quando(e, hoje)}{precisa && <> · <span className="hoje-precisa">{precisa}</span></>}</span>
                      </p>
                    </div>
                    <span className="hoje-peso num">{textoPeso(e, state.notas)}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </Secao>

        {aguardando.length > 0 && (
          <Secao id="hoje-aguardando" titulo="Aguardando nota" conta={aguardando.length}>
            <ul className="hoje-lista anim-lista">
              {aguardando.map((e) => (
                <li key={e.id} className="hoje-linha hoje-linha--sem-check">
                  <div className="hoje-corpo">
                    {titulo(e.materiaId, e.titulo)}
                    <p className="hoje-meta num">foi {diaRelativo(e.data, hoje)}{textoPeso(e, state.notas) && ` · ${textoPeso(e, state.notas)}`}</p>
                  </div>
                  <Button className="hoje-lancar" onClick={() => lancar(e)}
                    aria-label={`Lançar nota de ${rotuloEntrega(state, e)}, prova de ${diaRelativo(e.data, hoje)}`}>Lançar nota</Button>
                </li>
              ))}
            </ul>
          </Secao>
        )}

        <Secao id="hoje-materias" titulo="Suas matérias">
          <ul className="hoje-mats anim-lista">
            {materias.map((m) => (
              <li key={m.id}>
                <Link className="hoje-mat" to={`/disciplinas/${m.id}`}>
                  <span className="hoje-mat-id">
                    <MateriaDot cor={cor(m.id)} /><span className="hoje-sigla">{m.sigla}</span>{' '}
                    <span className="hoje-mat-nome">{m.nome}</span>
                  </span>{' '}
                  <span className={`hoje-mat-msg hoje-tom--${m.tom}`}>{m.mensagem}</span>{' '}
                  <span className="hoje-mat-meter">{m.garantido !== null && <Meter valor={m.garantido} marca={6} tom={TOM_METER[m.tom]} />}</span>
                  <span className={`hoje-faltas hoje-faltas--${m.tomFaltas}`}>{m.faltas}</span>
                  <Icon nome="seta-dir" className="hoje-mat-seta" />
                </Link>
              </li>
            ))}
          </ul>
        </Secao>
      </>}

      {lancando && <LancarNota entrega={lancando} hoje={hoje} onFechar={() => setLancando(null)} />}
    </Page>
  )
}

function Secao({ id, titulo, conta, className, children }:
  { id: string; titulo: string; conta?: number; className?: string; children: ReactNode }) {
  return (
    <section className={cx('hoje-secao', className)} aria-labelledby={id}>
      <h2 id={id} tabIndex={-1} className="hoje-secao-titulo">
        {titulo}{conta !== undefined && <span className="hoje-conta num">{conta}</span>}
      </h2>
      {children}
    </section>
  )
}
