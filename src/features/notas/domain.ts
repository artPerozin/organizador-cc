// Lógica pura de Notas (RF-N3, RF-N4, RF-N6, RF-N7). O cálculo da média mora em domain/notas (compartilhado).
import type { Avaliacao } from '@/domain/types'
import { fmtNum, limpa, type Resumo, type TomNota } from '@/domain/notas'

export { calc, fmt, fmtNum, passa, type Resumo, type TomNota } from '@/domain/notas'

export const ROTULO_TOM: Record<TomNota, string> = { ok: 'Tranquilo', warn: 'Atenção', bad: 'Em risco', neutro: 'Sem conclusão' }

/** Valor para o campo de entrada (nota ou peso): null → "", 7.5 → "7,5". */
export const fmtEntrada = (x: number | null) => (x === null ? '' : fmtNum(x))

export const pontos = (a: Avaliacao) => (a.nota === null ? null : (a.peso * a.nota) / 100)

/** Simulador (Notas-B): média final se tirar `h` em todo o peso restante. */
export const projetar = (r: Resumo, h: number) => limpa(r.g + (r.rw / 100) * h)

/** Largura da barra 0–10 em %. */
export const pct = (x: number) => `${Math.min(100, Math.max(0, x * 10))}%`

// ---- Fronteira da UI: texto digitado → número (aceita vírgula ou ponto) ----
export type Leitura = { ok: true; valor: number | null } | { ok: false; erro: string }

const NUMERO = /^(\d+([.,]\d*)?|[.,]\d+)$/
const numero = (t: string) => (NUMERO.test(t) ? Number(t.replace(',', '.')) : NaN)

export const ERRO_NOTA = 'Digite uma nota de 0 a 10 (ex.: 7,5).'
export const ERRO_PESO = 'Digite um peso de 0 a 100.'

/** "" = pendente (null). */
export function lerNota(texto: string): Leitura {
  const t = texto.trim()
  if (t === '') return { ok: true, valor: null }
  const n = numero(t)
  return n >= 0 && n <= 10 ? { ok: true, valor: n } : { ok: false, erro: ERRO_NOTA }
}

/** "" = 0, como no wireframe (`Number(w) || 0`). */
export function lerPeso(texto: string): Leitura {
  const t = texto.trim()
  if (t === '') return { ok: true, valor: 0 }
  const n = numero(t)
  return n >= 0 && n <= 100 ? { ok: true, valor: n } : { ok: false, erro: ERRO_PESO }
}
