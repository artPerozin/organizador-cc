// Tabela de avaliações da matéria: nome, peso e nota são texto que vira campo ao focar. No celular vira lista empilhada.
import { useId, useState } from 'react'
import { useStore } from '@/store/store'
import type { Avaliacao } from '@/domain/types'
import { diaCurto } from '@/lib/datas'
import { confirmarExclusao, toast } from '@/ui/feedback'
import { Icon } from '@/ui/Icon'
import { lancarNota, mudarPeso, removerAvaliacao, renomearAvaliacao, restaurarAvaliacao } from './actions'
import { dataDaAvaliacao, fmt, fmtEntrada, fmtNum, lerNome, lerNota, lerPeso, pontos, situacaoAvaliacao } from './domain'
import { CampoInline } from './CampoInline'

const GLIFO = { ok: 'check', warn: 'relogio', neutro: null } as const

export function TabelaAvaliacoes({ materiaId, sigla, hoje }: { materiaId: string; sigla: string; hoje: string }) {
  const { state } = useStore()
  const avs = state.notas[materiaId] ?? []
  return (
    <div className="nt-caixa">
    <table className="nt-tabela">
      <caption className="sr-only">Avaliações de {sigla}</caption>
      <thead>
        <tr>
          <th scope="col">Avaliação</th><th scope="col" className="nt-c-num">Peso (%)</th><th scope="col" className="nt-c-num">Nota</th>
          <th scope="col" className="nt-c-num">Pontos na média</th><th scope="col">Situação</th>
          <th scope="col"><span className="sr-only">Remover</span></th>
        </tr>
      </thead>
      <tbody>
        {avs.map((a, i) => <Linha key={a.id} materiaId={materiaId} a={a} indice={i} hoje={hoje} />)}
      </tbody>
    </table>
    </div>
  )
}

type Campo = 'nome' | 'peso' | 'nota'

function Linha({ materiaId, a, indice, hoje }: { materiaId: string; a: Avaliacao; indice: number; hoje: string }) {
  const { state, update } = useStore()
  const [erros, setErros] = useState<Partial<Record<Campo, string>>>({})
  const base = useId()
  const d = dataDaAvaliacao(state.entregas, a.id)
  const sit = situacaoAvaliacao(a, d, hoje)
  const p = pontos(a)
  const glifo = GLIFO[sit.tom]
  const erroDe = (c: Campo) => ({
    erro: erros[c] ?? null, erroId: `${base}-${c}`,
    onErro: (e: string | null) => setErros((x) => ({ ...x, [c]: e ?? undefined })),
  })
  const mensagens = (['nome', 'peso', 'nota'] as const).filter((c) => erros[c])

  const remover = async () => {
    const vinculadas = state.entregas.filter((e) => e.avaliacaoId === a.id).map((e) => e.id)
    if (a.nota !== null || vinculadas.length) {
      const nota = a.nota !== null ? `A nota ${fmtNum(a.nota)} será perdida. ` : ''
      const vinc = vinculadas.length === 1 ? '1 entrega deixará de valer nota.' : vinculadas.length ? `${vinculadas.length} entregas deixarão de valer nota.` : ''
      if (!(await confirmarExclusao(`Remover “${a.nome}”?`, `${nota}${vinc}`.trim()))) return
    }
    update(removerAvaliacao(materiaId, a.id))
    toast(`“${a.nome}” removida.`, { acao: { rotulo: 'Desfazer', aoClicar: () => update(restaurarAvaliacao(materiaId, a, indice, vinculadas)) } })
  }

  return (
    <>
      <tr className={mensagens.length ? 'nt-linha nt-linha--erro' : 'nt-linha'}>
        <td className="nt-c-nome">
          <CampoInline valor={a.nome} formatar={(v) => v} ler={lerNome} salvar={(v) => update(renomearAvaliacao(materiaId, a.id, v))}
            rotulo={`Nome de ${a.nome}`} className="nt-campo--nome" {...erroDe('nome')} />
          {d && <span className="nt-data num">{d.varias ? 'até ' : ''}{diaCurto(d.data)}</span>}
        </td>
        <td className="nt-c-num" data-rotulo="Peso (%)">
          <CampoInline valor={a.peso} formatar={fmtNum} ler={lerPeso} salvar={(v) => update(mudarPeso(materiaId, a.id, v))}
            rotulo={`Peso de ${a.nome} (%)`} className="nt-campo--num" numerico {...erroDe('peso')} />
        </td>
        <td className="nt-c-num" data-rotulo="Nota">
          <CampoInline valor={a.nota} formatar={fmtEntrada} ler={lerNota} salvar={(v) => update(lancarNota(materiaId, a.id, v))}
            rotulo={`Nota de ${a.nome}`} placeholder="—" className="nt-campo--num nt-campo--nota" numerico {...erroDe('nota')} />
        </td>
        <td className="nt-c-num nt-pontos num" data-rotulo="Pontos">{p === null ? '—' : fmt(p)}</td>
        <td className={`nt-sit nt-sit--${sit.tom}`}>{glifo && <Icon nome={glifo} tamanho={16} />}{sit.texto}</td>
        <td className="nt-c-acao">
          <button type="button" className="nt-remover" aria-label={`Remover ${a.nome}`} title={`Remover ${a.nome}`} onClick={remover}>
            <Icon nome="excluir" tamanho={18} />
          </button>
        </td>
      </tr>
      {mensagens.length > 0 && (
        <tr className="nt-linha-erro">
          <td colSpan={6}>
            {mensagens.map((c) => (
              <p key={c} id={`${base}-${c}`} className="field-erro"><Icon nome="alerta" tamanho={16} />{erros[c]}</p>
            ))}
          </td>
        </tr>
      )}
    </>
  )
}
