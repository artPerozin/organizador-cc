// Lógica pura de Ajustes: semestre (próximo rótulo, período, validação), encerramento (decisões) e dados (backup).
import type { AppState, Resultado, Semestre } from '@/domain/types'
import type { Decisao, Proposta } from '@/domain/semestres'
import { entregasAtivas, materiasCursando } from '@/domain/selectors'
import { fmt, fmtNum } from '@/domain/notas'
import { ERRO_NOTA, lerNota } from '@/features/notas/domain'
import { validarSemestre } from '@/features/semana/domain'

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
/** "MFO, COM e EDA II" */
export const juntar = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs.at(-1)}`)
const dataBr = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`

// ---- Semestre ----
/** Semestre seguinte: "2026/2" → "2027/1", "2026/1" → "2026/2". Formato desconhecido → '' (o aluno digita). */
export function proximoRotulo(rotulo: string): string {
  const m = /^(\d{4})\/([12])$/.exec(rotulo.trim())
  if (!m) return ''
  const ano = Number(m[1])
  return m[2] === '1' ? `${ano}/2` : `${ano + 1}/1`
}

/** "de 03/08/2026 a 12/12/2026", "a partir de …", "até …" ou "sem período definido" (lê-se depois de "Aulas"). */
export function textoPeriodo({ inicio, fim }: Pick<Semestre, 'inicio' | 'fim'>): string {
  if (inicio && fim) return `de ${dataBr(inicio)} a ${dataBr(fim)}`
  if (inicio) return `a partir de ${dataBr(inicio)}`
  if (fim) return `até ${dataBr(fim)}`
  return 'sem período definido'
}

export interface FormSemestre { rotulo: string; inicio: string; fim: string }
export type ErrosSemestre = Partial<Record<keyof FormSemestre, string>>

/** Rótulo obrigatório e sem repetir um semestre `usado`; fim ≥ início (mesma regra da Semana). */
export function validarFormSemestre(f: FormSemestre, usados: string[]): ErrosSemestre {
  const e: ErrosSemestre = {}
  const r = f.rotulo.trim()
  if (!r) e.rotulo = 'Dê um nome ao semestre (ex.: 2027/1).'
  else if (usados.includes(r)) e.rotulo = `Já existe um semestre ${r}. Use outro nome.`
  const periodo = validarSemestre(f.inicio, f.fim)
  if (periodo) e.fim = periodo
  return e
}

// ---- Encerrar semestre ----
export interface LinhaEncerramento { materiaId: string; resultado: Resultado | ''; nota: string }
export type ErrosEncerramento = Record<string, { resultado?: string; nota?: string }>

/** Começa pela sugestão (≥ 6,0 ⇒ aprovado) e pela média calculada; sem nota lançada, o aluno decide. */
export const linhasIniciais = (ps: Proposta[]): LinhaEncerramento[] =>
  ps.map((p) => ({ materiaId: p.materiaId, resultado: p.sugestao ?? '', nota: p.media === null ? '' : fmtNum(p.media) }))

/** "Média 7,85" · "Média parcial 7,85 (70% do peso)" · "Nenhuma nota lançada". */
export function textoMedia(p: Proposta, pesoLancado: number): string {
  if (p.media === null) return 'Nenhuma nota lançada'
  return p.completa ? `Média ${fmt(p.media)}` : `Média parcial ${fmt(p.media)} (${fmtNum(pesoLancado)}% do peso)`
}

/** Só as matérias com problema: situação obrigatória; nota final vazia ou de 0 a 10. */
export function validarDecisoes(ls: LinhaEncerramento[]): ErrosEncerramento {
  const e: ErrosEncerramento = {}
  for (const l of ls) {
    const resultado = l.resultado ? undefined : 'Escolha a situação final.'
    const nota = lerNota(l.nota).ok ? undefined : ERRO_NOTA
    if (resultado || nota) e[l.materiaId] = { resultado, nota }
  }
  return e
}

/** Decisões para `encerrarSemestre` (linhas já validadas; as inválidas ficam de fora e o encerramento não acontece). */
export function paraDecisoes(ls: LinhaEncerramento[]): Record<string, Decisao> {
  const out: Record<string, Decisao> = {}
  for (const l of ls) {
    const n = lerNota(l.nota)
    if (l.resultado && n.ok) out[l.materiaId] = { resultado: l.resultado, notaFinal: n.valor }
  }
  return out
}

/** "2 aprovadas, 1 reprovada" (+ ", 1 trancada" se houver). */
export function resumoDecisoes(ls: LinhaEncerramento[]): string {
  const n = (r: Resultado) => ls.filter((l) => l.resultado === r).length
  const partes = [plural(n('aprovado'), 'aprovada', 'aprovadas'), plural(n('reprovado'), 'reprovada', 'reprovadas')]
  if (n('trancado')) partes.push(plural(n('trancado'), 'trancada', 'trancadas'))
  return partes.join(', ')
}

// ---- Dados ----
export const nomeDoBackup = (hoje: string) => `organizador-cc-${hoje}.json`
export const nomeDaQuarentena = (hoje: string) => `organizador-cc-nao-lidos-${hoje}.json`

/** O que o aluno reconhece num conjunto de dados: matérias cursando, entregas delas e semestres encerrados. */
export const resumoDados = (s: AppState) =>
  [plural(materiasCursando(s).length, 'matéria cursando', 'matérias cursando'), plural(entregasAtivas(s).length, 'entrega', 'entregas'),
    plural(s.historico.length, 'semestre no histórico', 'semestres no histórico')].join(', ')

/** Nada cursado nem guardado: só então o app oferece os dados de exemplo. */
export const estaVazio = (s: AppState) =>
  !Object.values(s.status).some((v) => v !== 'none') && !s.aulas.length && !s.entregas.length
  && !Object.values(s.notas).some((l) => l.length) && !Object.keys(s.disciplinas).length && !s.historico.length
