// Notas — pergunta: "Quanto preciso tirar para passar?" · ação principal: "+ Lançar nota".
// #/notas = visão geral por risco; #/notas?m=<id> = a matéria (link estável para Hoje, Disciplinas etc.).
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useStore, materiasCursando } from '@/store/store'
import { useHoje } from '@/lib/useHoje'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { Page, PageHeader } from '@/ui/Page'
import { VisaoGeral } from './VisaoGeral'
import { Materia } from './Materia'
import { LancarNota } from './LancarNota'
import './notas.css'

export default function Notas() {
  const { state } = useStore()
  const hoje = useHoje()
  const [params] = useSearchParams()
  const m = params.get('m')
  const ids = materiasCursando(state)
  const [lancando, setLancando] = useState(false)
  const acao = ids.length > 0 && <Button variante="primary" icone="adicionar" onClick={() => setLancando(true)}>Lançar nota</Button>

  return (
    <Page className="nt">
      <div key={m ?? ''} className="nt-visao">
        {m === null ? <VisaoGeral ids={ids} acao={acao} />
          : ids.includes(m) ? <Materia id={m} hoje={hoje} acao={acao} />
          : <>
            <PageHeader olho={state.semestre.rotulo} titulo="Notas" />
            <EmptyState frase="Essa matéria não está no semestre atual" detalhe="Ela pode ter sido tirada de “Cursando” no Curso."
              acao={<Link className="btn" to="/notas">Ver todas as notas</Link>} />
          </>}
      </div>
      {lancando && <LancarNota ids={ids} hoje={hoje} preferida={m ?? undefined} onFechar={() => setLancando(false)} />}
    </Page>
  )
}
