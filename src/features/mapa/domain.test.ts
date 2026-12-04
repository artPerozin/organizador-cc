import { CURRICULO } from '@/data/curriculo'
import { criarEstadoExemplo } from '@/data/seed'
import type { AppState } from '@/domain/types'
import { marcar, mudarVisao } from './actions'
import { ancestrais, arestas, calcular, dependentes, fraseTrilha, LANES, LAYOUT, relacoes, tracado } from './domain'

const seed = () => criarEstadoExemplo().status
const com = (extra: AppState['status']) => ({ ...seed(), ...extra })
const TOTAL_ARESTAS = CURRICULO.reduce((a, c) => a + c.preReqs.length, 0)

describe('calcular (RF-M2/M3/M4)', () => {
  it('seed: 84 de 214 créditos e contagem por estado', () => {
    const x = calcular(seed())
    expect(x.creditos).toBe(84)
    expect(x.total).toBe(214)
    expect(x.contagem).toEqual({ done: 21, doing: 3, avail: 16, blocked: 14 })
  })

  it('TCC I: pré-requisito e mínimo de 120 créditos aparecem juntos', () => {
    const x = calcular(seed())
    expect(x.estado.TCC1).toBe('blocked')
    expect(x.motivo.TCC1).toBe('Falta: MEP · Precisa de 120 créditos (você tem 84)')
  })

  it('TCC I: com MEP cursada e < 120 só mostra os créditos; com exatamente 120 pode cursar', () => {
    expect(calcular(com({ MEP: 'done' })).motivo.TCC1).toBe('Precisa de 120 créditos (você tem 88)')
    // 88 + 8 matérias de 4 créditos = 120
    const mais = Object.fromEntries(['UCE1', 'UCE2', 'UCE3', 'UCE4', 'UCE5', 'CDI2', 'TEG', 'REC'].map((id) => [id, 'done' as const]))
    const x = calcular(com({ MEP: 'done', ...mais }))
    expect(x.creditos).toBe(120)
    expect(x.estado.TCC1).toBe('avail')
    expect(x.motivo.TCC1).toBeUndefined()
  })

  it('"Falta:" lista as siglas na ordem dos pré-requisitos', () => {
    const x = calcular(seed())
    expect(x.motivo.PIM).toBe('Falta: ANN, TEG')
    expect(x.motivo.ANN).toBe('Falta: CDI II')
  })

  it('optativa fica "ainda não pode" até ser marcada; marcada conta como as demais', () => {
    expect(calcular(seed()).motivo.OP1).toBe('Escolha qual optativa vai fazer')
    const x = calcular(com({ OP1: 'doing', OP2: 'done' }))
    expect(x.estado.OP1).toBe('doing')
    expect(x.estado.OP2).toBe('done')
    expect(x.creditos).toBe(88)
  })

  it('pré-requisito "cursando" não libera; "cursando" não soma créditos', () => {
    const x = calcular(com({ EDA1: 'doing' }))
    expect(x.motivo.TEG).toBe('Falta: EDA I')
    expect(x.creditos).toBe(80)
  })

  it('sem pré-requisitos pendentes = pode cursar, sem motivo', () => {
    const x = calcular(seed())
    expect(x.estado.TEG).toBe('avail')
    expect(x.motivo.TEG).toBeUndefined()
  })

  it('status vazio: nada cursado, matérias sem pré-requisito podem ser cursadas', () => {
    const x = calcular({})
    expect(x.creditos).toBe(0)
    expect(x.estado.PFN).toBe('avail')
    expect(x.estado.ALI).toBe('blocked')
  })
})

describe('relações e trilha (RF-M5/M8)', () => {
  it('ancestrais transitivos em pré-ordem e dependentes diretos', () => {
    expect(ancestrais('TEG')).toEqual(['EDA1', 'LPG', 'AGT'])
    expect(ancestrais('TCC2')).toEqual(['TCC1', 'MEP', 'TGS'])
    expect(ancestrais('PFN')).toEqual([])
    expect(dependentes('TEG').map((m) => m.id)).toEqual(['CAL', 'PIM', 'PES'])
  })

  it('visão fase destaca só o direto; visão área destaca a trilha inteira', () => {
    const a = relacoes('TEG', false)
    const b = relacoes('TEG', true)
    expect(a.get('TEG')).toBe('sel')
    expect(a.get('EDA1')).toBe('pre')
    expect(a.get('LPG')).toBeUndefined()
    expect(a.get('CAL')).toBe('dep')
    expect(b.get('LPG')).toBe('pre')
    expect(b.get('AGT')).toBe('pre')
    expect(b.get('PES')).toBe('dep')
  })

  it('frase da trilha: todos os ramos', () => {
    expect(fraseTrilha('PFN', seed())).toBe('Sem pré-requisitos: dá para cursar a qualquer momento.')
    expect(fraseTrilha('ALI', seed())).toBe('1 matéria antes desta, já cursada.')
    expect(fraseTrilha('TEG', seed())).toBe('3 matérias antes desta, todas cursadas.')
    expect(fraseTrilha('CAL', seed())).toBe('Ainda falta TEG (3 de 4 feitas).')
    expect(fraseTrilha('TCC2', seed())).toBe('Ainda faltam TCC I, MEP (1 de 3 feitas).')
    expect(fraseTrilha('TEG', com({ EDA1: 'doing' }))).toBe('Ainda falta EDA I (2 de 3 feitas).')
  })

  it('arestas: só a trilha e o que libera; "todas" acrescenta as outras sem duplicar', () => {
    expect(arestas('TEG', false)).toEqual([
      { de: 'AGT', para: 'LPG', tipo: 'trilha' },
      { de: 'LPG', para: 'EDA1', tipo: 'trilha' },
      { de: 'EDA1', para: 'TEG', tipo: 'trilha' },
      { de: 'TEG', para: 'CAL', tipo: 'libera' },
      { de: 'TEG', para: 'PIM', tipo: 'libera' },
      { de: 'TEG', para: 'PES', tipo: 'libera' },
    ])
    const todas = arestas('TEG', true)
    expect(todas).toHaveLength(TOTAL_ARESTAS)
    expect(new Set(todas.map((a) => a.de + '>' + a.para)).size).toBe(TOTAL_ARESTAS)
    expect(todas.filter((a) => a.tipo === 'outra')).toHaveLength(TOTAL_ARESTAS - 6)
    expect(arestas('PFN', false)).toEqual([{ de: 'PFN', para: 'MFO', tipo: 'libera' }])
  })
})

describe('layout da visão área', () => {
  it('cada matéria aparece uma vez, sem sobreposição, na coluna da sua fase', () => {
    const ids = LANES.flatMap((l) => l.linhas.flat())
    expect(ids.sort()).toEqual(CURRICULO.map((c) => c.id).sort())
    const posicoes = Object.values(LAYOUT.pos).map((p) => `${p.l},${p.t}`)
    expect(new Set(posicoes).size).toBe(CURRICULO.length)
    expect(LAYOUT.pos.AGT).toEqual({ l: 148, t: 46 })
    expect(LAYOUT.pos.TEG.l).toBe(148 + 3 * 104)
    expect(LAYOUT.faixas).toHaveLength(6)
    expect(LAYOUT.largura).toBe(1084)
  })

  it('traçado reto na mesma linha e em cotovelo entre linhas, com seta', () => {
    expect(tracado(LAYOUT.pos.AGT, LAYOUT.pos.LPG)).toEqual({ d: 'M236 66H246', seta: '245,61 252,66 245,71' })
    expect(tracado(LAYOUT.pos.EDA1, LAYOUT.pos.TEG).d).toMatch(/^M\d+ \d+H\d+V\d+H\d+$/)
  })
})

describe('actions', () => {
  it('marcar e mudarVisao não mutam o estado anterior', () => {
    const s = criarEstadoExemplo()
    const t = mudarVisao('area')(marcar('TEG', 'doing')(s))
    expect(t.status.TEG).toBe('doing')
    expect(t.prefs.mapa).toBe('area')
    expect(s.status.TEG).toBe('none')
    expect(s.prefs.mapa).toBe('fase')
  })
})
