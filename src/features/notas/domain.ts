// Lógica pura de Notas (RF-N3, RF-N4, RF-N6, RF-N7). Fiel a `calc`/`fmt` dos wireframes Notas-A/B.
import { MEDIA_MINIMA, type Avaliacao } from '@/domain/types'

export type TomNota = 'ok' | 'warn' | 'bad'
export const ROTULO_TOM: Record<TomNota, string> = { ok: 'Tranquilo', warn: 'Atenção', bad: 'Em risco' }

/** Número pt-BR com 2 casas: 5.65 → "5,65". */
export const fmt = (x: number) => (Math.round(x * 100) / 100).toFixed(2).replace('.', ',')
/** Percentual/valor livre sem casas fixas: 30 → "30", 33.3 → "33,3". */
export const fmtNum = (x: number) => String(Math.round(x * 100) / 100).replace('.', ',')
/** Valor para o campo de entrada (nota ou peso): null → "", 7.5 → "7,5". */
export const fmtEntrada = (x: number | null) => (x === null ? '' : fmtNum(x))

// Somas como 10%×9,6 + 90%×5,6 dão 5.999…; arredondar evita "abaixo de 6,0" com média 6,00.
const limpa = (x: number) => Math.round(x * 1e9) / 1e9

export interface Resumo {
  g: number // pontos garantidos (de 10)
  lw: number // peso já lançado (%)
  tw: number // soma dos pesos (%)
  rw: number // peso restante (%)
  need: number | null // média necessária no que falta (null se não falta peso)
  media: number | null // média sobre o peso lançado (null se nada lançado)
  msg: string
  tom: TomNota
}

export const pontos = (a: Avaliacao) => (a.nota === null ? null : (a.peso * a.nota) / 100)

export function calc(avs: Avaliacao[]): Resumo {
  let g = 0, lw = 0, tw = 0
  for (const a of avs) {
    tw += a.peso
    if (a.nota !== null) { g += (a.peso * a.nota) / 100; lw += a.peso }
  }
  g = limpa(g)
  const rw = limpa(tw - lw)
  const need = rw > 0 ? limpa((MEDIA_MINIMA - g) / (rw / 100)) : null
  let msg: string, tom: TomNota
  if (need === null) {
    const passou = Math.round(g * 100) / 100 >= MEDIA_MINIMA // decide sobre o valor exibido (2 casas)
    msg = `Média final ${fmt(g)}, ${passou ? 'passou' : 'abaixo de 6,0'}`
    tom = passou ? 'ok' : 'bad'
  } else if (need <= 0) { msg = 'Você já garantiu a média 6,0'; tom = 'ok' }
  else if (need > 10) { msg = 'Não dá para chegar a 6,0 só com o que falta'; tom = 'bad' }
  else {
    msg = `Precisa de média ${fmt(need)} no que falta (${fmtNum(rw)}% do peso)`
    tom = need <= 6 ? 'ok' : need <= 8 ? 'warn' : 'bad'
  }
  return { g, lw: limpa(lw), tw: limpa(tw), rw, need, media: lw > 0 ? limpa(g / (lw / 100)) : null, msg, tom }
}

/** Simulador (Notas-B): média final se tirar `h` em todo o peso restante. */
export const projetar = (r: Resumo, h: number) => limpa(r.g + (r.rw / 100) * h)
export const passa = (media: number) => Math.round(media * 100) / 100 >= MEDIA_MINIMA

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
