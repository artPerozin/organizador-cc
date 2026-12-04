// Lógica pura da frente Entregas (sem React). "ref" = hoje, injetável nos testes.
import type { AppState, Entrega, TipoEntrega } from '@/domain/types'
import { aguardandoNota, estaAtrasada as atrasadaEm, materia, porPrazo, textoPeso } from '@/domain/selectors'
import { addDias, diaMes, hoje, inicioSemana, relativo } from '@/lib/datas'

export type Grupo = 'atrasada' | 'aguardando' | 'semana' | 'proxima' | 'entregue'

/** RF-E2 (para a futura tela "Hoje"): entregue → Entregues; prova passada não marcada → aguardando nota; pendente com
 *  data < hoje → atrasada; até o domingo da semana de hoje (Seg–Dom) → esta semana; senão próximas. */
export function grupoDe(e: Entrega, ref = hoje()): Grupo {
  if (e.entregue) return 'entregue'
  if (aguardandoNota(e, ref)) return 'aguardando'
  if (e.data < ref) return 'atrasada'
  return e.data <= addDias(inicioSemana(ref), 6) ? 'semana' : 'proxima'
}

export const pendentes = (es: Entrega[]) => es.filter((e) => !e.entregue).length
export const textoPendentes = (n: number) => `${n} ${n === 1 ? 'pendente' : 'pendentes'}`

export type FiltroTipo = 'Todos' | TipoEntrega
// 'Estudo' existe no modelo, mas ainda não é oferecido nos formulários e filtros (a UI dele vem depois).
export const TIPOS: TipoEntrega[] = ['Lista', 'Trabalho', 'Prova']
/** Tom de ui/Pill (e das classes .pill--*) por tipo. Estudo usa o tom neutro de aula. */
export const tom = (t: TipoEntrega) => ({ Lista: 'lista', Trabalho: 'trabalho', Prova: 'prova', Estudo: 'aula' } as const)[t]
/** RF-E5: tipo 'Todos' e materiaId '' não filtram. */
export const filtrar = (es: Entrega[], tipo: FiltroTipo, materiaId: string) =>
  es.filter((e) => (tipo === 'Todos' || e.tipo === tipo) && (!materiaId || e.materiaId === materiaId))

export const sigla = (materiaId: string) => materia(materiaId)?.sigla ?? materiaId
/** "Lista 5 · EDA II" */
export const rotulo = (e: Entrega) => `${e.titulo} · ${sigla(e.materiaId)}`
/** Chip do calendário abrevia "Trabalho" como no artefato: "Trab. 2 · COM". */
export const rotuloCurto = (e: Entrega) => `${e.titulo.replace(/^Trabalho(?= |$)/, 'Trab.')} · ${sigla(e.materiaId)}`
export const textoRelativo = (e: Entrega, ref = hoje()) =>
  (e.entregue ? 'entregue' : aguardandoNota(e, ref) ? 'aguardando nota' : relativo(e.data, ref))
/** Prova passada não é "atrasada" (ver `aguardandoNota`). */
export const estaAtrasada = (e: Entrega, ref = hoje()) => atrasadaEm(e, ref)

export const atrasadas = (es: Entrega[], ref = hoje()) => es.filter((e) => estaAtrasada(e, ref)).sort(porPrazo)
/** Painel "Próximos 7 dias": pendentes de hoje até hoje+7. */
export const proximos7Dias = (es: Entrega[], ref = hoje()) =>
  es.filter((e) => !e.entregue && e.data >= ref && e.data <= addDias(ref, 7)).sort(porPrazo)

/** Banner: { titulo: "1 atrasada:", lista: "Lista 5 · EDA II (30/11)" }. */
export function textoAtrasadas(es: Entrega[]) {
  return {
    titulo: `${es.length} ${es.length === 1 ? 'atrasada' : 'atrasadas'}:`,
    lista: es.map((e) => `${rotulo(e)} (${diaMes(e.data)})`).join(', '),
  }
}

/** Linha auxiliar do painel: "em 2 dias · vale 30%". Como no artefato, listas mostram só o relativo. */
export function subPainel(e: Entrega, notas: AppState['notas'], ref = hoje()) {
  const peso = e.tipo === 'Lista' ? '' : textoPeso(e, notas)
  return [textoRelativo(e, ref), peso].filter(Boolean).join(' · ')
}

// ---- Formulário "Nova entrega" (RF-E6) ----
export const NOVA_AVALIACAO = '__nova__'

export interface Rascunho {
  titulo: string
  materiaId: string
  tipo: TipoEntrega | ''
  data: string
  hora: string
  valeNota: boolean
  avaliacao: string // id de Avaliacao existente ou NOVA_AVALIACAO
  novaAvaliacao: string // nome, quando avaliacao === NOVA_AVALIACAO
  observacao: string
}

export const RASCUNHO_VAZIO: Rascunho = {
  titulo: '', materiaId: '', tipo: '', data: '', hora: '', valeNota: false, avaliacao: '', novaAvaliacao: '', observacao: '',
}

export type CampoErro = 'titulo' | 'materiaId' | 'tipo' | 'data' | 'novaAvaliacao'
export type Erros = Partial<Record<CampoErro, string>>

/** Campos obrigatórios: título, matéria, tipo, data (e o nome, se for criar avaliação). Ordem = ordem da tela. */
export function validar(r: Rascunho): Erros {
  const erros: Erros = {}
  if (!r.titulo.trim()) erros.titulo = 'Informe o título.'
  if (!r.materiaId) erros.materiaId = 'Escolha a matéria.'
  if (!r.tipo) erros.tipo = 'Escolha o tipo.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.data)) erros.data = 'Informe a data.'
  if (r.valeNota && r.avaliacao === NOVA_AVALIACAO && !r.novaAvaliacao.trim()) erros.novaAvaliacao = 'Informe o nome da nova avaliação.'
  return erros
}

// ---- Quadro (estilo Trello) ----
export type Coluna = 'fazer' | 'fazendo' | 'entregue'
export const COLUNAS: { id: Coluna; rotulo: string }[] = [
  { id: 'fazer', rotulo: 'A fazer' },
  { id: 'fazendo', rotulo: 'Em andamento' },
  { id: 'entregue', rotulo: 'Entregue' },
]
export const colunaDe = (e: Entrega): Coluna => (e.entregue ? 'entregue' : (e.etapa ?? 'fazer'))
/** Colunas sempre ordenadas por prazo (data/hora; sem hora = fim do dia); atrasada é só um selo no cartão. */
export const ordenar = (es: Entrega[]) => [...es].sort(porPrazo)
export const porColuna = (es: Entrega[]) => COLUNAS.map((c) => ({ ...c, itens: ordenar(es.filter((e) => colunaDe(e) === c.id)) }))

/** Entrega existente -> rascunho do formulário de edição. Sem avaliação vinculada, "Nova avaliação…" fica só como opção. */
export const rascunhoDe = (e: Entrega): Rascunho => ({
  titulo: e.titulo, materiaId: e.materiaId, tipo: e.tipo, data: e.data, hora: e.hora, valeNota: e.valeNota,
  avaliacao: e.avaliacaoId ?? '', novaAvaliacao: '', observacao: e.observacao,
})
