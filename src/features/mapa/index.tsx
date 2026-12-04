// Aba Mapa da tela Curso — "o que já fiz e o que posso cursar?"; ação principal: marcar a matéria (Cursei / Cursando / Não cursei).
import { useMemo, useState } from 'react'
import type { StatusMateria } from '@/domain/types'
import { CURRICULO } from '@/data/curriculo'
import { materia, siglaMateria } from '@/domain/selectors'
import { useStore } from '@/store/store'
import { Dialog } from '@/ui/Dialog'
import * as feedback from '@/ui/feedback'
import { Icon } from '@/ui/Icon'
import { Segmented } from '@/ui/Segmented'
import { nomeNoCurso } from '@/features/curso/domain'
import { marcar, mudarVisao } from './actions'
import { Chave, Detalhe, Marcar, useEstreito } from './Comuns'
import { avisoAoMarcar, calcular, liberadasPelaSimulacao, ROTULO_MARCA, simularAprovacao } from './domain'
import { VisaoArea } from './VisaoArea'
import { VisaoFase } from './VisaoFase'
import './mapa.css'

const lista = (xs: string[]) => new Intl.ListFormat('pt-BR').format(xs)

export default function Mapa() {
  const { state, update } = useStore()
  const [selId, setSelId] = useState('TEG') // compartilhada entre as visões
  const [simular, setSimular] = useState(false)
  const [folha, setFolha] = useState(false)
  const estreito = useEstreito()
  const real = useMemo(() => calcular(state.status), [state.status])
  const simulando = simular && real.contagem.doing > 0
  const calc = useMemo(() => (simulando ? calcular(simularAprovacao(state.status)) : real), [simulando, state.status, real])
  const sel = materia(selId) ?? CURRICULO[0]

  /** Avisa quando há consequência (M1–M3), marca e oferece Desfazer. */
  const onMarcar = async (st: StatusMateria) => {
    const antes = state.status[selId] ?? 'none'
    if (antes === st) return
    const aviso = avisoAoMarcar(state, selId, st)
    if (aviso && !(await feedback.confirmar(aviso.titulo, aviso.texto, aviso.botao))) return
    const id = selId
    update(marcar(id, st))
    // shortcut: src/auth/auth.test.tsx (fora da frente) mocka @/ui/feedback sem `toast` e edita pelo Mapa; tirar o `in` quando o mock ganhar `toast` (requests-curso.md).
    if ('toast' in feedback) feedback.toast(`${siglaMateria(state, id)} marcada como ${ROTULO_MARCA[st]}`, { acao: { rotulo: 'Desfazer', aoClicar: () => update(marcar(id, antes)) } })
  }
  const selecionar = (id: string) => { setSelId(id); if (estreito) setFolha(true) }
  const detalhe = (modo: 'lateral' | 'topo' | 'folha') =>
    <Detalhe modo={modo} sel={sel} calc={calc} real={real} onSelect={setSelId} onMarcar={onMarcar} />
  const props = { sel, calc, onSelect: selecionar }
  const area = state.prefs.mapa === 'area'
  const cursando = CURRICULO.filter((c) => state.status[c.id] === 'doing').map((c) => siglaMateria(state, c.id))
  const liberadas = simulando ? liberadasPelaSimulacao(real, calc).map((id) => siglaMateria(state, id)) : []

  return (
    <div className={simulando ? 'mapa mapa--simulando' : 'mapa'}>
      <div className="mapa-barra">
        <Segmented rotulo="Visão do mapa" valor={area ? 'area' : 'fase'}
          opcoes={[{ valor: 'fase', rotulo: 'Por fase' }, { valor: 'area', rotulo: 'Por área' }]}
          onChange={(v) => update(mudarVisao(v))} />
        {real.contagem.doing > 0 && (
          <Chave marcado={simular} onChange={setSimular}>Considerar as que estou cursando como concluídas</Chave>
        )}
      </div>
      <div role="status" className="mapa-sim-aviso">
        {simulando && (
          <p className="mapa-sim">
            <Icon nome="alerta" tamanho={18} />
            <span>
              <strong>Simulação.</strong> {lista(cursando)} {cursando.length === 1 ? 'conta' : 'contam'} como cursada{cursando.length === 1 ? '' : 's'}; seus dados não mudam.{' '}
              {liberadas.length ? `Passam a poder cursar: ${lista(liberadas)}.` : 'Nenhuma matéria nova fica liberada.'}
            </span>
          </p>
        )}
      </div>
      <div key={area ? 'area' : 'fase'} className="anim-visao mapa-visao">
        {area
          ? <VisaoArea {...props} painel={estreito ? null : detalhe('topo')} />
          : <VisaoFase {...props} painel={estreito ? null : detalhe('lateral')} />}
      </div>
      {estreito && folha && (
        <Dialog titulo={`${sel.sigla} · ${nomeNoCurso(state, sel.id)}`} ocultarTitulo className="mapa-folha"
          onFechar={() => setFolha(false)} rodape={<Marcar id={sel.id} onMarcar={onMarcar} />}>
          {detalhe('folha')}
        </Dialog>
      )}
    </div>
  )
}
