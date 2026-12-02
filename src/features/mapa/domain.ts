import type { AppState, Materia } from '@/domain/types'
import { CURRICULO } from '@/data/curriculo'
import { materia } from '@/domain/selectors'

// Lógica pura do Mapa, fiel a `computeAll`, destaques e trilha dos artboards Mapa·A e Mapa·B.

export type Estado = 'done' | 'doing' | 'avail' | 'blocked'
export const ESTADOS: Estado[] = ['done', 'doing', 'avail', 'blocked']
export const LOOK: Record<Estado, { rotulo: string; glifo: string }> = {
  done: { rotulo: 'Cursei', glifo: '✓' },
  doing: { rotulo: 'Cursando', glifo: '◐' },
  avail: { rotulo: 'Pode cursar', glifo: '○' },
  blocked: { rotulo: 'Ainda não pode', glifo: '✕' },
}
export const FASES = [1, 2, 3, 4, 5, 6, 7, 8, 9]

const porId = (id: string) => materia(id) as Materia

export interface Calculo {
  estado: Record<string, Estado>
  motivo: Record<string, string> // só para "ainda não pode"
  creditos: number // créditos das matérias "cursei"
  total: number
  contagem: Record<Estado, number>
}

/** Estado exibido + motivo do bloqueio (RF-M2, RF-M3). Id ausente em `status` conta como "não cursei". */
export function calcular(status: AppState['status']): Calculo {
  const creditos = CURRICULO.reduce((a, c) => a + (status[c.id] === 'done' ? c.creditos : 0), 0)
  const total = CURRICULO.reduce((a, c) => a + c.creditos, 0)
  const estado: Record<string, Estado> = {}
  const motivo: Record<string, string> = {}
  const contagem: Record<Estado, number> = { done: 0, doing: 0, avail: 0, blocked: 0 }
  for (const c of CURRICULO) {
    const st = status[c.id]
    if (st === 'done' || st === 'doing') estado[c.id] = st
    else {
      const falta = c.preReqs.filter((p) => status[p] !== 'done')
      const why: string[] = []
      if (falta.length) why.push('Falta: ' + falta.map((p) => porId(p).sigla).join(', '))
      if (c.minCreditos && creditos < c.minCreditos) why.push(`Precisa de ${c.minCreditos} créditos (você tem ${creditos})`)
      if (c.optativa) why.push('Escolha qual optativa vai fazer')
      estado[c.id] = why.length ? 'blocked' : 'avail'
      if (why.length) motivo[c.id] = why.join(' · ')
    }
    contagem[estado[c.id]]++
  }
  return { estado, motivo, creditos, total, contagem }
}

/** Matérias que têm `id` como pré-requisito direto ("Libera"). */
export const dependentes = (id: string) => CURRICULO.filter((c) => c.preReqs.includes(id))

/** Ancestrais transitivos em pré-ordem (DFS), mesma ordem do artefato. */
export function ancestrais(id: string): string[] {
  const vistos = new Set<string>()
  const walk = (x: string) => porId(x).preReqs.forEach((p) => { if (!vistos.has(p)) { vistos.add(p); walk(p) } })
  walk(id)
  return [...vistos]
}

export type Relacao = 'sel' | 'pre' | 'dep'
/** Destaque de cada matéria em relação à selecionada. Visão fase: pré-requisitos diretos; visão área: trilha transitiva. */
export function relacoes(selId: string, transitivo: boolean): Map<string, Relacao> {
  const rel = new Map<string, Relacao>()
  for (const d of dependentes(selId)) rel.set(d.id, 'dep')
  for (const p of transitivo ? ancestrais(selId) : porId(selId).preReqs) rel.set(p, 'pre')
  rel.set(selId, 'sel')
  return rel
}

/** Frase da trilha (visão área). Usa o status marcado: só "cursei" conta como feita. */
export function fraseTrilha(selId: string, status: AppState['status']): string {
  const anc = ancestrais(selId)
  const falta = anc.filter((id) => status[id] !== 'done')
  if (!anc.length) return 'Sem pré-requisitos: dá para cursar a qualquer momento.'
  if (!falta.length) return anc.length === 1 ? '1 matéria antes desta, já cursada.' : `${anc.length} matérias antes desta, todas cursadas.`
  return `Ainda falta${falta.length > 1 ? 'm' : ''} ${falta.map((id) => porId(id).sigla).join(', ')} (${anc.length - falta.length} de ${anc.length} feitas).`
}

export type TipoAresta = 'trilha' | 'libera' | 'outra'
export interface Aresta { de: string; para: string; tipo: TipoAresta }

/** Ligações da visão área, na ordem de desenho (outras por baixo). `todas` = "Mostrar todas as ligações". */
export function arestas(selId: string, todas: boolean): Aresta[] {
  const anc = new Set(ancestrais(selId))
  const naTrilha = (id: string) => anc.has(id) || id === selId
  const out: Aresta[] = []
  if (todas) for (const c of CURRICULO) for (const p of c.preReqs)
    if (p !== selId && !(naTrilha(p) && naTrilha(c.id))) out.push({ de: p, para: c.id, tipo: 'outra' })
  for (const c of CURRICULO) for (const p of c.preReqs)
    if (naTrilha(c.id) && anc.has(p)) out.push({ de: p, para: c.id, tipo: 'trilha' })
  for (const d of dependentes(selId)) out.push({ de: selId, para: d.id, tipo: 'libera' })
  return out
}

// ---- Visão área × fase: faixas e geometria (constantes do artboard Mapa·B) ----
export const LANES: { rotulo: string; linhas: string[][] }[] = [
  { rotulo: 'Programação e dados', linhas: [['AGT', 'LPG', 'EDA1', 'EDA2', 'BAN1', 'BAN2'], ['POO']] },
  { rotulo: 'Matemática', linhas: [['ICD', 'CDI1', 'CDI2', 'ANN', 'PIM'], ['GAN', 'ALI', 'EST', 'CGR'], ['LMA', 'MDI']] },
  { rotulo: 'Teoria da computação', linhas: [['PFN', 'LFA', 'COM', 'TEC', 'MFO'], ['TEG', 'CAL', 'IAR'], ['PES']] },
  { rotulo: 'Sistemas e hardware', linhas: [['SID', 'AOC', 'SOP', 'REC', 'SDI', 'SEC'], ['ACT']] },
  { rotulo: 'Software e pesquisa', linhas: [['TGS', 'AMS', 'MEP', 'SOFT', 'IHU', 'TCC1', 'TCC2'], ['EMI'], ['ETI']] },
  { rotulo: 'Extensão e optativas', linhas: [['UCE1', 'UCE2', 'UCE3', 'UCE4', 'UCE5', 'OP1', 'OP4'], ['OP2', 'OP5'], ['OP3', 'ATC']] },
]
// W e H também estão em .mapa-no (mapa.css).
export const GEO = { LABEL: 140, COLW: 104, W: 88, H: 40, ROWH: 46, HEAD: 34, PADT: 12, PADB: 8 }

export interface Pos { l: number; t: number }
function montarLayout() {
  const { LABEL, COLW, W, H, ROWH, HEAD, PADT, PADB } = GEO
  const pos: Record<string, Pos> = {}
  const faixas: { rotulo: string; top: number; h: number }[] = []
  let y = HEAD
  for (const L of LANES) {
    const top = y, h = PADT + L.linhas.length * ROWH + PADB - (ROWH - H)
    L.linhas.forEach((linha, ri) => linha.forEach((id) => {
      pos[id] = { l: LABEL + (porId(id).fase - 1) * COLW + (COLW - W) / 2, t: top + PADT + ri * ROWH }
    }))
    faixas.push({ rotulo: L.rotulo, top, h })
    y += h
  }
  return { pos, faixas, largura: LABEL + 9 * COLW + 8, altura: y }
}
export const LAYOUT = montarLayout()

/** Traçado em cotovelo da saída de `a` até a entrada de `b`, com ponta de seta. */
export function tracado(a: Pos, b: Pos): { d: string; seta: string } {
  const sx = a.l + GEO.W, sy = a.t + GEO.H / 2, tx = b.l, ty = b.t + GEO.H / 2, cx = tx - 9
  const d = Math.abs(sy - ty) < 2 ? `M${sx} ${sy}H${tx - 6}` : `M${sx} ${sy}H${cx}V${ty}H${tx - 6}`
  return { d, seta: `${tx - 7},${ty - 5} ${tx},${ty} ${tx - 7},${ty + 5}` }
}
