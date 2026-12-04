// Vários semestres: "semestre atual + histórico congelado". Tudo puro; ações no formato (AppState) => AppState.
import type { AppState, Cursada, InfoDisciplina, Resultado, Semestre, SemestreEncerrado } from './types'
import { calc, limpa, passa } from './notas'
import { dadosDaMateria, infoVazia, materia, materiasCursando } from './selectors'
import { novoId } from '@/lib/id'

/** "2026/1" (jan–jul) ou "2026/2" (ago–dez) para a data 'YYYY-MM-DD'. */
export const rotuloDoSemestre = (data: string) => `${data.slice(0, 4)}/${Number(data.slice(5, 7)) <= 7 ? 1 : 2}`
/** Id determinístico derivado do rótulo ("2026/2" → "sem-2026-2"): dois aparelhos chegam ao mesmo id. */
export const idSemestre = (rotulo: string) => `sem-${rotulo.replace(/\W+/g, '-').replace(/^-+|-+$/g, '') || 'atual'}`

const infoEstaVazia = (i: InfoDisciplina) =>
  !i.nome && !i.professor && !i.email && !i.sala && !i.links.length && !i.anotacoes && !i.faltas && i.aulasPrevistas === null

// ---- Encerrar ----
export interface Proposta {
  materiaId: string
  media: number | null // média sobre o peso lançado (mesma regra de Notas); null = nada lançado
  sugestao: Resultado | null // null = sem avaliações lançadas, a pessoa decide
  completa: boolean // pesos somam 100% e não falta nota: a média é final de verdade
}

/** Uma linha por matéria cursando, com a média e o resultado sugerido (≥ MEDIA_MINIMA ⇒ aprovado). */
export const propostaDeEncerramento = (s: AppState): Proposta[] =>
  materiasCursando(s).map((materiaId) => {
    const r = calc(s.notas[materiaId] ?? [])
    const sugestao = r.media === null ? null : passa(r.media) ? 'aprovado' : 'reprovado'
    return { materiaId, media: r.media, sugestao, completa: r.situacao === 'calculado' && r.rw === 0 }
  })

export interface Decisao { resultado: Resultado; notaFinal: number | null }

/** Move aulas, entregas, notas e disciplinas das matérias cursando para o histórico e começa `novo` vazio.
 *  aprovado → 'done'; reprovado/trancado → 'none'. Dados de matérias não cursando ficam onde estão.
 *  Falta decisão para alguma matéria cursando ⇒ estado inalterado. */
export const encerrarSemestre = (resultados: Record<string, Decisao>, novo: Omit<Semestre, 'id'>,
  encerradoEm: string = new Date().toISOString(), idNovo: string = novoId()) => (s: AppState): AppState => {
  const ids = materiasCursando(s)
  if (ids.some((id) => !resultados[id])) return s
  const doSemestre = new Set(ids)
  const sai = <T extends { materiaId: string }>(xs: T[]) => xs.filter((x) => doSemestre.has(x.materiaId))
  const fica = <T extends { materiaId: string }>(xs: T[]) => xs.filter((x) => !doSemestre.has(x.materiaId))
  const semAs = <T,>(r: Record<string, T>) => Object.fromEntries(Object.entries(r).filter(([id]) => !doSemestre.has(id)))
  const cursadas: Cursada[] = ids.map((materiaId) => ({
    materiaId, ...resultados[materiaId], avaliacoes: s.notas[materiaId] ?? [], info: s.disciplinas[materiaId] ?? infoVazia(),
  }))
  const status = { ...s.status }
  for (const c of cursadas) status[c.materiaId] = c.resultado === 'aprovado' ? 'done' : 'none'
  const encerrado: SemestreEncerrado = { ...s.semestre, encerradoEm, arquivado: false, cursadas, aulas: sai(s.aulas), entregas: sai(s.entregas) }
  return {
    ...s, status, semestre: { ...novo, id: idNovo },
    aulas: fica(s.aulas), entregas: fica(s.entregas), notas: semAs(s.notas), disciplinas: semAs(s.disciplinas),
    historico: [...s.historico, encerrado],
  }
}

// ---- Reabrir (desfazer o último encerramento) ----
export type Reabertura =
  | { ok: true; estado: AppState }
  | { ok: false; estado: AppState; motivo: 'sem-historico' | 'semestre-com-dados'; mensagem: string }

/** Inversa de `encerrarSemestre` (a menos da forma canônica: lista/ficha vazia = chave ausente).
 *  Só com o semestre atual vazio: nenhuma aula, entrega, avaliação ou ficha nas matérias cursando
 *  nem nas que voltariam (para nada ser sobrescrito ou misturado). */
export function reabrirUltimoSemestre(s: AppState): Reabertura {
  const ultimo = s.historico.at(-1)
  if (!ultimo) return { ok: false, estado: s, motivo: 'sem-historico', mensagem: 'Não há semestre encerrado para reabrir.' }
  const envolvidas = new Set([...materiasCursando(s), ...ultimo.cursadas.map((c) => c.materiaId)])
  let aulas = 0, entregas = 0, avaliacoes = 0, fichas = 0
  for (const id of envolvidas) {
    const d = dadosDaMateria(s, id)
    aulas += d.aulas; entregas += d.entregas; avaliacoes += d.avaliacoes
    if (s.disciplinas[id] && !infoEstaVazia(s.disciplinas[id])) fichas++ // ficha criada e esvaziada não é dado
  }
  if (aulas + entregas + avaliacoes + fichas > 0) {
    return {
      ok: false, estado: s, motivo: 'semestre-com-dados',
      mensagem: `Para reabrir ${ultimo.rotulo}, o semestre atual precisa estar vazio. Ele já tem ${aulas} aula(s), ${entregas} entrega(s), ${avaliacoes} avaliação(ões) e ${fichas} ficha(s) de disciplina.`,
    }
  }
  const status = { ...s.status }
  const notas = { ...s.notas }
  const disciplinas = { ...s.disciplinas }
  for (const c of ultimo.cursadas) {
    status[c.materiaId] = 'doing'
    if (c.avaliacoes.length) notas[c.materiaId] = c.avaliacoes
    if (!infoEstaVazia(c.info)) disciplinas[c.materiaId] = c.info
  }
  return {
    ok: true,
    estado: {
      ...s, status, notas, disciplinas,
      semestre: { id: ultimo.id, rotulo: ultimo.rotulo, inicio: ultimo.inicio, fim: ultimo.fim },
      aulas: [...s.aulas, ...ultimo.aulas], entregas: [...s.entregas, ...ultimo.entregas],
      historico: s.historico.slice(0, -1),
    },
  }
}

/** Arquivar só esconde da lista padrão; nunca apaga. */
export const alternarArquivado = (id: string) => (s: AppState): AppState =>
  ({ ...s, historico: s.historico.map((h) => (h.id === id ? { ...h, arquivado: !h.arquivado } : h)) })

// ---- Seletores do histórico ----
/** Todas as tentativas da matéria, em ordem cronológica (inclui semestres arquivados). */
export const historicoDaMateria = (s: AppState, materiaId: string) =>
  s.historico.flatMap((semestre) => semestre.cursadas.filter((c) => c.materiaId === materiaId).map((cursada) => ({ semestre, cursada })))

/** Σ notaFinal×créditos / Σ créditos nas cursadas com nota final. Aprovadas sempre; reprovadas só se pedido;
 *  trancadas nunca. null = nenhuma cursada conta. */
export function mediaPonderada(s: AppState, { incluirReprovacoes }: { incluirReprovacoes: boolean }): number | null {
  let soma = 0, creditos = 0
  for (const sem of s.historico) for (const c of sem.cursadas) {
    if (c.notaFinal === null || c.resultado === 'trancado' || (c.resultado === 'reprovado' && !incluirReprovacoes)) continue
    const k = materia(c.materiaId)?.creditos ?? 0
    soma += c.notaFinal * k
    creditos += k
  }
  return creditos ? limpa(soma / creditos) : null
}

/** Créditos por semestre encerrado: aprovados e cursados (sem contar trancadas). */
export const creditosPorSemestre = (s: AppState) =>
  s.historico.map((sem) => {
    const k = (c: Cursada) => materia(c.materiaId)?.creditos ?? 0
    const contam = sem.cursadas.filter((c) => c.resultado !== 'trancado')
    return {
      id: sem.id, rotulo: sem.rotulo,
      aprovados: contam.filter((c) => c.resultado === 'aprovado').reduce((a, c) => a + k(c), 0),
      cursados: contam.reduce((a, c) => a + k(c), 0),
    }
  })
