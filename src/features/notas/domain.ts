// Lógica pura de Notas (RF-N3…N8). O cálculo da média mora em domain/notas (compartilhado).
import type { AppState, Avaliacao, Entrega } from '@/domain/types'
import { fmt, fmtNum, limpa, passa, type Resumo, type TomNota } from '@/domain/notas'
import { relativo } from '@/lib/datas'

export { calc, fmt, fmtNum, passa, type Resumo, type TomNota } from '@/domain/notas'

export const ROTULO_TOM: Record<TomNota, string> = { ok: 'Tranquilo', warn: 'Atenção', bad: 'Em risco', neutro: 'Sem conclusão' }

/** Valor para o campo de entrada (nota ou peso): null → "", 7.5 → "7,5". */
export const fmtEntrada = (x: number | null) => (x === null ? '' : fmtNum(x))

export const pontos = (a: Avaliacao) => (a.nota === null ? null : (a.peso * a.nota) / 100)

/** Simulador: média final se tirar `h` em todo o peso restante. */
export const projetar = (r: Resumo, h: number) => limpa(r.g + (r.rw / 100) * h)

/** Fechou (nada falta) com os pesos somando 100%. */
export const fechou = (r: Resumo) => r.situacao === 'calculado' && r.need === null

/** Pílula: Tranquilo/Atenção/Em risco enquanto falta algo; Aprovado/Abaixo de 6,0 quando fechou. */
export const rotuloSituacao = (r: Resumo) => (fechou(r) ? (passa(r.g) ? 'Aprovado' : 'Abaixo de 6,0') : ROTULO_TOM[r.tom])

/** "Precisa de" arredonda para cima (1 casa): tirar o número exibido sempre basta. */
export const fmtPrecisa = (need: number) => (Math.ceil(limpa(need * 10)) / 10).toFixed(1).replace('.', ',')

export interface Chave { antes: string; valor: string }
/** O número que responde "quanto preciso tirar?". null = sem conclusão (nada com peso): a frase do cálculo responde. */
export function numeroChave(r: Resumo): Chave | null {
  if (r.situacao === 'pesos') return { antes: 'os pesos somam', valor: `${fmtNum(r.tw)}%` }
  if (r.situacao === 'sem-peso') return null
  if (r.need === null) return { antes: 'média final', valor: fmt(r.g) }
  if (r.need <= 0) return { antes: 'média 6,0', valor: 'garantida' }
  if (r.need > 10) return { antes: 'não alcança', valor: '6,0' } // precisaria de mais que 10
  return { antes: 'precisa de', valor: fmtPrecisa(r.need) }
}

const RISCO: Record<TomNota, number> = { bad: 3, warn: 2, neutro: 1, ok: 0 }
/** Comparador da visão geral: Em risco, Atenção, sem conclusão, Tranquilo; empate = quem precisa de mais. */
export const porRisco = (a: Resumo, b: Resumo) =>
  RISCO[b.tom] - RISCO[a.tom] || (b.situacao === 'calculado' ? b.need ?? 0 : 0) - (a.situacao === 'calculado' ? a.need ?? 0 : 0)

/** Valor inicial do slider: o necessário, arredondado para cima ao passo 0,5 (0–10). */
export const inicioSimulador = (r: Resumo) => Math.min(10, Math.max(0, Math.ceil((r.need ?? 0) * 2) / 2))

// ---- Datas: vêm das entregas vinculadas (Entrega.avaliacaoId) ----
export interface DataAvaliacao { data: string; varias: boolean }
/** Data da avaliação = a da última entrega vinculada (a avaliação termina nela). `varias` = mais de uma (ex.: Listas). */
export function dataDaAvaliacao(entregas: Entrega[], avaliacaoId: string): DataAvaliacao | null {
  const datas = entregas.filter((e) => e.avaliacaoId === avaliacaoId).map((e) => e.data).sort()
  return datas.length ? { data: datas[datas.length - 1], varias: datas.length > 1 } : null
}

export type TomAvaliacao = 'ok' | 'warn' | 'neutro'
/** Situação de uma avaliação na tabela: lançada, aguardando nota (já aconteceu), hoje/em N dias, pendente (sem data). */
export function situacaoAvaliacao(a: Avaliacao, d: DataAvaliacao | null, hoje: string): { texto: string; tom: TomAvaliacao } {
  if (a.nota !== null) return { texto: 'lançada', tom: 'ok' }
  if (!d) return { texto: 'pendente', tom: 'neutro' }
  if (d.data < hoje) return { texto: 'aguardando nota', tom: 'warn' }
  return { texto: relativo(d.data, hoje), tom: 'neutro' }
}

export type GrupoPendente = 'aconteceu' | 'proxima' | 'sem-data'
export interface Pendente { materiaId: string; avaliacao: Avaliacao; data: string | null; grupo: GrupoPendente }
const ORDEM_GRUPO: Record<GrupoPendente, number> = { aconteceu: 0, proxima: 1, 'sem-data': 2 }
/** "+ Lançar nota": pendentes de todas as matérias; primeiro as que já aconteceram (data ≤ hoje), depois as próximas, por data. */
export function pendentesParaLancar(s: AppState, ids: string[], hoje: string): Pendente[] {
  const todas = ids.flatMap((materiaId) => (s.notas[materiaId] ?? []).filter((a) => a.nota === null).map((avaliacao): Pendente => {
    const data = dataDaAvaliacao(s.entregas, avaliacao.id)?.data ?? null
    return { materiaId, avaliacao, data, grupo: data === null ? 'sem-data' : data <= hoje ? 'aconteceu' : 'proxima' }
  }))
  return todas.sort((a, b) => ORDEM_GRUPO[a.grupo] - ORDEM_GRUPO[b.grupo] || (a.data ?? '').localeCompare(b.data ?? ''))
}

// ---- Fronteira da UI: texto digitado → valor ----
export type Leitura<T = number | null> = { ok: true; valor: T } | { ok: false; erro: string }

const NUMERO = /^(\d+([.,]\d*)?|[.,]\d+)$/
const numero = (t: string) => (NUMERO.test(t) ? Number(t.replace(',', '.')) : NaN)

export const ERRO_NOTA = 'Digite uma nota de 0 a 10 (ex.: 7,5).'
export const ERRO_PESO = 'Digite um peso de 0 a 100.'
export const ERRO_NOME = 'Digite o nome da avaliação.'

/** "" = pendente (null). */
export function lerNota(texto: string): Leitura {
  const t = texto.trim()
  if (t === '') return { ok: true, valor: null }
  const n = numero(t)
  return n >= 0 && n <= 10 ? { ok: true, valor: n } : { ok: false, erro: ERRO_NOTA }
}

/** "" = 0, como no wireframe (`Number(w) || 0`). */
export function lerPeso(texto: string): Leitura<number> {
  const t = texto.trim()
  if (t === '') return { ok: true, valor: 0 }
  const n = numero(t)
  return n >= 0 && n <= 100 ? { ok: true, valor: n } : { ok: false, erro: ERRO_PESO }
}

export const lerNome = (texto: string): Leitura<string> =>
  texto.trim() ? { ok: true, valor: texto.trim() } : { ok: false, erro: ERRO_NOME }
