// Ações de entrega com feedback (toast com Desfazer, confirmação de exclusão). Iguais no Quadro, no Calendário,
// no diálogo e em quem importa o diálogo (Semana, Hoje).
import type { Entrega } from '@/domain/types'
import { useStore } from '@/store/store'
import { confirmarExclusao, sucesso, toast } from '@/ui/feedback'
import { mover, remover, restaurar } from './actions'
import { colunaDe, rotulo, ROTULO_COLUNA, type Coluna } from './domain'

export function useAcoesEntrega() {
  const { state, update } = useStore()

  const concluir = (e: Entrega) => {
    const antes = colunaDe(e)
    update(mover(e.id, 'entregue'))
    toast(`“${rotulo(state, e)}” concluída.`, { acao: { rotulo: 'Desfazer', aoClicar: () => update(mover(e.id, antes)) } })
  }

  const moverPara = (e: Entrega, c: Coluna) => {
    if (colunaDe(e) === c) return
    if (c === 'entregue') return concluir(e)
    update(mover(e.id, c))
    sucesso(`“${rotulo(state, e)}” em ${ROTULO_COLUNA[c]}.`)
  }

  /** Resolve true se excluiu (quem chamou fecha o diálogo). */
  const excluir = async (e: Entrega): Promise<boolean> => {
    const nome = rotulo(state, e)
    const ok = await confirmarExclusao(`Excluir “${nome}”?`, e.valeNota
      ? 'Ela sai do quadro, do calendário e da semana. A avaliação e a nota em Notas continuam.'
      : 'Ela sai do quadro, do calendário e da semana.')
    if (!ok) return false
    update(remover(e.id))
    toast(`“${nome}” excluída.`, { acao: { rotulo: 'Desfazer', aoClicar: () => update(restaurar(e)) } })
    return true
  }

  return { concluir, moverPara, excluir }
}
