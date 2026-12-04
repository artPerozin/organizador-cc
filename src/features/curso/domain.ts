// Lógica pura da tela Curso: resumo do cabeçalho e linhas do Histórico. As regras do Mapa ficam em features/mapa/domain.ts.
import type { AppState, Cursada, Resultado } from '@/domain/types'
import { CURRICULO } from '@/data/curriculo'
import { fmt } from '@/domain/notas'
import { materia } from '@/domain/selectors'
import { creditosPorSemestre, historicoDaMateria } from '@/domain/semestres'
import type { Tom } from '@/ui/Pill'
import type { Calculo } from '@/features/mapa/domain'

const n = (x: number, um: string, varios: string) => `${x} ${x === 1 ? um : varios}`

/** Linha de contexto do cabeçalho: "84 de 214 créditos · 21 cursadas · 3 cursando". */
export const textoResumo = (c: Calculo) =>
  `${c.creditos} de ${c.total} créditos · ${n(c.contagem.done, 'cursada', 'cursadas')} · ${c.contagem.doing} cursando`

/** Nota final como no boletim: "7,8", "8,0", "7,85". */
export const fmtNota = (x: number) => fmt(x).replace(/0$/, '')

export const RESULTADO: Record<Resultado, { rotulo: string; tom: Tom }> = {
  aprovado: { rotulo: 'Aprovado', tom: 'ok' },
  reprovado: { rotulo: 'Reprovado', tom: 'bad' },
  trancado: { rotulo: 'Trancado', tom: 'neutro' },
}

/** "Cursei em 2026/2 · 7,8 · aprovado" · "Tranquei em 2026/1". */
export function fraseTentativa(rotulo: string, c: Cursada): string {
  if (c.resultado === 'trancado') return `Tranquei em ${rotulo}`
  return [`Cursei em ${rotulo}`, c.notaFinal === null ? '' : fmtNota(c.notaFinal), c.resultado].filter(Boolean).join(' · ')
}

/** Tentativas da matéria, mais recente primeiro, já em frase. */
export const tentativas = (s: AppState, id: string) =>
  historicoDaMateria(s, id).reverse().map(({ semestre, cursada }) => fraseTentativa(semestre.rotulo, cursada))

/** Nome exibido no curso: o da ficha atual, senão o dado à optativa num semestre encerrado, senão o do currículo. */
export const nomeNoCurso = (s: AppState, id: string) =>
  s.disciplinas[id]?.nome || historicoDaMateria(s, id).map((h) => h.cursada.info.nome).filter(Boolean).at(-1) || materia(id)?.nome || id

/** Nome de uma linha do histórico (fotografia: usa o nome guardado na ficha congelada). */
export const nomeDaCursada = (c: Cursada) => c.info.nome || materia(c.materiaId)?.nome || c.materiaId
export const creditosDe = (id: string) => materia(id)?.creditos ?? 0

/** Semestres encerrados, mais recente primeiro, com os créditos de cada um; arquivados à parte. */
export function semestresDoHistorico(s: AppState) {
  const todos = creditosPorSemestre(s).map((k, i) => ({ sem: s.historico[i], aprovados: k.aprovados, cursados: k.cursados })).reverse()
  return { ativos: todos.filter((x) => !x.sem.arquivado), arquivados: todos.filter((x) => x.sem.arquivado) }
}

/** Marcadas como "Cursei" sem aprovação no histórico (quem já usava o app antes do histórico): entram na conta de créditos. */
export function cursadasSemHistorico(s: AppState) {
  const aprovadas = new Set(s.historico.flatMap((h) => h.cursadas.filter((c) => c.resultado === 'aprovado').map((c) => c.materiaId)))
  const materias = CURRICULO.filter((c) => s.status[c.id] === 'done' && !aprovadas.has(c.id))
  return { materias, creditos: materias.reduce((a, c) => a + c.creditos, 0) }
}

/** Só abre link http(s): o endereço vem de dado digitado/importado (nada de `javascript:`). */
export const linkSeguro = (url: string) => /^https?:\/\//i.test(url.trim())
