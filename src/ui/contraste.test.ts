// Garantia permanente de contraste (WCAG 2.2): lê tokens.css de verdade e mede cada par usado, nos dois temas.
import { readFileSync } from 'node:fs'

// vitest roda na raiz do projeto (css:false esvazia imports de .css, então lemos o arquivo)
const css = readFileSync('src/ui/tokens.css', 'utf8')

function bloco(seletor: string): Record<string, string> {
  const i = css.indexOf(`${seletor} {`)
  if (i < 0) throw new Error(`bloco ${seletor} não encontrado`)
  const corpo = css.slice(css.indexOf('{', i) + 1, css.indexOf('\n}', i)).replace(/\/\*[\s\S]*?\*\//g, '')
  return Object.fromEntries([...corpo.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))
}
const claro = bloco(':root')
const TEMAS = { claro, escuro: { ...claro, ...bloco(":root[data-theme='dark']") } }

function cor(t: Record<string, string>, nome: string): string {
  const v = t[nome]
  if (!v) throw new Error(`token ${nome} não existe`)
  const ref = v.match(/^var\((--[\w-]+)\)$/)
  if (ref) return cor(t, ref[1])
  if (!/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(v)) throw new Error(`${nome} não é cor hex: ${v}`)
  return v
}
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const alfa = (h: string) => (h.length === 9 ? parseInt(h.slice(7), 16) / 255 : 1)
const lin = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
const lum = ([r, g, b]: number[]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
/** Fundo pode ser "a sobre b" (ex.: --nav-active sobre --nav). Texto com alfa é composto sobre o fundo. */
function razao(t: Record<string, string>, frente: string, fundo: string): number {
  const camadas = fundo.split(' sobre ').map((n) => cor(t, n)).reverse()
  const base = camadas.reduce<number[]>((acc, c) => rgb(c).map((v, i) => v * alfa(c) + acc[i] * (1 - alfa(c))), rgb(camadas[0]))
  const f = cor(t, frente)
  const fc = rgb(f).map((v, i) => v * alfa(f) + base[i] * (1 - alfa(f)))
  const [a, b] = [lum(fc), lum(base)].sort((x, y) => y - x)
  return (a + 0.05) / (b + 0.05)
}

const FUNDOS = ['--paper', '--surface', '--surface-2']
const TEXTO: [string, string][] = [
  ...['--ink', '--ink-2', '--ink-3', '--brand-ink', '--danger-bd', '--danger-fg', '--ok-fg'].flatMap((f) => FUNDOS.map((b): [string, string] => [f, b])),
  ['--ink', '--brand-wash'], ['--brand-ink', '--brand-wash'], ['--ink-2', '--brand-wash'],
  ['--on-brand', '--brand'],
  ['--on-nav', '--nav'], ['--on-nav-2', '--nav'], ['--on-nav', '--nav-active sobre --nav'],
  ['--ok-fg', '--ok-bg'], ['--warn-fg', '--warn-bg'], ['--danger-fg', '--danger-bg'], ['--neutral-fg', '--neutral-bg'],
  ['--btn-danger-fg', '--btn-danger-bg'],
]
const NAO_TEXTO: [string, string][] = [
  ...['--line-strong', '--focus-ring', '--brand'].flatMap((f) => FUNDOS.map((b): [string, string] => [f, b])),
  ['--on-nav', '--nav'], // foco dentro da barra marinho
  ['--accent', '--nav'],
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((i): [string, string] => [`--mat-${i}`, '--surface']),
]

describe.each(Object.entries(TEMAS))('contraste no tema %s', (_, t) => {
  it.each(TEXTO)('texto %s sobre %s ≥ 4,5:1', (f, b) => expect(razao(t, f, b)).toBeGreaterThanOrEqual(4.5))
  it.each(NAO_TEXTO)('borda/foco/marca %s sobre %s ≥ 3:1', (f, b) => expect(razao(t, f, b)).toBeGreaterThanOrEqual(3))
})

it('mede como a WCAG (preto/branco = 21:1)', () => {
  expect(razao({ '--a': '#000000', '--b': '#FFFFFF' }, '--a', '--b')).toBeCloseTo(21, 5)
})
