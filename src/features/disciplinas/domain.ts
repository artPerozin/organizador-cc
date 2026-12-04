// Lógica pura de Disciplinas (RF-D1): links, frequência em texto, aulas previstas, nomes exibidos.
import type { AppState, Aula } from '@/domain/types'
import { aulasAtivas, entregasAtivas, infoDisciplina, materia, nomeMateria, siglaMateria } from '@/domain/selectors'
import { atualizarDisciplina, aulasPrevistas, type Frequencia, type TomFaltas } from '@/domain/disciplinas'

export type Leitura<T> = { ok: true; valor: T } | { ok: false; erro: string }

/** Sigla e nome sem repetir: optativa com nome próprio vira "Computação Gráfica" + "Optativa I". */
export function nomesExibidos(s: AppState, id: string) {
  const sigla = siglaMateria(s, id), nome = nomeMateria(s, id)
  return { sigla, nome: nome !== sigla ? nome : (materia(id)?.nome ?? '') }
}

// ---- Links ----
export const SUGESTOES_ROTULO = ['Moodle', 'Plano de ensino', 'Drive', 'Grupo']
export const ERRO_URL_VAZIA = 'Cole o endereço do link.'
export const ERRO_URL = 'Use um endereço da web, com http:// ou https:// (ex.: moodle.udesc.br).'
export const ERRO_ROTULO = 'Dê um nome ao link (ex.: Moodle).'

/** Só http(s). Sem esquema ganha https:// ("moodle.udesc.br/…"); outros esquemas (javascript:, mailto:, ftp://) são recusados. */
export function normalizarUrl(texto: string): Leitura<string> {
  const t = texto.trim()
  if (!t) return { ok: false, erro: ERRO_URL_VAZIA }
  if (/\s/.test(t)) return { ok: false, erro: ERRO_URL }
  let candidato = t
  if (!/^https?:\/\//i.test(t)) {
    if (/^[a-z][a-z\d+-]*:(?!\d)/i.test(t)) return { ok: false, erro: ERRO_URL } // esquema que não é web (":porta" passa)
    candidato = `https://${t.replace(/^\/+/, '')}`
  }
  try {
    const u = new URL(candidato)
    const hostValido = u.hostname.includes('.') || u.hostname === 'localhost'
    return /^https?:$/.test(u.protocol) && hostValido ? { ok: true, valor: u.href } : { ok: false, erro: ERRO_URL }
  } catch {
    return { ok: false, erro: ERRO_URL }
  }
}

/** "moodle.udesc.br" (sem www.) — exibido ao lado do rótulo. */
export const hostDe = (url: string) => {
  try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url }
}

/** Rótulo deduzido do endereço quando o aluno não escreve um. */
export function rotuloSugerido(url: string): string {
  const host = hostDe(url)
  if (host.includes('moodle')) return 'Moodle'
  if (/^(drive|docs)\.google\./.test(host)) return 'Drive'
  if (/whatsapp|telegram|discord|^t\.me$/.test(host)) return 'Grupo'
  return host
}

// ---- E-mail e total de aulas ----
export const ERRO_EMAIL = 'Confira o e-mail (ex.: nome@udesc.br).'
export const lerEmail = (t: string): Leitura<string> =>
  !t.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t.trim()) ? { ok: true, valor: t.trim() } : { ok: false, erro: ERRO_EMAIL }

export const ERRO_TOTAL = 'Digite um número inteiro de aulas, de 1 a 999 (ex.: 36).'
/** "" = voltar ao cálculo (null). */
export function lerTotalAulas(t: string): Leitura<number | null> {
  const s = t.trim()
  if (!s) return { ok: true, valor: null }
  const n = /^\d{1,3}$/.test(s) ? Number(s) : 0
  return n >= 1 ? { ok: true, valor: n } : { ok: false, erro: ERRO_TOTAL }
}

// ---- Frequência ----
export const TOM_FALTAS: Record<TomFaltas, 'ok' | 'warn' | 'danger'> = { ok: 'ok', atencao: 'warn', risco: 'danger', estourou: 'danger' }

/** "pode faltar mais N" / "no limite" / "passou do limite"; sem total de aulas não dá para saber. */
export function textoFrequencia(f: Frequencia): string {
  if (f.restam === null) return 'limite desconhecido'
  if (f.restam > 0) return `pode faltar mais ${f.restam}`
  if (f.restam === 0) return 'no limite'
  return `passou do limite (${-f.restam} a mais)`
}

/** "3 de 9" (faltas de quantas pode ter) ou só "3" sem total de aulas. */
export const faltasCurto = (f: Frequencia) => (f.limite === null ? `${f.faltas}` : `${f.faltas} de ${f.limite}`)

/** De onde vem o total de aulas: digitado, calculado (aulas por semana × semanas) ou impossível de calcular. */
export function origemPrevistas(s: AppState, id: string) {
  const porSemana = aulasAtivas(s).filter((a) => a.materiaId === id).length
  const calculado = aulasPrevistas(atualizarDisciplina(id, { aulasPrevistas: null })(s), id)
  return {
    digitado: infoDisciplina(s, id).aulasPrevistas, calculado, porSemana,
    semanas: calculado !== null && porSemana ? calculado / porSemana : null,
    temPeriodo: !!(s.semestre.inicio && s.semestre.fim),
  }
}

// ---- Neste semestre ----
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
/** "Seg 08:00–10:00 · F-205", na ordem da semana. Sala da aula ou, sem ela, a sala padrão da disciplina. */
export function horarios(s: AppState, id: string): string[] {
  const sala = infoDisciplina(s, id).sala
  return aulasAtivas(s).filter((a) => a.materiaId === id)
    .sort((a: Aula, b: Aula) => a.dia - b.dia || a.inicio.localeCompare(b.inicio))
    .map((a) => `${DIAS[a.dia]} ${a.inicio}–${a.fim}${a.sala || sala ? ` · ${a.sala || sala}` : ''}`)
}

export const entregasPendentes = (s: AppState, id: string) => entregasAtivas(s).filter((e) => e.materiaId === id && !e.entregue).length
