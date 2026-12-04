// Lógica pura da frente Semana. "Hoje"/"agora" sempre chegam por parâmetro (testável).
import type { AppState, Aula, Entrega, Semestre } from '@/domain/types'
import { aulasAtivas, entregasDoDia, infoDisciplina, materiasCursando, nomeMateria, siglaMateria, textoPeso } from '@/domain/selectors'
import { addDias, diaMes, diffDias, inicioSemana, parseISO, toISO } from '@/lib/datas'
import { estadoDe, textoRelativo, type Estado } from '@/features/entregas/domain'

/** Índice = Aula['dia'] (1=Seg … 6=Sáb). */
export const NOMES_DIA = ['', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const CURTOS = ['', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

export const minutos = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
const doisDig = (n: number) => String(n).padStart(2, '0')
const paraHora = (m: number) => `${doisDig(Math.floor(m / 60))}:${doisDig(m % 60)}`
export const hhmm = (d: Date) => paraHora(d.getHours() * 60 + d.getMinutes())

// ---- Semana navegada ----
/** Segunda da semana que a tela abre. No domingo, a que começa amanhã (quem planeja no domingo quer a semana que vem). */
export const semanaInicial = (hoje: string) => (parseISO(hoje).getDay() === 0 ? addDias(hoje, 1) : inicioSemana(hoje))

/** Número da semana ISO 8601 (a semana é do ano da sua quinta-feira). */
export function numeroSemana(seg: string): number {
  const qui = addDias(inicioSemana(seg), 3)
  return Math.floor(diffDias(qui, `${qui.slice(0, 4)}-01-01`) / 7) + 1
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
/** A semana inteira (Seg–Dom) cai fora do período definido. */
export const semanaForaDoPeriodo = (seg: string, sem: Semestre) =>
  !!((sem.fim && seg > sem.fim) || (sem.inicio && addDias(seg, 6) < sem.inicio))

/** Aulas que acontecem na data: dia da semana certo, matéria ainda "cursando" e dentro do período. */
export function aulasDoDia(s: AppState, data: string): Aula[] {
  if (!dentroDoPeriodo(data, s.semestre)) return []
  const dia = parseISO(data).getDay()
  return aulasAtivas(s).filter((a) => a.dia === dia).sort((a, b) => a.inicio.localeCompare(b.inicio))
}

/** Sala e professor exibidos: os da aula; vazios, os da ficha da disciplina. */
export const salaDaAula = (s: AppState, a: Aula) => a.sala || infoDisciplina(s, a.materiaId).sala
export const professorDaAula = (s: AppState, a: Aula) => a.professor || infoDisciplina(s, a.materiaId).professor

/** Aula já terminou (dia passado ou hoje depois do fim). */
export const encerrada = (a: Aula, data: string, agora: Date) => {
  const hoje = toISO(agora)
  return data < hoje || (data === hoje && a.fim <= hhmm(agora))
}

// ---- Grade ----
export interface Faixa { ini: number; fim: number } // horas cheias [ini, fim)

/** Grade recortada ao intervalo real das aulas: da primeira −1 h à última +1 h (dentro de 0–24). Sem aulas: 08–18. */
export function faixaHoras(aulas: Aula[]): Faixa {
  if (!aulas.length) return { ini: 8, fim: 18 }
  return {
    ini: Math.max(0, Math.floor(Math.min(...aulas.map((a) => minutos(a.inicio))) / 60) - 1),
    fim: Math.min(24, Math.ceil(Math.max(...aulas.map((a) => minutos(a.fim))) / 60) + 1),
  }
}
export const horasDaFaixa = ({ ini, fim }: Faixa) => Array.from({ length: fim - ini }, (_, i) => paraHora((ini + i) * 60))

/** Posição do bloco em minutos desde o início da faixa, recortada a ela. null = fora. */
export function posicaoBloco(inicio: string, fim: string, faixa: Faixa): { ini: number; dur: number } | null {
  const corta = (m: number) => Math.min(Math.max(m - faixa.ini * 60, 0), (faixa.fim - faixa.ini) * 60)
  const ini = corta(minutos(inicio))
  const f = corta(minutos(fim))
  return f > ini ? { ini, dur: f - ini } : null
}

/** Linha "agora" em minutos desde o início da faixa; null fora dela. */
export function posicaoAgora(agora: Date, faixa: Faixa): number | null {
  const m = agora.getHours() * 60 + agora.getMinutes() - faixa.ini * 60
  return m >= 0 && m <= (faixa.fim - faixa.ini) * 60 ? m : null
}

export interface Posicionada { aula: Aula; col: number; cols: number }
/** Aulas sobrepostas ficam lado a lado: cada grupo de aulas que se encostam no tempo divide a largura em colunas
 *  (a aula vai para a primeira coluna livre). Aula que só encosta (fim == início da outra) não divide. */
export function emColunas(aulas: Aula[]): Posicionada[] {
  const ord = [...aulas].sort((a, b) => minutos(a.inicio) - minutos(b.inicio) || minutos(a.fim) - minutos(b.fim))
  const todas: Posicionada[] = []
  let grupo: Posicionada[] = []
  let fins: number[] = [] // fim da última aula de cada coluna do grupo
  let fimGrupo = -1
  const fechar = () => { for (const p of grupo) p.cols = fins.length; grupo = []; fins = [] }
  for (const aula of ord) {
    const i = minutos(aula.inicio)
    const f = minutos(aula.fim)
    if (i >= fimGrupo) fechar()
    let col = fins.findIndex((x) => x <= i)
    if (col < 0) col = fins.push(f) - 1
    else fins[col] = f
    const p = { aula, col, cols: 1 }
    grupo.push(p)
    todas.push(p)
    fimGrupo = Math.max(fimGrupo, f)
  }
  fechar()
  return todas
}

// ---- Agenda ----
export interface ItemAgenda {
  chave: string
  ordem: string
  hora: string
  aula?: Aula
  entrega?: Entrega
  titulo: string
  aux: string
  /** aula encerrada ou estado da entrega */
  estado: 'encerrada' | Estado | ''
}

/** RF-S3: aulas e entregas do dia por hora (entrega sem hora vai para o fim do dia), com o texto auxiliar. */
export function agendaDoDia(s: AppState, data: string, agora: Date): ItemAgenda[] {
  const hoje = toISO(agora)
  const aulas: ItemAgenda[] = aulasDoDia(s, data).map((a) => {
    const fim = encerrada(a, data, agora)
    return {
      chave: a.id, ordem: a.inicio, hora: `${a.inicio}–${a.fim}`, aula: a,
      titulo: `${siglaMateria(s, a.materiaId)} · ${nomeMateria(s, a.materiaId)}`,
      aux: [salaDaAula(s, a), professorDaAula(s, a), fim && data === hoje ? 'encerrada' : ''].filter(Boolean).join(' · '),
      estado: fim ? 'encerrada' : '',
    }
  })
  const entregas: ItemAgenda[] = entregasDoDia(s, data).map((e) => {
    const est = estadoDe(e, hoje)
    const n = diffDias(e.data, hoje)
    return {
      chave: e.id, ordem: e.hora || '24:00', hora: e.hora || 'fim do dia', entrega: e,
      titulo: `${e.titulo} · ${siglaMateria(s, e.materiaId)}`,
      aux: [est !== 'pendente' ? textoRelativo(e, hoje) : n === 0 ? 'hoje' : n === 1 ? 'amanhã' : '', textoPeso(e, s.notas)].filter(Boolean).join(' · '),
      estado: est,
    }
  })
  return [...aulas, ...entregas].sort((a, b) => a.ordem.localeCompare(b.ordem))
}

/** Onde entra a linha "agora" na agenda de hoje: antes do primeiro item que ainda não começou. */
export const indiceAgora = (itens: ItemAgenda[], agora: Date) => {
  const i = itens.findIndex((x) => x.ordem > hhmm(agora))
  return i < 0 ? itens.length : i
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
  const aulas = aulasAtivas(s)
  const primeira = (id: string) => Math.min(...aulas.filter((a) => a.materiaId === id).map((a) => a.dia * 1440 + minutos(a.inicio)))
  return materiasCursando(s)
    .map((id) => ({ id, sigla: siglaMateria(s, id), nome: nomeMateria(s, id), horarios: horariosAgrupados(aulas.filter((a) => a.materiaId === id)) }))
    .sort((a, b) => primeira(a.id) - primeira(b.id) || a.sigla.localeCompare(b.sigla))
}

// ---- Mini calendário ----
export interface CelulaMes { data: string; doMes: boolean }
/** Mês em semanas Seg–Dom (alinhadas com a semana da tela), com os dias vizinhos. mes0: 0–11. */
export function gradeDoMesSeg(ano: number, mes0: number): CelulaMes[] {
  const ini = inicioSemana(toISO(new Date(ano, mes0, 1)))
  const fim = addDias(inicioSemana(toISO(new Date(ano, mes0 + 1, 0))), 6)
  return Array.from({ length: diffDias(fim, ini) + 1 }, (_, i) => {
    const data = addDias(ini, i)
    return { data, doMes: parseISO(data).getMonth() === mes0 }
  })
}

/** Marca do dia no mini calendário: 'atrasada' (vermelho, só atraso) > 'pendente' (neutro) > null. */
export function marcaDoDia(s: AppState, data: string, hoje: string): 'atrasada' | 'pendente' | null {
  const es = entregasDoDia(s, data).filter((e) => !e.entregue)
  return es.some((e) => estadoDe(e, hoje) === 'atrasada') ? 'atrasada' : es.length ? 'pendente' : null
}

// ---- Diálogo da aula ----
export interface RascunhoAula { materiaId: string; dia: string; inicio: string; fim: string; sala: string; professor: string }
export type ErrosAula = Partial<Record<keyof RascunhoAula, string>>
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/

/** RF-S7 (sala e professor opcionais: vazios, valem os da ficha da disciplina). Chaves na ordem dos campos. */
export function validarAula(r: RascunhoAula, cursando: string[]): ErrosAula {
  const e: ErrosAula = {}
  if (!cursando.includes(r.materiaId)) e.materiaId = 'Escolha uma das matérias que você está cursando.'
  if (!/^[1-6]$/.test(r.dia)) e.dia = 'Escolha o dia da semana.'
  if (!HHMM.test(r.inicio)) e.inicio = 'Informe o horário de início.'
  if (!HHMM.test(r.fim)) e.fim = 'Informe o horário de fim.'
  else if (!e.inicio && minutos(r.fim) <= minutos(r.inicio)) e.fim = 'O fim deve ser depois do início.'
  return e
}

/** RF-S8: termina não pode ser antes de começa. null = válido. (Usado pelos Ajustes.) */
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

/** Primeiro horário livre da matéria no dia: com a duração das outras aulas dela (senão 2 h), tentando antes os
 *  horários em que ela já tem aula, depois de 30 em 30 min das 07:00 (terminando até 23:00). Sem vaga: 08:00–10:00. */
export function horarioLivre(aulas: Aula[], materiaId: string, dia: string, ignorarId?: string): { inicio: string; fim: string } {
  const dela = aulas.filter((a) => a.materiaId === materiaId && a.id !== ignorarId)
  const dur = dela.length ? minutos(dela[0].fim) - minutos(dela[0].inicio) : 120
  const tentativas = [...dela.map((a) => minutos(a.inicio)), ...Array.from({ length: 32 }, (_, i) => 7 * 60 + i * 30)]
  const livre = tentativas.find((i) => i + dur <= 23 * 60 &&
    !conflitoAula({ materiaId, dia, inicio: paraHora(i), fim: paraHora(i + dur), sala: '', professor: '' }, aulas, ignorarId))
  return livre === undefined ? { inicio: '08:00', fim: '10:00' } : { inicio: paraHora(livre), fim: paraHora(livre + dur) }
}

/** Padrões de "+ Aula": a matéria com menos aulas cadastradas, segunda-feira, no primeiro horário livre. */
export function rascunhoNovaAula(s: AppState): RascunhoAula {
  const aulas = aulasAtivas(s)
  const cursando = materiasCursando(s)
  const quantas = (id: string) => aulas.filter((a) => a.materiaId === id).length
  const materiaId = [...cursando].sort((a, b) => quantas(a) - quantas(b))[0] ?? ''
  return { materiaId, dia: '1', ...horarioLivre(aulas, materiaId, '1'), sala: '', professor: '' }
}
