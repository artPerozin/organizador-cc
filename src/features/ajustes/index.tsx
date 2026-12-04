// Pergunta: "Como configuro o semestre, a aparência, meus dados e a conta?" · Tela de configuração: sem ação primária única.
import { flushSync } from 'react-dom'
import type { Preferencias } from '@/domain/types'
import { useStore } from '@/store/store'
import { materiasCursando } from '@/domain/selectors'
import { Page, PageHeader } from '@/ui/Page'
import { Segmented } from '@/ui/Segmented'
import { definirTema } from './actions'
import { SecaoConta } from './Conta'
import { SecaoDados } from './Dados'
import { Item, Secao } from './Partes'
import { SecaoSemestre } from './Semestre'
import './ajustes.css'

export default function Ajustes() {
  const { state, update } = useStore()
  const cursando = materiasCursando(state).length

  // Mesma troca da casca (Shell.alternarTema, não exportada): cross-fade por View Transitions quando houver.
  const mudarTema = (tema: Preferencias['tema']) => {
    if (tema === state.prefs.tema) return
    const aplicar = () => flushSync(() => update(definirTema(tema)))
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(aplicar)
    else aplicar()
  }

  return (
    <Page className="aj">
      <PageHeader olho="Preferências" titulo="Ajustes" contexto={`Semestre ${state.semestre.rotulo} · ${cursando} ${cursando === 1 ? 'matéria cursando' : 'matérias cursando'}`} />
      <SecaoSemestre />
      <Secao id="aj-aparencia" titulo="Aparência" descricao="Vale só para este aparelho.">
        <Item titulo="Tema" acao={
          <Segmented rotulo="Tema" valor={state.prefs.tema} onChange={mudarTema}
            opcoes={[{ valor: 'claro', rotulo: 'Claro' }, { valor: 'escuro', rotulo: 'Escuro' }]} />
        }>
          <p>O escuro descansa a vista à noite. A cor de cada matéria se mantém nos dois.</p>
        </Item>
      </Secao>
      <SecaoDados />
      <SecaoConta />
    </Page>
  )
}
