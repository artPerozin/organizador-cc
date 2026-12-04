import type { AppState, Materia, StatusMateria } from '@/domain/types'
import { CURRICULO } from '@/data/curriculo'
import { dadosDaMateria, materia, siglaMateria } from '@/domain/selectors'
import type { NomeIcone } from '@/ui/Icon'

// Lógica pura do Mapa, fiel a `computeAll`, destaques e trilha dos artboards Mapa·A e Mapa·B.

export type Estado = 'done' | 'doing' | 'avail' | 'blocked'
export const ESTADOS: Estado[] = ['done', 'doing', 'avail', 'blocked']
// Glifo em SVG (ui/Icon): o caractere ◐ ficava ilegível na fonte do sistema.
export const LOOK: Record<Estado, { rotulo: string; glifo: NomeIcone }> = {
  done: { rotulo: 'Cursei', glifo: 'check' },
  doing: { rotulo: 'Cursando', glifo: 'meio' },
  avail: { rotulo: 'Pode cursar', glifo: 'circulo' },
  blocked: { rotulo: 'Ainda não pode', glifo: 'fechar' },
}
export const ROTULO_MARCA: Record<StatusMateria, string> = { done: 'Cursei', doing: 'Cursando', none: 'Não cursei' }
export const MOTIVO_OPTATIVA = 'Escolha qual optativa vai fazer'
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
      if (c.optativa) why.push(MOTIVO_OPTATIVA)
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
/** Rótulo da faixa de cada matéria (nome acessível dos nós: a posição área × fase não fica só no visual). */
export const FAIXA_DE: Record<string, string> = Object.fromEntries(LANES.flatMap((l) => l.linhas.flat().map((id) => [id, l.rotulo])))
// W e H também estão em .mapa-no (mapa.css).
// Cabe em 1280 px (largura 938); H = 44: alvo de toque.
export const GEO = { LABEL: 120, COLW: 90, W: 78, H: 44, ROWH: 52, HEAD: 34, PADT: 12, PADB: 8 }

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

// ---- Simulação (M4): "o que eu libero se passar no que estou cursando?" ----
/** Status com as matérias "cursando" tratadas como "cursei". Não altera nada: só para recalcular. */
export const simularAprovacao = (status: AppState['status']): AppState['status'] =>
  Object.fromEntries(Object.entries(status).map(([id, st]) => [id, st === 'doing' ? 'done' : st]))

/** Matérias que estão "ainda não pode" de verdade e passam a "pode cursar" na simulação. */
export const liberadasPelaSimulacao = (real: Calculo, sim: Calculo) =>
  CURRICULO.filter((c) => real.estado[c.id] === 'blocked' && sim.estado[c.id] === 'avail').map((c) => c.id)

// ---- Marcar: avisos antes de mudar (M1, M2, M3) ----
const lista = (xs: string[]) => new Intl.ListFormat('pt-BR').format(xs)
const qtd = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/** "2 aulas, 2 entregas e 4 avaliações" (omite o que for zero). */
export const textoDados = ({ aulas, entregas, avaliacoes }: ReturnType<typeof dadosDaMateria>) =>
  lista([aulas && qtd(aulas, 'aula', 'aulas'), entregas && qtd(entregas, 'entrega', 'entregas'),
    avaliacoes && qtd(avaliacoes, 'avaliação', 'avaliações')].filter((x): x is string => !!x))

export interface Aviso { titulo: string; texto: string; botao: string }

/** Pergunta a fazer antes de marcar `id` como `st`; null = marca direto.
 *  Sair de "Cursando" com dados no semestre: conta aulas, entregas e avaliações (M1) e lembra do encerramento (M2).
 *  "Cursando" numa matéria que ainda não pode: aviso brando com o motivo, deixa prosseguir (M3). */
export function avisoAoMarcar(s: AppState, id: string, st: StatusMateria): Aviso | null {
  const atual = s.status[id] ?? 'none'
  if (atual === st) return null
  const sigla = siglaMateria(s, id)
  if (atual === 'doing') {
    const dados = dadosDaMateria(s, id)
    if (!dados.aulas && !dados.entregas && !dados.avaliacoes) return null
    const temNotas = (s.notas[id] ?? []).some((a) => a.nota !== null)
    return {
      titulo: `Tirar ${sigla} de "Cursando"?`,
      texto: (dados.aulas + dados.entregas + dados.avaliacoes === 1
        ? `${textoDados(dados)} sai de Semana, Entregas e Notas. Fica guardada e volta se você marcar Cursando de novo.`
        : `${textoDados(dados)} saem de Semana, Entregas e Notas. Ficam guardadas e voltam se você marcar Cursando de novo.`)
        + (temNotas ? ` Para guardar as notas no histórico, encerre o semestre em Ajustes com ${sigla} ainda em Cursando.` : ''),
      botao: st === 'done' ? 'Marcar como Cursei' : 'Tirar de Cursando',
    }
  }
  const motivo = calcular(s.status).motivo[id]?.split(' · ').filter((m) => m !== MOTIVO_OPTATIVA).join(' · ')
  if (st === 'doing' && motivo) {
    return { titulo: `${sigla} ainda não pode ser cursada`, texto: `${motivo}. Se você já conseguiu a matrícula, pode marcar mesmo assim.`, botao: 'Marcar mesmo assim' }
  }
  return null
}

// ---- Teclado (C8): setas dentro da grade (roving tabindex) ----
export interface Ponto { x: number; y: number }
/** Posição lógica de cada cartão na visão por fase: coluna = fase, linha = ordem na fase. */
export const POS_FASE: Record<string, Ponto> = Object.fromEntries(
  FASES.flatMap((f) => CURRICULO.filter((c) => c.fase === f).map((c, i) => [c.id, { x: f, y: i }])))
export const POS_AREA: Record<string, Ponto> = Object.fromEntries(Object.entries(LAYOUT.pos).map(([id, p]) => [id, { x: p.l, y: p.t }]))

const DIRECAO: Record<string, [number, number]> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }
/** Vizinho na direção da seta. ←/→: coluna mais próxima, depois a linha mais próxima. ↑/↓: só na mesma coluna.
 *  null = tecla que não é seta ou nada naquela direção. */
export function vizinho(pos: Record<string, Ponto>, id: string, tecla: string): string | null {
  const d = DIRECAO[tecla], a = pos[id]
  if (!d || !a) return null
  const horizontal = d[1] === 0
  let melhor: string | null = null, frenteMin = Infinity, ladoMin = Infinity
  for (const [outro, b] of Object.entries(pos)) {
    const frente = horizontal ? (b.x - a.x) * d[0] : (b.y - a.y) * d[1]
    const lado = Math.abs(horizontal ? b.y - a.y : b.x - a.x)
    if (frente <= 0 || (!horizontal && lado > 0)) continue
    if (frente < frenteMin || (frente === frenteMin && lado < ladoMin)) { melhor = outro; frenteMin = frente; ladoMin = lado }
  }
  return melhor
}
