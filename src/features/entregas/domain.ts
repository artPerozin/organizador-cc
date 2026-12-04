// Lógica pura da frente Entregas (sem React). "ref" = hoje, injetável nos testes.
import { TIPOS_ENTREGA, type AppState, type Avaliacao, type Entrega, type TipoEntrega } from '@/domain/types'
import { aguardandoNota, estaAtrasada as atrasadaEm, porPrazo, siglaMateria } from '@/domain/selectors'
import { addDias, diaCurto, hoje, inicioSemana, relativo } from '@/lib/datas'

export type Grupo = 'atrasada' | 'aguardando' | 'semana' | 'proxima' | 'entregue'

/** RF-E2 (para a tela "Hoje"): entregue → Entregues; prova passada não marcada → aguardando nota; pendente com
 *  data < hoje → atrasada; até o domingo da semana de hoje (Seg–Dom) → esta semana; senão próximas. */
export function grupoDe(e: Entrega, ref = hoje()): Grupo {
  if (e.entregue) return 'entregue'
  if (aguardandoNota(e, ref)) return 'aguardando'
  if (e.data < ref) return 'atrasada'
  return e.data <= addDias(inicioSemana(ref), 6) ? 'semana' : 'proxima'
}

export const pendentes = (es: Entrega[]) => es.filter((e) => !e.entregue).length
export const textoPendentes = (n: number) => `${n} ${n === 1 ? 'pendente' : 'pendentes'}`
export const textoAtrasadas = (n: number) => `${n} ${n === 1 ? 'atrasada' : 'atrasadas'}`

/** Linha de contexto do cabeçalho: "6 pendentes · 1 atrasada · 1 aguardando nota" (zeros somem; nada pendente = "tudo entregue"). */
export function textoContexto(es: Entrega[], ref = hoje()): string {
  const n = pendentes(es)
  if (!n) return es.length ? 'Tudo entregue' : ''
  const atr = es.filter((e) => atrasadaEm(e, ref)).length
  const agu = es.filter((e) => aguardandoNota(e, ref)).length
  return [textoPendentes(n), atr && textoAtrasadas(atr), agu && `${agu} aguardando nota`].filter(Boolean).join(' · ')
}

// ---- Filtros (valem nas duas visões) ----
export type FiltroTipo = 'Todos' | TipoEntrega
export const TIPOS: TipoEntrega[] = [...TIPOS_ENTREGA]
/** Rótulo do filtro: "Listas", "Trabalhos", "Provas", "Estudo". */
export const rotuloFiltro = (t: FiltroTipo) => (t === 'Todos' || t === 'Estudo' ? t : `${t}s`)
/** RF-E5: tipo 'Todos' e materiaId '' não filtram. */
export const filtrar = (es: Entrega[], tipo: FiltroTipo, materiaId: string) =>
  es.filter((e) => (tipo === 'Todos' || e.tipo === tipo) && (!materiaId || e.materiaId === materiaId))

// ---- Textos do item ----
/** "Lista 5 · EDA II" (optativa aparece com o nome próprio). */
export const rotulo = (s: AppState, e: Entrega) => `${e.titulo} · ${siglaMateria(s, e.materiaId)}`

export type Estado = 'entregue' | 'aguardando' | 'atrasada' | 'pendente'
/** Prova passada não é "atrasada": aguarda nota (tom de atenção, não de erro). */
export const estadoDe = (e: Entrega, ref = hoje()): Estado =>
  e.entregue ? 'entregue' : aguardandoNota(e, ref) ? 'aguardando' : atrasadaEm(e, ref) ? 'atrasada' : 'pendente'

/** "hoje", "amanhã", "em 3 dias", "atrasada há 4 dias", "aguardando nota", "entregue". */
export const textoRelativo = (e: Entrega, ref = hoje()) =>
  (e.entregue ? 'entregue' : aguardandoNota(e, ref) ? 'aguardando nota' : relativo(e.data, ref))

/** Data completa, secundária ao relativo: "Seg 30/11 · 23:59"; o ano aparece quando não é o de hoje. */
export const dataCompleta = (e: Entrega, ref = hoje()) =>
  `${diaCurto(e.data)}${e.data.slice(0, 4) === ref.slice(0, 4) ? '' : `/${e.data.slice(0, 4)}`}${e.hora ? ` · ${e.hora}` : ''}`

/** "Lançar nota" leva à matéria em Notas (que lê `?m=<id>`). */
export const linkNotas = (materiaId: string) => `#/notas?m=${encodeURIComponent(materiaId)}`

export const estaAtrasada = (e: Entrega, ref = hoje()) => atrasadaEm(e, ref)
export const atrasadas = (es: Entrega[], ref = hoje()) => es.filter((e) => estaAtrasada(e, ref)).sort(porPrazo)
/** Painel "Próximos 7 dias": pendentes de hoje até hoje+7 (mesmo fim da lista de Hoje, que começa amanhã). */
export const proximos7Dias = (es: Entrega[], ref = hoje()) =>
  es.filter((e) => !e.entregue && e.data >= ref && e.data <= addDias(ref, 7)).sort(porPrazo)

// ---- Diálogo de entrega (RF-E6) ----
export const NOVA_AVALIACAO = '__nova__'

export interface Rascunho {
  titulo: string
  materiaId: string
  tipo: TipoEntrega | ''
  data: string
  hora: string
  valeNota: boolean
  avaliacao: string // id de Avaliacao existente, NOVA_AVALIACAO, ou '' (= a sugerida)
  novaAvaliacao: string // nome, quando avaliacao === NOVA_AVALIACAO
  pesoAvaliacao: string // peso em %, quando avaliacao === NOVA_AVALIACAO (aceita vírgula)
  observacao: string
}

export const RASCUNHO_VAZIO: Rascunho = {
  titulo: '', materiaId: '', tipo: '', data: '', hora: '', valeNota: false, avaliacao: '', novaAvaliacao: '', pesoAvaliacao: '', observacao: '',
}

/** Padrões da entrega nova: Lista, daqui a 7 dias às 23:59 (não vira "atrasada" amanhã), matéria do filtro ativo. */
export const rascunhoNovo = (ref: string, p: { materiaId?: string; data?: string } = {}): Rascunho =>
  ({ ...RASCUNHO_VAZIO, tipo: 'Lista', data: p.data || addDias(ref, 7), hora: '23:59', materiaId: p.materiaId ?? '' })

/** Entrega existente -> rascunho de edição. */
export const rascunhoDe = (e: Entrega): Rascunho => ({
  ...RASCUNHO_VAZIO, titulo: e.titulo, materiaId: e.materiaId, tipo: e.tipo, data: e.data, hora: e.hora, valeNota: e.valeNota,
  avaliacao: e.avaliacaoId ?? '', observacao: e.observacao,
})

/** "20" ou "12,5" → número; vazio/inválido → null. */
export const lerPeso = (t: string): number | null => {
  const n = Number(t.trim().replace(',', '.'))
  return t.trim() && Number.isFinite(n) ? n : null
}

export type CampoErro = 'titulo' | 'materiaId' | 'tipo' | 'data' | 'novaAvaliacao' | 'pesoAvaliacao'
export type Erros = Partial<Record<CampoErro, string>>

/** Obrigatórios: título, matéria, tipo, data; ao criar avaliação, nome e peso (0 < peso ≤ 100). Ordem = ordem da tela. */
export function validar(r: Rascunho): Erros {
  const erros: Erros = {}
  if (!r.titulo.trim()) erros.titulo = 'Informe o título.'
  if (!r.materiaId) erros.materiaId = 'Escolha a matéria.'
  if (!r.tipo) erros.tipo = 'Escolha o tipo.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.data)) erros.data = 'Informe a data.'
  if (r.valeNota && r.tipo !== 'Estudo' && r.avaliacao === NOVA_AVALIACAO) {
    if (!r.novaAvaliacao.trim()) erros.novaAvaliacao = 'Informe o nome da nova avaliação.'
    const p = lerPeso(r.pesoAvaliacao)
    if (p === null || p <= 0 || p > 100) erros.pesoAvaliacao = 'Informe o peso, de 1 a 100%.'
  }
  return erros
}

/** Avaliação sugerida ao marcar "Vale nota": a de nome parecido com o tipo ("Listas" para Lista) ainda livre (sem nota e
 *  sem outra entrega; listas dividem a mesma), senão a primeira livre, senão "Nova avaliação…". */
export function avaliacaoSugerida(s: AppState, materiaId: string, tipo: TipoEntrega | '', ignorarEntrega?: string): string {
  const avs = s.notas[materiaId] ?? []
  const usadas = new Set(s.entregas.filter((e) => e.id !== ignorarEntrega).map((e) => e.avaliacaoId))
  const livre = (a: Avaliacao) => a.nota === null && !usadas.has(a.id)
  const parecida = (a: Avaliacao) => !!tipo && a.nome.toLowerCase().startsWith(tipo.slice(0, 4).toLowerCase())
  const achada = avs.find((a) => parecida(a) && (tipo === 'Lista' || livre(a))) ?? avs.find(livre)
  return achada?.id ?? NOVA_AVALIACAO
}

// ---- Quadro (estilo Trello) ----
export type Coluna = 'fazer' | 'fazendo' | 'entregue'
export const COLUNAS: { id: Coluna; rotulo: string }[] = [
  { id: 'fazer', rotulo: 'A fazer' },
  { id: 'fazendo', rotulo: 'Em andamento' },
  { id: 'entregue', rotulo: 'Entregue' },
]
export const ROTULO_COLUNA = Object.fromEntries(COLUNAS.map((c) => [c.id, c.rotulo])) as Record<Coluna, string>
export const colunaDe = (e: Entrega): Coluna => (e.entregue ? 'entregue' : (e.etapa ?? 'fazer'))
/** Colunas sempre por prazo (sem hora = fim do dia); "Entregue" ao contrário: as mais recentes primeiro. */
export const ordenar = (es: Entrega[]) => [...es].sort(porPrazo)
export const porColuna = (es: Entrega[]) => COLUNAS.map((c) => {
  const itens = ordenar(es.filter((e) => colunaDe(e) === c.id))
  return { ...c, itens: c.id === 'entregue' ? itens.reverse() : itens }
})
/** Quantos entregues aparecem antes de "Ver todas (N)". */
export const LIMITE_ENTREGUES = 5
