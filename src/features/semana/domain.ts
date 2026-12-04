// Lógica pura da frente Semana. "Hoje"/"agora" sempre chegam por parâmetro (testável).
import type { AppState, Aula, Entrega, Semestre, TipoEntrega } from '@/domain/types'
import { aulasAtivas, entregasAtivas, entregasDoDia, estaAtrasada, materia, materiasCursando, textoPeso } from '@/domain/selectors'
import { addDias, diaMes, diffDias, parseISO, toISO } from '@/lib/datas'

/** Grade 07:00–21:00: 15 faixas de 1 h (a última vai até 22:00). */
export const HORA_INICIAL = 7
export const NUM_HORAS = 15
const JANELA = NUM_HORAS * 60
export const HORAS = Array.from({ length: NUM_HORAS }, (_, i) => `${String(HORA_INICIAL + i).padStart(2, '0')}:00`)

/** Índice = Aula['dia'] (1=Seg … 6=Sáb). */
export const NOMES_DIA = ['', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const CURTOS = ['', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

export const minutos = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
export const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

export const siglaNome = (id: string) => {
  const m = materia(id)
  return { sigla: m?.sigla ?? id, nome: m?.nome ?? '' }
}

/** Seg…Sáb a partir da segunda `seg`; com `s`, o domingo entra quando tem entrega nele (senão ela sumiria da semana). */
export const diasDaSemana = (seg: string, s?: AppState) => {
  const dom = addDias(seg, 6)
  return Array.from({ length: s && entregasDoDia(s, dom).length ? 7 : 6 }, (_, i) => addDias(seg, i))
}
/** "30/11 – 05/12" */
export const faixaSemana = (seg: string) => `${diaMes(seg)} – ${diaMes(addDias(seg, 5))}`

/** RF-S8: com período definido (começo e/ou fim), aulas só aparecem dentro dele. */
export const dentroDoPeriodo = (data: string, { inicio, fim }: Semestre) =>
  (!inicio || data >= inicio) && (!fim || data <= fim)

/** Aulas que acontecem na data: dia da semana certo, matéria ainda "cursando" e dentro do período. */
export function aulasDoDia(s: AppState, data: string): Aula[] {
  if (!dentroDoPeriodo(data, s.semestre)) return []
  const dia = parseISO(data).getDay()
  return aulasAtivas(s).filter((a) => a.dia === dia).sort((a, b) => a.inicio.localeCompare(b.inicio))
}

/** Posição do bloco na grade em minutos desde 07:00, recortada à janela visível. null = fora da grade. */
export function posicaoBloco(inicio: string, fim: string): { ini: number; dur: number } | null {
  const corta = (m: number) => Math.min(Math.max(m - HORA_INICIAL * 60, 0), JANELA)
  const ini = corta(minutos(inicio))
  const f = corta(minutos(fim))
  return f > ini ? { ini, dur: f - ini } : null
}

/** Linha "agora" em minutos desde 07:00; null fora da janela da grade. */
export function posicaoAgora(agora: Date): number | null {
  const m = agora.getHours() * 60 + agora.getMinutes() - HORA_INICIAL * 60
  return m >= 0 && m <= JANELA ? m : null
}

export type EstadoEntrega = 'entregue' | 'atrasada' | 'pendente'
/** Prova passada não é atrasada (aguarda nota): fica 'pendente' aqui. */
export const estadoEntrega = (e: Entrega, hoje: string): EstadoEntrega =>
  e.entregue ? 'entregue' : estaAtrasada(e, hoje) ? 'atrasada' : 'pendente'

/** "Lista 6 · EDA II" */
export const rotuloEntrega = (e: Entrega) => `${e.titulo} · ${siglaNome(e.materiaId).sigla}`

export interface ItemAgenda {
  chave: string
  ordem: string
  hora: string
  tipo: 'Aula' | TipoEntrega
  titulo: string
  aux: string
  alerta: boolean
}

/** RF-S3: aulas e entregas do dia ordenadas por hora, com o texto auxiliar da direita. */
export function agendaDoDia(s: AppState, data: string, agora: Date): ItemAgenda[] {
  const hoje = toISO(agora)
  const hm = hhmm(agora)
  const aulas: ItemAgenda[] = aulasDoDia(s, data).map((a) => {
    const { sigla, nome } = siglaNome(a.materiaId)
    return {
      chave: a.id, ordem: a.inicio, hora: `${a.inicio}–${a.fim}`, tipo: 'Aula', titulo: `${sigla} · ${nome}`,
      aux: data === hoje && a.fim <= hm ? 'terminou' : [a.sala, a.professor].filter(Boolean).join(' · '),
      alerta: false,
    }
  })
  const entregas: ItemAgenda[] = entregasDoDia(s, data).map((e) => {
    const est = estadoEntrega(e, hoje)
    const n = diffDias(e.data, hoje)
    return {
      chave: e.id, ordem: e.hora || '24:00', hora: e.hora || 'sem horário', tipo: e.tipo, titulo: rotuloEntrega(e),
      aux: est !== 'pendente' ? est : n === 0 ? 'hoje' : n === 1 ? 'amanhã' : textoPeso(e, s.notas),
      alerta: est === 'atrasada',
    }
  })
  return [...aulas, ...entregas].sort((a, b) => a.ordem.localeCompare(b.ordem))
}

const juntar = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`)

/** RF-S5: ["Seg e Qua · 08:00–10:00"] — dias agrupados por mesmo horário. */
export function horariosAgrupados(aulas: Aula[]): string[] {
  const grupos = new Map<string, Set<number>>()
  for (const a of [...aulas].sort((x, y) => x.dia - y.dia || x.inicio.localeCompare(y.inicio))) {
    const k = `${a.inicio}–${a.fim}`
    grupos.set(k, (grupos.get(k) ?? new Set()).add(a.dia))
  }
  return [...grupos].map(([k, dias]) => `${juntar([...dias].map((d) => CURTOS[d]))} · ${k}`)
}

export interface MateriaSemestre { id: string; sigla: string; nome: string; horarios: string[] }

/** Matérias cursando, ordenadas pela primeira aula da semana (sem aula vão para o fim). */
export function materiasDoSemestre(s: AppState): MateriaSemestre[] {
  const primeira = (id: string) =>
    Math.min(...s.aulas.filter((a) => a.materiaId === id).map((a) => a.dia * 1440 + minutos(a.inicio)))
  return materiasCursando(s)
    .map((id) => ({ id, ...siglaNome(id), horarios: horariosAgrupados(s.aulas.filter((a) => a.materiaId === id)) }))
    .sort((a, b) => primeira(a.id) - primeira(b.id) || a.sigla.localeCompare(b.sigla))
}

/** RF-S4: dias do mês exibido com entrega/prova pendente (ponto vermelho). */
export function diasComEntregaPendente(s: AppState, ano: number, mes0: number): Set<string> {
  const prefixo = toISO(new Date(ano, mes0, 1)).slice(0, 7)
  return new Set(entregasAtivas(s).filter((e) => !e.entregue && e.data.startsWith(prefixo)).map((e) => e.data))
}

export interface RascunhoAula { materiaId: string; dia: string; inicio: string; fim: string; sala: string; professor: string }
export type ErrosAula = Partial<Record<keyof RascunhoAula, string>>
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/

/** RF-S7. Chaves na ordem dos campos do formulário (o primeiro erro recebe o foco). */
export function validarAula(r: RascunhoAula, cursando: string[]): ErrosAula {
  const e: ErrosAula = {}
  if (!cursando.includes(r.materiaId)) e.materiaId = 'Escolha uma das matérias que você está cursando.'
  if (!/^[1-6]$/.test(r.dia)) e.dia = 'Escolha o dia da semana.'
  if (!HHMM.test(r.inicio)) e.inicio = 'Informe o horário de início.'
  if (!HHMM.test(r.fim)) e.fim = 'Informe o horário de fim.'
  else if (!e.inicio && minutos(r.fim) <= minutos(r.inicio)) e.fim = 'O fim deve ser depois do início.'
  if (!r.sala.trim()) e.sala = 'Informe a sala.'
  return e
}

/** RF-S8: termina não pode ser antes de começa. null = válido. */
export const validarSemestre = (inicio: string, fim: string): string | null =>
  inicio && fim && fim < inicio ? 'O semestre deve terminar depois de começar.' : null

export const rascunhoDeAula = (a: Aula): RascunhoAula =>
  ({ materiaId: a.materiaId, dia: String(a.dia), inicio: a.inicio, fim: a.fim, sala: a.sala, professor: a.professor })

/** Outra aula no mesmo dia com horário sobreposto (fim == início não conta). `ignorarId` = a própria aula em edição.
 *  Passe só as aulas do semestre atual (`aulasAtivas`): aulas escondidas não contam. */
export function conflitoAula(r: RascunhoAula, aulas: Aula[], ignorarId?: string): Aula | undefined {
  const i = minutos(r.inicio)
  const f = minutos(r.fim)
  return aulas.find((a) => a.id !== ignorarId && String(a.dia) === r.dia && minutos(a.inicio) < f && i < minutos(a.fim))
}
