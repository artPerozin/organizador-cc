import { Fragment, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Cursada, SemestreEncerrado } from '@/domain/types'
import { fmt, fmtNum } from '@/domain/notas'
import { materia } from '@/domain/selectors'
import { alternarArquivado, mediaPonderada } from '@/domain/semestres'
import { useStore } from '@/store/store'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { toast } from '@/ui/feedback'
import { Icon } from '@/ui/Icon'
import { Pill } from '@/ui/Pill'
import { Chave } from '@/features/mapa/Comuns'
import { calcular } from '@/features/mapa/domain'
import { creditosDe, cursadasSemHistorico, fmtNota, linkSeguro, nomeDaCursada, RESULTADO, semestresDoHistorico } from './domain'

/** Aba Histórico: semestres encerrados (matéria, créditos, nota final, situação), média ponderada e o que veio antes do histórico. */
export function Historico() {
  const { state, update } = useStore()
  const [comReprovacoes, setComReprovacoes] = useState(false)
  const antes = cursadasSemHistorico(state)
  const listaAntes = antes.materias.length > 0 && (
    <details className="curso-recolhido">
      <summary>Cursadas antes de usar o histórico ({antes.materias.length}) · {antes.creditos} créditos</summary>
      <p className="curso-nota">Marcadas como Cursei sem semestre encerrado no app. Entram na conta de créditos, não na média.</p>
      <ul className="curso-antes">
        {antes.materias.map((m) => <li key={m.id}><strong>{m.sigla}</strong> <span>{m.nome}</span> <span className="num">{m.creditos} créditos</span></li>)}
      </ul>
    </details>
  )

  if (!state.historico.length) {
    return (
      <>
        <EmptyState frase="Seu histórico começa quando você encerrar o primeiro semestre."
          detalhe="Ao encerrar, cada matéria que você está cursando fica guardada aqui com a nota final, a situação e as avaliações."
          acao={<Link className="btn btn--primary" to="/ajustes">Encerrar semestre em Ajustes</Link>} />
        {listaAntes}
      </>
    )
  }

  const calc = calcular(state.status)
  const media = mediaPonderada(state, { incluirReprovacoes: comReprovacoes })
  const { ativos, arquivados } = semestresDoHistorico(state)
  const arquivar = (sem: SemestreEncerrado) => {
    update(alternarArquivado(sem.id))
    toast(`${sem.rotulo} ${sem.arquivado ? 'desarquivado' : 'arquivado'}`, { acao: { rotulo: 'Desfazer', aoClicar: () => update(alternarArquivado(sem.id)) } })
  }
  const secao = (x: (typeof ativos)[number]) => <Semestre key={x.sem.id} {...x} onArquivar={() => arquivar(x.sem)} />

  return (
    <div className="curso-hist">
      <div className="curso-numeros">
        <div className="curso-num">
          <p className="curso-num-val"><span className="t-display">{calc.creditos}</span> <span className="curso-num-de">de {calc.total}</span></p>
          <p className="curso-num-rot">créditos concluídos</p>
        </div>
        <div className="curso-num">
          <p className="curso-num-val"><span className="t-display">{media === null ? '—' : fmt(media)}</span></p>
          <p className="curso-num-rot">média ponderada por créditos{media === null ? ' (sem nota final ainda)' : ''}</p>
          <Chave marcado={comReprovacoes} onChange={setComReprovacoes}>Incluir reprovações</Chave>
        </div>
        <div className="curso-num">
          <p className="curso-num-val"><span className="t-display">{state.historico.length}</span></p>
          <p className="curso-num-rot">{state.historico.length === 1 ? 'semestre cursado' : 'semestres cursados'}</p>
        </div>
      </div>
      {ativos.map(secao)}
      {arquivados.length > 0 && (
        <details className="curso-recolhido">
          <summary>Semestres arquivados ({arquivados.length})</summary>
          {arquivados.map(secao)}
        </details>
      )}
      {listaAntes}
    </div>
  )
}

function Semestre({ sem, aprovados, cursados, onArquivar }: { sem: SemestreEncerrado; aprovados: number; cursados: number; onArquivar: () => void }) {
  const [aberta, setAberta] = useState<string | null>(null)
  const tit = `curso-sem-${sem.id}`
  return (
    <section className="curso-sem" aria-labelledby={tit}>
      <div className="curso-sem-cab">
        <h2 id={tit} className="t-eyebrow curso-sem-tit">{sem.rotulo} · {aprovados} de {cursados} créditos aprovados</h2>
        <Button variante="ghost" onClick={onArquivar}>{sem.arquivado ? 'Desarquivar' : 'Arquivar'} {sem.rotulo}</Button>
      </div>
      <table className="curso-tab">
        <thead>
          <tr><th scope="col">Matéria</th><th scope="col" className="curso-col-num curso-col-cred">Créditos</th><th scope="col" className="curso-col-num">Nota final</th><th scope="col">Situação</th></tr>
        </thead>
        <tbody>
          {sem.cursadas.map((c) => {
            const id = `${tit}-${c.materiaId}`, aberto = aberta === c.materiaId
            return (
              <Fragment key={c.materiaId}>
                <tr className={aberto ? 'curso-linha curso-linha--aberta' : 'curso-linha'}>
                  <th scope="row">
                    <button type="button" className="curso-abrir" aria-expanded={aberto} aria-controls={aberto ? id : undefined}
                      onClick={() => setAberta(aberto ? null : c.materiaId)}>
                      <Icon nome="seta-dir" tamanho={16} className="curso-abrir-seta" />
                      <span>
                        <strong>{materia(c.materiaId)?.sigla ?? c.materiaId}</strong> <span className="curso-nome">{nomeDaCursada(c)}</span>
                        <span className="curso-cred-m"> · {creditosDe(c.materiaId)} créditos</span>
                      </span>
                    </button>
                  </th>
                  <td className="curso-col-num curso-col-cred num">{creditosDe(c.materiaId)}</td>
                  <td className="curso-col-num num">{c.notaFinal === null ? '—' : fmtNota(c.notaFinal)}</td>
                  <td><Pill tom={RESULTADO[c.resultado].tom}>{RESULTADO[c.resultado].rotulo}</Pill></td>
                </tr>
                {aberto && <tr id={id} className="curso-det"><td colSpan={4}><Ficha c={c} /></td></tr>}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

/** Avaliações congeladas e ficha da disciplina naquele semestre. */
function Ficha({ c }: { c: Cursada }) {
  const { professor, email, sala, links, anotacoes } = c.info
  const temFicha = professor || email || sala || links.length || anotacoes
  if (!c.avaliacoes.length && !temFicha) return <p className="curso-nota">Sem avaliações nem ficha registradas neste semestre.</p>
  return (
    <div className="curso-ficha">
      {c.avaliacoes.length > 0 && (
        <div>
          <h3 className="t-eyebrow">Avaliações</h3>
          <ul className="curso-avals">
            {c.avaliacoes.map((a) => (
              <li key={a.id}><span>{a.nome}</span><span className="num">{fmtNum(a.peso)}%</span><span className="num">{a.nota === null ? 'sem nota' : fmtNota(a.nota)}</span></li>
            ))}
          </ul>
        </div>
      )}
      {temFicha && (
        <div>
          <h3 className="t-eyebrow">Ficha</h3>
          <dl className="curso-dl">
            {professor && <><dt>Professor</dt><dd>{professor}</dd></>}
            {email && <><dt>E-mail</dt><dd><a href={`mailto:${email}`}>{email}</a></dd></>}
            {sala && <><dt>Sala</dt><dd>{sala}</dd></>}
            {links.length > 0 && <><dt>Links</dt><dd>{links.map((l) => linkSeguro(l.url)
              ? <a key={l.id} href={l.url} target="_blank" rel="noopener noreferrer">{l.rotulo || l.url}</a>
              : <span key={l.id}>{l.rotulo}: {l.url}</span>)}</dd></>}
            {anotacoes && <><dt>Anotações</dt><dd className="curso-anot">{anotacoes}</dd></>}
          </dl>
        </div>
      )}
    </div>
  )
}
