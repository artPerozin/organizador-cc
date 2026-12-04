import { CURRICULO } from '@/data/curriculo'
import { criarEstadoExemplo } from '@/data/seed'
import type { AppState } from '@/domain/types'
import { marcar, mudarVisao } from './actions'
import {
  ancestrais, arestas, avisoAoMarcar, calcular, dependentes, FAIXA_DE, fraseTrilha, LANES, LAYOUT, liberadasPelaSimulacao,
  POS_AREA, POS_FASE, relacoes, simularAprovacao, textoDados, tracado, vizinho,
} from './domain'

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
    expect(LAYOUT.pos.AGT).toEqual({ l: 126, t: 46 })
    expect(LAYOUT.pos.TEG.l).toBe(126 + 3 * 90)
    expect(LAYOUT.faixas).toHaveLength(6)
    expect(LAYOUT.largura).toBe(938) // cabe em 1280 px (conteúdo ~950 px)
  })

  it('traçado reto na mesma linha e em cotovelo entre linhas, com seta', () => {
    expect(tracado(LAYOUT.pos.AGT, LAYOUT.pos.LPG)).toEqual({ d: 'M204 68H210', seta: '209,63 216,68 209,73' })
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

describe('simulação de aprovação (M4)', () => {
  it('trata "cursando" como "cursei" sem mexer no status original', () => {
    const status = com({ EDA1: 'doing' })
    const sim = simularAprovacao(status)
    expect(sim.EDA1).toBe('done')
    expect(sim.MFO).toBe('done')
    expect(sim.TEG).toBe('none')
    expect(status.EDA1).toBe('doing')
    expect(Object.values(sim)).not.toContain('doing')
  })

  it('lista o que sai de "ainda não pode" para "pode cursar"', () => {
    const status = com({ EDA1: 'doing' })
    const liberadas = liberadasPelaSimulacao(calcular(status), calcular(simularAprovacao(status)))
    expect(liberadas).toContain('TEG')
    expect(liberadas).not.toContain('EDA1') // a própria cursando não conta como liberada
    expect(liberadasPelaSimulacao(calcular({}), calcular(simularAprovacao({})))).toEqual([])
  })
})

describe('avisos ao marcar (M1, M2, M3)', () => {
  const s = criarEstadoExemplo()

  it('mesmo status ou matéria sem consequência: marca direto', () => {
    expect(avisoAoMarcar(s, 'MFO', 'doing')).toBeNull()
    expect(avisoAoMarcar(s, 'TEG', 'doing')).toBeNull() // pode cursar
    expect(avisoAoMarcar(s, 'PFN', 'none')).toBeNull() // cursei → não cursei
    expect(avisoAoMarcar({ ...s, status: { ...s.status, TEG: 'doing' } }, 'TEG', 'none')).toBeNull() // cursando sem dados
  })

  it('sair de "Cursando" conta aulas, entregas e avaliações, usa a sigla e lembra do encerramento quando há nota', () => {
    const a = avisoAoMarcar(s, 'MFO', 'done')
    expect(a).toEqual({
      titulo: 'Tirar MFO de "Cursando"?',
      texto: '2 aulas, 2 entregas e 4 avaliações saem de Semana, Entregas e Notas. Ficam guardadas e voltam se você marcar Cursando de novo. '
        + 'Para guardar as notas no histórico, encerre o semestre em Ajustes com MFO ainda em Cursando.',
      botao: 'Marcar como Cursei',
    })
    expect(avisoAoMarcar(s, 'MFO', 'none')?.botao).toBe('Tirar de Cursando')
  })

  it('matéria só com avaliações (sem nota) também pergunta, sem falar do histórico', () => {
    const t = { ...s, aulas: [], entregas: [], notas: { EDA2: [{ id: 'x', nome: 'P1', peso: 100, nota: null }] } }
    const a = avisoAoMarcar(t, 'EDA2', 'none')
    expect(a?.titulo).toBe('Tirar EDA II de "Cursando"?')
    expect(a?.texto).toBe('1 avaliação sai de Semana, Entregas e Notas. Fica guardada e volta se você marcar Cursando de novo.')
  })

  it('"Cursando" numa matéria que ainda não pode: aviso brando com o motivo', () => {
    expect(avisoAoMarcar(s, 'TCC1', 'doing')).toEqual({
      titulo: 'TCC I ainda não pode ser cursada',
      texto: 'Falta: MEP · Precisa de 120 créditos (você tem 84). Se você já conseguiu a matrícula, pode marcar mesmo assim.',
      botao: 'Marcar mesmo assim',
    })
    expect(avisoAoMarcar(s, 'TCC1', 'done')).toBeNull() // só "Cursando" avisa
    expect(avisoAoMarcar(s, 'OP1', 'doing')).toBeNull() // optativa: marcar é justamente escolher
  })

  it('optativa com nome próprio aparece pelo nome no título', () => {
    const t = { ...s, status: { ...s.status, OP1: 'doing' as const }, notas: { OP1: [{ id: 'q', nome: 'P1', peso: 100, nota: 9 }] },
      disciplinas: { OP1: { nome: 'Computação Quântica', professor: '', email: '', sala: '', links: [], anotacoes: '', faltas: 0, aulasPrevistas: null } } }
    expect(avisoAoMarcar(t, 'OP1', 'done')?.titulo).toBe('Tirar Computação Quântica de "Cursando"?')
  })

  it('textoDados: singular, plural e zeros omitidos', () => {
    expect(textoDados({ aulas: 1, entregas: 0, avaliacoes: 2 })).toBe('1 aula e 2 avaliações')
    expect(textoDados({ aulas: 0, entregas: 1, avaliacoes: 0 })).toBe('1 entrega')
    expect(textoDados({ aulas: 3, entregas: 2, avaliacoes: 1 })).toBe('3 aulas, 2 entregas e 1 avaliação')
  })
})

describe('setas na grade (C8)', () => {
  const fase = (f: number) => CURRICULO.filter((c) => c.fase === f).map((c) => c.id)

  it('por fase: ↑/↓ dentro da fase, ←/→ para a fase vizinha na linha mais próxima; nas bordas fica onde está', () => {
    const [f1, f2, f8, f9] = [fase(1), fase(2), fase(8), fase(9)]
    expect(vizinho(POS_FASE, f1[0], 'ArrowDown')).toBe(f1[1])
    expect(vizinho(POS_FASE, f1[1], 'ArrowUp')).toBe(f1[0])
    expect(vizinho(POS_FASE, f1[0], 'ArrowRight')).toBe(f2[0])
    expect(vizinho(POS_FASE, f2[0], 'ArrowLeft')).toBe(f1[0])
    expect(vizinho(POS_FASE, f1[0], 'ArrowUp')).toBeNull()
    expect(vizinho(POS_FASE, f1[0], 'ArrowLeft')).toBeNull()
    expect(vizinho(POS_FASE, f1.at(-1)!, 'ArrowDown')).toBeNull() // fim da fase: não pula de coluna
    expect(vizinho(POS_FASE, f8.at(-1)!, 'ArrowRight')).toBe(f9.at(-1)) // 9ª fase é mais curta: vai para a última
    expect(vizinho(POS_FASE, 'TEG', 'Enter')).toBeNull()
    expect(vizinho(POS_FASE, 'NAO-EXISTE', 'ArrowDown')).toBeNull()
  })

  it('por área: anda pela posição no diagrama', () => {
    expect(vizinho(POS_AREA, 'AGT', 'ArrowRight')).toBe('LPG')
    expect(vizinho(POS_AREA, 'AGT', 'ArrowDown')).toBe('ICD') // mesma fase, faixa de baixo
    expect(vizinho(POS_AREA, 'TEG', 'ArrowRight')).toBe('CAL')
  })

  it('cada matéria tem posição nas duas grades e uma faixa', () => {
    for (const c of CURRICULO) {
      expect(POS_FASE[c.id]).toBeDefined()
      expect(POS_AREA[c.id]).toBeDefined()
      expect(FAIXA_DE[c.id]).toBeTruthy()
    }
  })
})
