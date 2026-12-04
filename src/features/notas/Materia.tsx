// Uma matéria: resumo com o número-chave e o simulador, tabela de avaliações editável e a regra de aprovação com as faltas.
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '@/store/store'
import { frequencia } from '@/domain/disciplinas'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { corDaMateria, MateriaDot } from '@/ui/MateriaDot'
import { PageHeader } from '@/ui/Page'
import { faltasCurto, nomesExibidos, textoFrequencia, TOM_FALTAS } from '@/features/disciplinas/domain'
import { calc } from './domain'
import { Resumo } from './Resumo'
import { TabelaAvaliacoes } from './TabelaAvaliacoes'
import { AjustarPesos, NovaAvaliacao } from './Dialogos'

export function Materia({ id, hoje, acao }: { id: string; hoje: string; acao: ReactNode }) {
  const { state } = useStore()
  const [dialogo, setDialogo] = useState<'nova' | 'pesos' | null>(null)
  const avs = state.notas[id] ?? []
  const r = calc(avs)
  const { sigla, nome } = nomesExibidos(state, id)
  const pend = avs.filter((a) => a.nota === null).length
  const contexto = !avs.length ? 'Nenhuma avaliação cadastrada'
    : `${avs.length} ${avs.length === 1 ? 'avaliação' : 'avaliações'} · ${pend ? `${pend} ${pend === 1 ? 'pendente' : 'pendentes'}` : 'todas lançadas'}`
  const fechar = () => setDialogo(null)

  return <>
    <Link to="/notas" className="nt-voltar"><Icon nome="seta-esq" tamanho={18} />Todas as matérias</Link>
    <PageHeader olho={`${state.semestre.rotulo} · notas`} contexto={contexto} acao={acao}
      titulo={<span className="nt-titulo"><MateriaDot cor={corDaMateria(state, id)} /><span>{sigla}{nome && ` · ${nome}`}</span></span>} />
    <Resumo key={id} r={r} temAvaliacoes={avs.length > 0} onAjustarPesos={() => setDialogo('pesos')} onNova={() => setDialogo('nova')} />
    <section className="nt-avals" aria-labelledby="nt-avals-t">
      <div className="nt-avals-topo">
        <h2 id="nt-avals-t">Avaliações</h2>
        {avs.length > 0 && <Button icone="adicionar" onClick={() => setDialogo('nova')}>Adicionar avaliação</Button>}
      </div>
      {avs.length > 0
        ? <TabelaAvaliacoes materiaId={id} sigla={sigla} hoje={hoje} />
        : <p className="nt-vazio">Cadastre as avaliações do plano de ensino (provas, trabalhos, listas) com o peso de cada uma.</p>}
    </section>
    <RegraDeAprovacao id={id} sigla={sigla} />
    {dialogo === 'nova' && <NovaAvaliacao materiaId={id} sigla={sigla} onFechar={fechar} />}
    {dialogo === 'pesos' && <AjustarPesos materiaId={id} sigla={sigla} onFechar={fechar} />}
  </>
}

function RegraDeAprovacao({ id, sigla }: { id: string; sigla: string }) {
  const { state } = useStore()
  const f = frequencia(state, id)
  const faltas = f.limite === null
    ? `${f.faltas} ${f.faltas === 1 ? 'falta registrada' : 'faltas registradas'} em ${sigla}`
    : `${faltasCurto(f)} faltas permitidas em ${sigla}, ${textoFrequencia(f)}`
  return (
    <p className="nt-rodape">
      Aprovação: média ≥ 6,0 e presença ≥ 75%. <span className={`nt-faltas nt-faltas--${TOM_FALTAS[f.tom]}`}>Você tem {faltas}.</span>{' '}
      <Link to={`/disciplinas/${encodeURIComponent(id)}`}>Ver faltas e disciplina</Link>
    </p>
  )
}
