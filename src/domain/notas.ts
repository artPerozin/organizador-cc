// Cálculo de média (RF-N3, RF-N4), fiel a `calc`/`fmt` dos wireframes Notas-A/B.
// Compartilhado: a tela de Notas e o encerramento de semestre usam a mesma regra.
import { MEDIA_MINIMA, type Avaliacao } from './types'

export type TomNota = 'ok' | 'warn' | 'bad' | 'neutro'

/** Número pt-BR com 2 casas: 5.65 → "5,65". */
export const fmt = (x: number) => (Math.round(x * 100) / 100).toFixed(2).replace('.', ',')
/** Percentual/valor livre sem casas fixas: 30 → "30", 33.3 → "33,3". */
export const fmtNum = (x: number) => String(Math.round(x * 100) / 100).replace('.', ',')

// Somas como 10%×9,6 + 90%×5,6 dão 5.999…; arredondar evita "abaixo de 6,0" com média 6,00.
export const limpa = (x: number) => Math.round(x * 1e9) / 1e9

/** Decide sobre o valor exibido (2 casas). */
export const passa = (media: number) => Math.round(media * 100) / 100 >= MEDIA_MINIMA

/** 'sem-peso': nada com peso ainda; 'pesos': soma ≠ 100% (não dá para concluir); 'calculado': situação válida. */
export type SituacaoNotas = 'sem-peso' | 'pesos' | 'calculado'

export interface Resumo {
  g: number // pontos garantidos (de 10)
  lw: number // peso já lançado (%)
  tw: number // soma dos pesos (%)
  rw: number // peso restante (%)
  need: number | null // média necessária no que falta (null se não falta peso)
  media: number | null // média sobre o peso lançado (null se nada lançado)
  situacao: SituacaoNotas
  msg: string
  tom: TomNota
}

export function calc(avs: Avaliacao[]): Resumo {
  let g = 0, lw = 0, tw = 0
  for (const a of avs) {
    tw += a.peso
    if (a.nota !== null) { g += (a.peso * a.nota) / 100; lw += a.peso }
  }
  g = limpa(g)
  tw = limpa(tw)
  const rw = limpa(tw - lw)
  const need = rw > 0 ? limpa((MEDIA_MINIMA - g) / (rw / 100)) : null
  const media = lw > 0 ? limpa(g / (lw / 100)) : null
  const base = { g, lw: limpa(lw), tw, rw, need, media }
  // Sem peso, ou pesos ≠ 100: "garantido"/"média final" não significam nada; estado neutro.
  if (tw === 0) return { ...base, situacao: 'sem-peso', msg: 'Nenhuma avaliação com peso ainda.', tom: 'neutro' }
  if (tw !== 100) return { ...base, situacao: 'pesos', msg: 'Sem conclusão até os pesos somarem 100%.', tom: 'neutro' }
  let msg: string, tom: TomNota
  if (need === null) {
    const ok = passa(g)
    msg = `Média final ${fmt(g)}, ${ok ? 'passou' : 'abaixo de 6,0'}`
    tom = ok ? 'ok' : 'bad'
  } else if (need <= 0) { msg = 'Você já garantiu a média 6,0'; tom = 'ok' }
  else if (need > 10) { msg = 'Não dá para chegar a 6,0 só com o que falta'; tom = 'bad' }
  else {
    msg = `Precisa de média ${fmt(need)} no que falta (${fmtNum(rw)}% do peso)`
    tom = need <= 6 ? 'ok' : need <= 8 ? 'warn' : 'bad'
  }
  return { ...base, situacao: 'calculado', msg, tom }
}
