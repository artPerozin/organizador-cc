// Visão A (Notas-A): abas por matéria, tabela de avaliações e resumo. RF-N1, N2, N3, N5.
import { confirmarExclusao } from '@/ui/feedback'
import { useId, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useStore } from '@/store/store'
import { materia } from '@/domain/selectors'
import { Icon } from '@/ui/Icon'
import { Pill } from '@/ui/Pill'
import { adicionarAvaliacao, lancarNota, mudarPeso, removerAvaliacao } from './actions'
import { calc, fmt, fmtNum, lerNota, lerPeso, pontos, ROTULO_TOM } from './domain'
import { CampoNumero } from './CampoNumero'
import { Barra } from './Barra'

export function Tabela({ ids, atual, onTab, focarNovo }:
  { ids: string[]; atual: string; onTab: (id: string) => void; focarNovo: boolean }) {
  const { state, update } = useStore()
  const m = materia(atual)
  const sigla = m?.sigla ?? atual
  const avs = state.notas[atual] ?? []
  const r = calc(avs)
  const h2 = useId()

  const tecla = (e: KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    const prox = ids[(i + d + ids.length) % ids.length]
    onTab(prox)
    document.getElementById(`nt-tab-${prox}`)?.focus()
  }

  return (
    <>
      <div role="tablist" aria-label="Matérias" className="nt-tabs">
        {ids.map((id, i) => (
          <button key={id} id={`nt-tab-${id}`} type="button" role="tab" className="nt-tab" aria-selected={id === atual}
            aria-controls="nt-painel" tabIndex={id === atual ? 0 : -1} onClick={() => onTab(id)} onKeyDown={(e) => tecla(e, i)}>
            {materia(id)?.sigla ?? id}
          </button>
        ))}
      </div>
      <div id="nt-painel" role="tabpanel" aria-labelledby={`nt-tab-${atual}`} className="row">
        <section aria-label="Avaliações" className="card nt-avals">
          <h2 id={h2}>{sigla} · {m?.nome}</h2>
          {avs.length === 0 ? (
            <p className="nt-vazio">Nenhuma avaliação em {sigla} ainda. Adicione a primeira abaixo.</p>
          ) : (
            <div className="nt-rolagem">
              <table className="nt-tabela" aria-labelledby={h2}>
                <thead><tr>
                  <th>Avaliação</th><th>Peso (%)</th><th>Nota (0–10)</th><th>Pontos na média</th><th>Situação</th>
                  <th><span className="sr-only">Remover</span></th>
                </tr></thead>
                <tbody>
                  {avs.map((a) => {
                    const p = pontos(a)
                    return (
                      <tr key={a.id}>
                        <td className="nt-nome">{a.nome}</td>
                        <td><CampoNumero rotulo={`Peso de ${a.nome}`} className="nt-in-peso" valor={a.peso} ler={lerPeso}
                          onValido={(v) => update(mudarPeso(atual, a.id, v ?? 0))} /></td>
                        <td><CampoNumero rotulo={`Nota de ${a.nome}`} className="nt-in-nota" placeholder="—" valor={a.nota} ler={lerNota}
                          onValido={(v) => update(lancarNota(atual, a.id, v))} /></td>
                        <td className="nt-num">{p === null ? '—' : fmt(p)}</td>
                        <td className={a.nota === null ? 'nt-st' : 'nt-st nt-st--ok'}>{a.nota === null ? 'pendente' : 'lançada'}</td>
                        <td><button type="button" className="nt-remover" aria-label={`Remover ${a.nome}`}
                          onClick={async () => {
                            const vinc = state.entregas.filter((e) => e.avaliacaoId === a.id).length
                            if ((a.nota !== null || vinc > 0) && !(await confirmarExclusao(`Remover "${a.nome}"?`,
                              `${a.nota !== null ? 'A nota lançada será perdida. ' : ''}${vinc ? `${vinc} entrega(s) deixarão de valer nota.` : ''}`.trim()))) return
                            update(removerAvaliacao(atual, a.id))
                          }}><Icon nome="excluir" tamanho={18} /></button></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          <NovaAvaliacao key={atual} materiaId={atual} autoFocus={focarNovo} />
          {avs.length > 0 && r.tw !== 100 && <p className="nt-aviso" role="status">Os pesos somam {fmtNum(r.tw)}% — ajuste para 100%.</p>}
        </section>
        <aside aria-label="Resumo" className="nt-lado">
          <section className="card">
            <div className="nt-topo"><h2>Resumo</h2>{avs.length > 0 && <Pill tom={r.tom}>{ROTULO_TOM[r.tom]}</Pill>}</div>
            {avs.length === 0 ? <p className="nt-vazio nt-msg">Adicione avaliações para ver o resumo.</p> : <>
              <div className="nt-metricas">
                <div><div className="nt-rot">Média até agora</div><div className="nt-valor">{r.media === null ? '—' : fmt(r.media)}</div><div className="nt-rot">em {fmtNum(r.lw)}% do peso</div></div>
                <div><div className="nt-rot">Pontos garantidos</div><div className="nt-valor">{fmt(r.g)}</div><div className="nt-rot">de 10</div></div>
              </div>
              <Barra g={r.g} />
              <p className="nt-msg">{r.msg}</p>
            </>}
          </section>
          <section className="card nt-regra">
            <h2>Regra de aprovação</h2>
            <p>Média ≥ 6,0 e frequência ≥ 75%.</p>
          </section>
        </aside>
      </div>
    </>
  )
}

function NovaAvaliacao({ materiaId, autoFocus }: { materiaId: string; autoFocus: boolean }) {
  const { update } = useStore()
  const [nome, setNome] = useState('')
  const [peso, setPeso] = useState('')
  const [erro, setErro] = useState('')
  const erroId = useId()
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    const p = lerPeso(peso)
    if (!nome.trim()) return setErro('Digite o nome da avaliação.')
    if (!p.ok) return setErro(p.erro)
    update(adicionarAvaliacao(materiaId, nome.trim(), p.valor ?? 0))
    setNome(''); setPeso(''); setErro('')
  }
  const desc = erro ? erroId : undefined
  return (
    <form className="nt-novo" onSubmit={enviar} noValidate>
      <label className="field nt-novo-nome">Nova avaliação
        <input className="input" placeholder="Ex.: Seminário" value={nome} autoFocus={autoFocus} aria-describedby={desc}
          onChange={(e) => { setNome(e.target.value); setErro('') }} />
      </label>
      <label className="field nt-novo-peso">Peso (%)
        <input className="input" type="text" inputMode="decimal" value={peso} aria-describedby={desc}
          onChange={(e) => { setPeso(e.target.value); setErro('') }} />
      </label>
      <button type="submit" className="btn btn--primary">Adicionar</button>
      {erro && <p id={erroId} className="nt-erro nt-erro--linha" role="alert">{erro}</p>}
    </form>
  )
}
