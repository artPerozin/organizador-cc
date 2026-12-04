// Disciplinas — pergunta: "Quem é o professor, onde está o material, quantas faltas tenho?" · ação principal: abrir um link / registrar falta.
// #/disciplinas = lista do semestre; #/disciplinas/:id = ficha, frequência, links, anotações.
import { Link, useParams } from 'react-router-dom'
import { useStore, materiasCursando } from '@/store/store'
import { frequencia } from '@/domain/disciplinas'
import { infoDisciplina } from '@/domain/selectors'
import { EmptyState } from '@/ui/EmptyState'
import { Icon } from '@/ui/Icon'
import { corDaMateria, MateriaDot } from '@/ui/MateriaDot'
import { Page, PageHeader } from '@/ui/Page'
import { faltasCurto, nomesExibidos, textoFrequencia, TOM_FALTAS } from './domain'
import { Detalhe } from './Detalhe'
import './disciplinas.css'

export default function Disciplinas() {
  const { id } = useParams()
  return <Page className="dc">{id ? <div key={id} className="dc-visao"><Detalhe id={id} /></div> : <Lista />}</Page>
}

function Lista() {
  const { state } = useStore()
  const ids = materiasCursando(state)
  const alerta = ids.filter((id) => frequencia(state, id).tom !== 'ok').length
  const contexto = ids.length > 0 &&
    [`${ids.length} ${ids.length === 1 ? 'matéria' : 'matérias'}`, alerta && `${alerta} com faltas perto do limite`].filter(Boolean).join(' · ')
  return <>
    <PageHeader olho={state.semestre.rotulo} titulo="Disciplinas" contexto={contexto} />
    {ids.length === 0 ? (
      <EmptyState frase="Nenhuma matéria neste semestre" detalhe="Escolha as matérias que você está cursando; cada uma ganha ficha, links, anotações e faltas."
        acao={<Link className="btn btn--primary" to="/curso">Escolher matérias</Link>} />
    ) : (
      <div className="dc-tabela">
        <div className="dc-cab" aria-hidden="true"><span>Matéria</span><span>Professor</span><span>Sala</span><span>Faltas</span><span>Links</span></div>
        <ul className="dc-lista anim-lista" aria-label="Matérias do semestre">
          {ids.map((id) => {
            const info = infoDisciplina(state, id)
            const f = frequencia(state, id)
            const tom = TOM_FALTAS[f.tom]
            const { sigla, nome } = nomesExibidos(state, id)
            const n = info.links.length
            return (
              <li key={id}>
                <Link className="dc-item" to={`/disciplinas/${encodeURIComponent(id)}`}>
                  <span className="dc-item-id">
                    <MateriaDot cor={corDaMateria(state, id)} />
                    <span className="dc-item-nomes"><span className="dc-item-sigla">{sigla}</span>{' '}<span className="dc-item-nome">{nome}</span></span>
                  </span>{' '}
                  {/* espaços explícitos: sem eles o nome acessível do link vira "MFOMétodos Formais…" */}
                  <span className="dc-item-campo"><span className="dc-rot">Professor</span>{' '}{info.professor || <span className="dc-falta">não informado</span>}</span>{' '}
                  <span className="dc-item-campo"><span className="dc-rot">Sala</span>{' '}{info.sala || <span className="dc-falta">não informada</span>}</span>{' '}
                  <span className={`dc-item-campo dc-item-faltas dc-tom--${tom}`}>
                    <span className="dc-rot">Faltas</span>{' '}<span className="num">{faltasCurto(f)}</span>
                    {f.tom !== 'ok' && <>{' '}<span className="dc-item-alerta">· {textoFrequencia(f)}</span></>}
                  </span>{' '}
                  <span className="dc-item-campo dc-item-links"><Icon nome="link" tamanho={16} />{n} {n === 1 ? 'link' : 'links'}</span>
                  <Icon nome="seta-dir" className="dc-seta" />
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    )}
  </>
}
