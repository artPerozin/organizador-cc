// Lógica pura da tela Hoje. "Agora" chega sempre por parâmetro (testável com relógio fixo).
import type { AppState, Aula, Entrega } from '@/domain/types'
import {
  aguardandoNota, entregasAtivas, entregasDoDia, infoDisciplina, materiasCursando, nomeMateria, porPrazo, prazo, siglaMateria,
} from '@/domain/selectors'
import { calc, fmt, fmtNum, passa, type Resumo, type TomNota } from '@/domain/notas'
import { frequencia, type Frequencia, type TomFaltas } from '@/domain/disciplinas'
import { addDias, diaMes, diaSemanaCurto, diaSemanaLongo, diffDias, toISO } from '@/lib/datas'
import { aulasDoDia, hhmm } from '@/features/semana/domain'

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** Rótulo-olho do herói: "Sexta · 04 dez · 2026/2" (o CSS põe em maiúsculas). */
export const olhoDoDia = (data: string, rotulo: string) =>
  `${diaSemanaLongo(data)} · ${data.slice(8, 10)} ${MESES[Number(data.slice(5, 7)) - 1]} · ${rotulo}`

/** "hoje", "amanhã", "ontem" ou "seg 07/12". */
export function diaRelativo(data: string, ref: string): string {
  const n = diffDias(data, ref)
  if (n === 0) return 'hoje'
  if (n === 1) return 'amanhã'
  if (n === -1) return 'ontem'
  return `${diaSemanaCurto(data).toLowerCase()} ${diaMes(data)}`
}
/** "amanhã · 23:59", "seg 07/12" (sem hora). */
export const quando = (e: Entrega, ref: string) => diaRelativo(e.data, ref) + (e.hora ? ` · ${e.hora}` : '')
/** Em frase corrida: "seg 07/12 às 23:59". */
export const quandoFrase = (e: Entrega, ref: string) => diaRelativo(e.data, ref) + (e.hora ? ` às ${e.hora}` : '')

/** Uma casa, arredondando para cima (o que o aluno precisa tirar nunca sai menor do que é): 6,333 → "6,4". */
export const umaCasa = (x: number) => (Math.ceil(x * 10 - 1e-9) / 10).toFixed(1).replace('.', ',')

/** "Lista 6 · EDA II" (sigla respeita o nome dado à optativa). */
export const rotuloEntrega = (s: AppState, e: Entrega) => `${e.titulo} · ${siglaMateria(s, e.materiaId)}`

// Sala e professor: os da aula; vazio = os da ficha da disciplina.
export const salaDa = (s: AppState, a: Aula) => a.sala || infoDisciplina(s, a.materiaId).sala
export const professorDa = (s: AppState, a: Aula) => a.professor || infoDisciplina(s, a.materiaId).professor

/** Próxima entrega pendente com prazo a partir de agora (entrega sem hora vale até o fim do dia). */
export function proximaEntrega(s: AppState, agora: Date): Entrega | undefined {
  const ja = `${toISO(agora)} ${hhmm(agora)}`
  return entregasAtivas(s).filter((e) => !e.entregue && prazo(e) >= ja).sort(porPrazo)[0]
}

/** A frase que importa no herói: aula em andamento › próxima aula de hoje › "Sem mais aulas hoje" › (dia sem aula) próxima entrega. */
export function fraseDoDia(s: AppState, agora: Date): string {
  if (!materiasCursando(s).length) return 'Sem aulas nem entregas por enquanto.'
  const hm = hhmm(agora)
  const aulas = aulasDoDia(s, toISO(agora))
  const onde = (a: Aula) => (salaDa(s, a) ? ` · ${salaDa(s, a)}` : '')
  const em = aulas.find((a) => a.inicio <= hm && hm < a.fim)
  if (em) return `Agora: ${siglaMateria(s, em.materiaId)} até ${em.fim}${onde(em)}`
  const prox = aulas.find((a) => a.inicio > hm)
  if (prox) return `Próxima aula: ${siglaMateria(s, prox.materiaId)} às ${prox.inicio}${onde(prox)}`
  if (aulas.length) return 'Sem mais aulas hoje.'
  const e = proximaEntrega(s, agora)
  return e ? `Sem aulas hoje. Próxima entrega: ${rotuloEntrega(s, e)}, ${quandoFrase(e, toISO(agora))}.`
    : 'Sem aulas hoje e nada marcado.'
}

// ---- Agenda de hoje (linha do tempo) ----
export type EstadoAula = 'encerrada' | 'agora' | 'depois'
export type ItemDia =
  | { tipo: 'aula'; chave: string; hora: string; aula: Aula; sala: string; professor: string; estado: EstadoAula; podeFaltar: boolean }
  | { tipo: 'entrega'; chave: string; hora: string; entrega: Entrega; passou: boolean } // passou = prova cuja hora já chegou

/** Aulas e entregas pendentes de hoje por hora (sem hora = fim do dia). `agoraEm` = posição da marca "agora" na lista. */
export function agendaDeHoje(s: AppState, agora: Date): { itens: ItemDia[]; agoraEm: number } {
  const hoje = toISO(agora)
  const hm = hhmm(agora)
  const aulas: ItemDia[] = aulasDoDia(s, hoje).map((a) => ({
    tipo: 'aula', chave: a.id, hora: a.inicio, aula: a, sala: salaDa(s, a), professor: professorDa(s, a),
    estado: a.fim <= hm ? 'encerrada' : a.inicio <= hm ? 'agora' : 'depois', podeFaltar: a.inicio <= hm,
  }))
  const entregas: ItemDia[] = entregasDoDia(s, hoje).filter((e) => !e.entregue)
    .map((e) => ({ tipo: 'entrega', chave: e.id, hora: e.hora, entrega: e, passou: e.tipo === 'Prova' && !!e.hora && e.hora <= hm }))
  const chave = (i: ItemDia) => i.hora || '24:00'
  const itens = [...aulas, ...entregas].sort((a, b) => chave(a).localeCompare(chave(b)))
  return { itens, agoraEm: itens.filter((i) => chave(i) <= hm).length }
}

// ---- Listas ----
/** Entregas pendentes de amanhã até hoje+7, por prazo (as de hoje estão na agenda). */
export const proximos7Dias = (s: AppState, hoje: string) =>
  entregasAtivas(s).filter((e) => !e.entregue && e.data > hoje && e.data <= addDias(hoje, 7)).sort(porPrazo)

const avaliacaoDa = (s: AppState, e: Entrega) =>
  (e.avaliacaoId ? s.notas[e.materiaId]?.find((a) => a.id === e.avaliacaoId) : undefined)

/** Provas passadas sem nota: não marcadas e sem nota na avaliação vinculada (se tiver). */
export const aguardandoNotaHoje = (s: AppState, hoje: string) =>
  entregasAtivas(s).filter((e) => aguardandoNota(e, hoje) && (avaliacaoDa(s, e)?.nota ?? null) === null).sort(porPrazo)

/** true se a entrega aponta para uma avaliação que existe (dá para lançar a nota aqui mesmo). */
export const temAvaliacao = (s: AppState, e: Entrega) => !!avaliacaoDa(s, e)

/** Para prova com avaliação vinculada: "precisa de 4,9" (média no que falta da matéria); '' quando não dá para saber. */
export function precisaDe(s: AppState, e: Entrega): string {
  if (e.tipo !== 'Prova' || !temAvaliacao(s, e)) return ''
  const r = calc(s.notas[e.materiaId] ?? [])
  if (r.situacao !== 'calculado' || r.need === null) return ''
  if (r.need <= 0) return 'já garantiu a média'
  if (r.need > 10) return '6,0 fora de alcance'
  return `precisa de ${umaCasa(r.need)}`
}

// ---- Suas matérias ----
export interface LinhaMateria {
  id: string
  sigla: string
  nome: string
  mensagem: string // "precisa de 6,4 no que falta (50%)", "já garantiu a média"…
  tom: TomNota
  garantido: number | null // pontos já garantidos (0–10) quando a conta fecha; null = sem conclusão
  faltas: string // "3 de 9 faltas", "2 faltas", "sem faltas"
  tomFaltas: TomFaltas
  risco: number
}

/** Mensagem curta, na voz do aluno, a partir do resumo de `calc`. */
export function mensagemNotas(r: Resumo): string {
  if (r.situacao === 'sem-peso') return 'nenhuma avaliação com peso ainda'
  if (r.situacao === 'pesos') return `pesos somam ${fmtNum(r.tw)}%, sem conclusão`
  if (r.need === null) return `média final ${fmt(r.g)}${passa(r.g) ? '' : ', abaixo de 6,0'}`
  if (r.need <= 0) return 'já garantiu a média'
  if (r.need > 10) return 'não alcança 6,0 só com o que falta'
  return `precisa de ${umaCasa(r.need)} no que falta (${fmtNum(r.rw)}%)`
}

/** "3 de 9 faltas" (com o limite de 25%), "2 faltas" ou "sem faltas"; perto do limite diz quanto sobra. */
export function textoFaltas(f: Frequencia): string {
  if (f.limite === null) return f.faltas ? `${f.faltas} ${f.faltas === 1 ? 'falta' : 'faltas'}` : 'sem faltas'
  const base = `${f.faltas} de ${f.limite} faltas`
  if (f.tom === 'estourou') return `${base}, passou do limite`
  if (f.tom === 'risco') return `${base}, no limite`
  if (f.tom === 'atencao') return `${base}, só pode mais ${f.restam}`
  return base
}

const RISCO_NOTA: Record<TomNota, number> = { bad: 3, warn: 2, neutro: 1, ok: 0 }
const RISCO_FALTA: Record<TomFaltas, number> = { estourou: 3, risco: 3, atencao: 2, ok: 0 }

/** Uma linha por matéria cursando, da mais arriscada para a mais tranquila (empate: quem precisa de mais nota primeiro). */
export function suasMaterias(s: AppState): LinhaMateria[] {
  const linhas = materiasCursando(s).map((id) => {
    const r = calc(s.notas[id] ?? [])
    const f = frequencia(s, id)
    return {
      linha: {
        id, sigla: siglaMateria(s, id), nome: nomeMateria(s, id), mensagem: mensagemNotas(r), tom: r.tom,
        garantido: r.situacao === 'calculado' ? r.g : null, faltas: textoFaltas(f), tomFaltas: f.tom,
        risco: Math.max(RISCO_NOTA[r.tom], RISCO_FALTA[f.tom]),
      },
      need: r.situacao === 'calculado' && r.need !== null ? r.need : -Infinity,
    }
  })
  return linhas.sort((a, b) => b.linha.risco - a.linha.risco || (b.need > a.need ? 1 : b.need < a.need ? -1 : 0)).map((x) => x.linha)
}
