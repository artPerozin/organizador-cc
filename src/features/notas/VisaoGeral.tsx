// Visão geral: uma linha por matéria cursando, da mais arriscada para a mais tranquila. Clicar abre a matéria.
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '@/store/store'
import { EmptyState } from '@/ui/EmptyState'
import { Icon } from '@/ui/Icon'
import { corDaMateria, MateriaDot } from '@/ui/MateriaDot'
import { PageHeader } from '@/ui/Page'
import { Pill } from '@/ui/Pill'
import { Meter } from '@/ui/Progress'
import { nomesExibidos } from '@/features/disciplinas/domain'
import { calc, numeroChave, porRisco, rotuloSituacao } from './domain'
import { TOM_METER } from './Resumo'

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

export function VisaoGeral({ ids, acao }: { ids: string[]; acao: ReactNode }) {
  const { state } = useStore()
  const itens = ids.map((id) => ({ id, avs: state.notas[id] ?? [], r: calc(state.notas[id] ?? []) })).sort((a, b) => porRisco(a.r, b.r))
  const risco = itens.filter((i) => i.r.tom === 'bad').length
  const atencao = itens.filter((i) => i.r.tom === 'warn').length
  const pendentes = itens.reduce((t, i) => t + i.avs.filter((a) => a.nota === null).length, 0)
  const contexto = ids.length > 0 && [
    plural(ids.length, 'matéria', 'matérias'), risco && `${risco} em risco`, atencao && `${atencao} em atenção`,
    plural(pendentes, 'avaliação pendente', 'avaliações pendentes'),
  ].filter(Boolean).join(' · ')

  return <>
    <PageHeader olho={`${state.semestre.rotulo} · visão geral`} titulo="Notas" contexto={contexto} acao={acao} />
    {ids.length === 0 ? (
      <EmptyState frase="Nenhuma matéria neste semestre" detalhe="Escolha as matérias que você está cursando para acompanhar as notas."
        acao={<Link className="btn btn--primary" to="/curso">Escolher matérias</Link>} />
    ) : (
      <ul className="nt-lista anim-lista" aria-label="Matérias, da mais arriscada para a mais tranquila">
        {itens.map(({ id, avs, r }) => {
          const { sigla, nome } = nomesExibidos(state, id)
          const chave = numeroChave(r)
          return (
            <li key={id}>
              <Link className="nt-item" to={`/notas?m=${encodeURIComponent(id)}`}>
                <span className="nt-item-id">
                  <MateriaDot cor={corDaMateria(state, id)} />
                  <span className="nt-item-nomes"><span className="nt-item-sigla">{sigla}</span> <span className="nt-item-nome">{nome}</span></span>
                </span>{' '}
                <span className="nt-item-chave">
                  {chave ? <><span className="nt-chave-antes">{chave.antes}</span> <span className="t-display nt-chave-valor">{chave.valor}</span></>
                    : <span className="nt-chave-antes">{avs.length ? 'sem pesos' : 'sem avaliações'}</span>}
                </span>{' '}
                <span className="nt-item-meio">
                  {r.situacao === 'calculado' && <Meter valor={r.g} marca={6} tom={TOM_METER[r.tom]} />}
                  <span className="nt-item-frase">{avs.length ? r.msg : 'Nenhuma avaliação cadastrada. Abra para cadastrar.'}</span>
                </span>{' '}
                <span className="nt-item-pill">{avs.length > 0 && <Pill tom={r.tom}>{rotuloSituacao(r)}</Pill>}</span>
                <Icon nome="seta-dir" className="nt-item-seta" />
              </Link>
            </li>
          )
        })}
      </ul>
    )}
  </>
}
