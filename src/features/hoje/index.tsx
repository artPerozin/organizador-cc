// Placeholder da tela Hoje (a equipe de telas preenche). Já usa o cabeçalho-herói com gradiente em deriva.
import { Link } from 'react-router-dom'
import { useStore } from '@/store/store'
import { diaMes, diaSemanaLongo } from '@/lib/datas'
import { useHoje } from '@/lib/useHoje'
import { EmptyState } from '@/ui/EmptyState'
import { Page } from '@/ui/Page'
import './hoje.css'

export default function Hoje() {
  const { state } = useStore()
  const hj = useHoje()
  return (
    <Page className="hoje">
      <header className="heroi hoje-heroi">
        <p className="t-eyebrow">{diaSemanaLongo(hj)} · {diaMes(hj)} · {state.semestre.rotulo}</p>
        <h1 className="t-display">Hoje</h1>
      </header>
      <EmptyState frase="Em construção" detalhe="Aqui vão aparecer as aulas do dia, o que está atrasado e o que vence nos próximos 7 dias."
        acao={<Link className="btn" to="/semana">Ver a semana</Link>} />
    </Page>
  )
}
