// Placeholder da tela Ajustes (semestre, aparência, dados, conta); a equipe de telas preenche.
import { EmptyState } from '@/ui/EmptyState'
import { Page, PageHeader } from '@/ui/Page'

export default function Ajustes() {
  return (
    <Page>
      <PageHeader olho="Preferências" titulo="Ajustes" />
      <EmptyState frase="Em construção" detalhe="Semestre, aparência, backup dos dados e conta vão ficar aqui." />
    </Page>
  )
}
