// Lógica pura da frente Entregas (sem React). "ref" = hoje, injetável nos testes.
import type { AppState, Entrega, TipoEntrega } from '@/domain/types'
import { materia, textoPeso } from '@/domain/selectors'
import { addDias, diaCurto, diaMes, hoje, inicioSemana, relativo } from '@/lib/datas'

export type Grupo = 'atrasada' | 'semana' | 'proxima' | 'entregue'
export const GRUPOS: { id: Grupo; rotulo: string }[] = [
  { id: 'atrasada', rotulo: 'Atrasadas' },
  { id: 'semana', rotulo: 'Esta semana' },
  { id: 'proxima', rotulo: 'Próximas' },
  { id: 'entregue', rotulo: 'Entregues' },
]

/** RF-E2: entregue → Entregues; pendente com data < hoje → atrasada; até o domingo da semana de hoje (Seg–Dom) → esta semana; senão próximas. */
export function grupoDe(e: Entrega, ref = hoje()): Grupo {
  if (e.entregue) return 'entregue'
  if (e.data < ref) return 'atrasada'
  return e.data <= addDias(inicioSemana(ref), 6) ? 'semana' : 'proxima'
}

const porData = (a: Entrega, b: Entrega) => (a.data + a.hora).localeCompare(b.data + b.hora)

/** Os 4 grupos na ordem da tela, cada um ordenado por data/hora (a UI esconde os vazios). */
export const agrupar = (es: Entrega[], ref = hoje()) =>
  GRUPOS.map((g) => ({ ...g, itens: es.filter((e) => grupoDe(e, ref) === g.id).sort(porData) }))

export const pendentes = (es: Entrega[]) => es.filter((e) => !e.entregue).length
export const textoPendentes = (n: number) => `${n} ${n === 1 ? 'pendente' : 'pendentes'}`

export type FiltroTipo = 'Todos' | TipoEntrega
export const TIPOS: TipoEntrega[] = ['Lista', 'Trabalho', 'Prova']
/** Tom de ui/Pill (e das classes .pill--*) por tipo. */
export const tom = (t: TipoEntrega) => ({ Lista: 'lista', Trabalho: 'trabalho', Prova: 'prova' } as const)[t]
/** RF-E5: tipo 'Todos' e materiaId '' não filtram. */
export const filtrar = (es: Entrega[], tipo: FiltroTipo, materiaId: string) =>
  es.filter((e) => (tipo === 'Todos' || e.tipo === tipo) && (!materiaId || e.materiaId === materiaId))

export const sigla = (materiaId: string) => materia(materiaId)?.sigla ?? materiaId
/** "Lista 5 · EDA II" */
export const rotulo = (e: Entrega) => `${e.titulo} · ${sigla(e.materiaId)}`
/** Chip do calendário abrevia "Trabalho" como no artefato: "Trab. 2 · COM". */
export const rotuloCurto = (e: Entrega) => `${e.titulo.replace(/^Trabalho(?= |$)/, 'Trab.')} · ${sigla(e.materiaId)}`
/** "Seg 30/11 · 23:59" (ou "Sex 27/11" sem hora). */
export const textoData = (e: Entrega) => (e.hora ? `${diaCurto(e.data)} · ${e.hora}` : diaCurto(e.data))
export const textoRelativo = (e: Entrega, ref = hoje()) => (e.entregue ? 'entregue' : relativo(e.data, ref))
export const estaAtrasada = (e: Entrega, ref = hoje()) => !e.entregue && e.data < ref

export const atrasadas = (es: Entrega[], ref = hoje()) => es.filter((e) => estaAtrasada(e, ref)).sort(porData)
/** Painel "Próximos 7 dias": pendentes de hoje até hoje+7. */
export const proximos7Dias = (es: Entrega[], ref = hoje()) =>
  es.filter((e) => !e.entregue && e.data >= ref && e.data <= addDias(ref, 7)).sort(porData)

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
/** Colunas ordenadas por data/hora; atrasada é só um selo no cartão, não uma coluna. */
/** Posição manual (`ordem`) primeiro; sem ela, por data/hora. */
export const ordenar = (es: Entrega[]) => [...es].sort((a, b) =>
  a.ordem !== undefined && b.ordem !== undefined ? a.ordem - b.ordem
    : a.ordem !== undefined ? -1 : b.ordem !== undefined ? 1 : porData(a, b))
export const porColuna = (es: Entrega[]) => COLUNAS.map((c) => ({ ...c, itens: ordenar(es.filter((e) => colunaDe(e) === c.id)) }))

/** Entrega existente -> rascunho do formulário de edição. Sem avaliação vinculada, "Nova avaliação…" fica só como opção. */
export const rascunhoDe = (e: Entrega): Rascunho => ({
  titulo: e.titulo, materiaId: e.materiaId, tipo: e.tipo, data: e.data, hora: e.hora, valeNota: e.valeNota,
  avaliacao: e.avaliacaoId ?? '', novaAvaliacao: '', observacao: e.observacao,
})
