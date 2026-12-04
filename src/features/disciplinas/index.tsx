// Placeholder da tela Disciplinas (lista e detalhe #/disciplinas/:id); a equipe de telas preenche.
import { useStore } from '@/store/store'
import { EmptyState } from '@/ui/EmptyState'
import { Page, PageHeader } from '@/ui/Page'

export default function Disciplinas() {
  const { state } = useStore()
  return (
    <Page>
      <PageHeader olho={state.semestre.rotulo} titulo="Disciplinas" />
      <EmptyState frase="Em construção" detalhe="Professor, sala, links, anotações e faltas de cada matéria vão ficar aqui." />
    </Page>
  )
}
