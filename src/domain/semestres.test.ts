import { infoVazia } from './selectors'
import { criarEstadoExemplo } from '@/data/seed'
import type { AppState } from './types'
import {
  alternarArquivado, creditosPorSemestre, encerrarSemestre, historicoDaMateria, idSemestre, mediaPonderada, propostaDeEncerramento,
  reabrirUltimoSemestre, rotuloDoSemestre, type Decisao,
} from './semestres'
import { materiasCursando } from './selectors'

const NOVO = { rotulo: '2027/1', inicio: '2027-03-01', fim: '2027-07-10' }
const DECISOES: Record<string, Decisao> = {
  MFO: { resultado: 'aprovado', notaFinal: 8 },
  COM: { resultado: 'aprovado', notaFinal: 6.5 },
  EDA2: { resultado: 'reprovado', notaFinal: 4 },
}
const encerrar = (s: AppState, d = DECISOES) => encerrarSemestre(d, NOVO, '2026-12-20T12:00:00.000Z', 'sem-novo')(s)

describe('rótulo e id do semestre', () => {
  it('jan–jul = /1, ago–dez = /2; id determinístico', () => {
    expect(rotuloDoSemestre('2026-12-02')).toBe('2026/2')
    expect(rotuloDoSemestre('2027-07-31')).toBe('2027/1')
    expect(rotuloDoSemestre('2027-08-01')).toBe('2027/2')
    expect(idSemestre('2026/2')).toBe('sem-2026-2')
    expect(idSemestre('')).toBe('sem-atual')
  })
})

describe('propostaDeEncerramento', () => {
  it('média pela regra de Notas e sugestão ≥ 6 ⇒ aprovado; sem avaliações ⇒ sem sugestão', () => {
    const s = criarEstadoExemplo()
    s.status.TEG = 'doing'
    s.notas.COM = s.notas.COM.map((a) => ({ ...a, nota: a.nota ?? 3 }))
    const p = Object.fromEntries(propostaDeEncerramento(s).map((x) => [x.materiaId, x]))
    expect(p.MFO).toMatchObject({ sugestao: 'aprovado', completa: false })
    expect(p.MFO.media).toBeCloseTo(8.0714, 3) // 5,65 em 70% do peso
    expect(p.COM).toMatchObject({ sugestao: 'reprovado', completa: true })
    expect(p.COM.media).toBeCloseTo(4.3, 5)
    expect(p.TEG).toEqual({ materiaId: 'TEG', media: null, sugestao: null, completa: false })
  })
})

describe('encerrarSemestre', () => {
  it('move aulas, entregas, notas e disciplinas das cursando para o histórico; status final; novo semestre vazio', () => {
    const s0 = criarEstadoExemplo()
    s0.disciplinas.MFO = { nome: '', professor: 'Ana', email: '', sala: 'F-1', links: [], anotacoes: '', faltas: 2, aulasPrevistas: 36 }
    const s = encerrar(s0)
    expect(materiasCursando(s)).toEqual([])
    expect(s.status).toMatchObject({ MFO: 'done', COM: 'done', EDA2: 'none' })
    expect(s.semestre).toEqual({ id: 'sem-novo', ...NOVO })
    expect([s.aulas, s.entregas, s.notas, s.disciplinas]).toEqual([[], [], {}, {}])
    const h = s.historico[0]
    expect(h).toMatchObject({ id: 'sem-2026-2', rotulo: '2026/2', encerradoEm: '2026-12-20T12:00:00.000Z', arquivado: false })
    expect(h.aulas).toEqual(s0.aulas)
    expect(h.entregas).toEqual(s0.entregas)
    expect(h.cursadas.find((c) => c.materiaId === 'MFO')).toEqual({ materiaId: 'MFO', resultado: 'aprovado', notaFinal: 8, avaliacoes: s0.notas.MFO, info: s0.disciplinas.MFO })
  })

  it('não toca em dados de matérias não cursando', () => {
    const s0 = criarEstadoExemplo()
    s0.status.COM = 'done' // COM vira "escondida"
    const s = encerrar(s0, { MFO: DECISOES.MFO, EDA2: DECISOES.EDA2 })
    expect(s.aulas).toEqual(s0.aulas.filter((a) => a.materiaId === 'COM'))
    expect(s.entregas).toEqual(s0.entregas.filter((e) => e.materiaId === 'COM'))
    expect(s.notas).toEqual({ COM: s0.notas.COM })
    expect(s.status.COM).toBe('done')
  })

  it('sem decisão para alguma matéria cursando, nada muda', () => {
    const s0 = criarEstadoExemplo()
    expect(encerrar(s0, { MFO: DECISOES.MFO })).toBe(s0)
  })

  it('reprovar e cursar de novo começa com notas vazias; o histórico guarda a tentativa', () => {
    let s = encerrar(criarEstadoExemplo())
    s = { ...s, status: { ...s.status, EDA2: 'doing' } }
    expect(s.notas.EDA2).toBeUndefined()
    expect(s.aulas.filter((a) => a.materiaId === 'EDA2')).toEqual([])
    expect(propostaDeEncerramento(s)).toEqual([{ materiaId: 'EDA2', media: null, sugestao: null, completa: false }])
    const tentativas = historicoDaMateria(s, 'EDA2')
    expect(tentativas).toHaveLength(1)
    expect(tentativas[0].semestre.rotulo).toBe('2026/2')
    expect(tentativas[0].cursada).toMatchObject({ resultado: 'reprovado', notaFinal: 4 })
    expect(tentativas[0].cursada.avaliacoes).toHaveLength(4)
  })
})

describe('reabrirUltimoSemestre', () => {
  it('encerrar → reabrir = estado original', () => {
    const s0 = criarEstadoExemplo()
    s0.disciplinas.COM = { nome: '', professor: 'Rui', email: 'r@x', sala: '', links: [{ id: 'l', rotulo: 'Moodle', url: 'https://x' }], anotacoes: '', faltas: 0, aulasPrevistas: null }
    const r = reabrirUltimoSemestre(encerrar(s0))
    expect(r.ok).toBe(true)
    expect(r.estado).toEqual(s0)
  })

  it('ficha criada e esvaziada (falta marcada e desfeita) não bloqueia a reabertura', () => {
    const s = encerrar(criarEstadoExemplo())
    const r = reabrirUltimoSemestre({ ...s, disciplinas: { COM: infoVazia() } })
    expect(r.ok).toBe(true)
    expect(reabrirUltimoSemestre({ ...s, disciplinas: { COM: { ...infoVazia(), faltas: 1 } } }).ok).toBe(false)
  })

  it('com o semestre atual já em uso, não reabre e explica', () => {
    const s = encerrar(criarEstadoExemplo())
    const usado = { ...s, status: { ...s.status, TEG: 'doing' as const }, aulas: [{ id: 'n', materiaId: 'TEG', dia: 1 as const, inicio: '08:00', fim: '10:00', sala: '', professor: '' }] }
    const r = reabrirUltimoSemestre(usado)
    expect(r).toMatchObject({ ok: false, motivo: 'semestre-com-dados' })
    expect(r.estado).toBe(usado)
    if (!r.ok) expect(r.mensagem).toContain('1 aula(s)')
    // dado escondido de uma matéria que voltaria também bloqueia (senão seria sobrescrito)
    const escondido = { ...s, notas: { EDA2: [{ id: 'nv', nome: 'P1', peso: 50, nota: 7 }] } }
    expect(reabrirUltimoSemestre(escondido)).toMatchObject({ ok: false, motivo: 'semestre-com-dados' })
  })

  it('sem histórico, não reabre', () => {
    const s = criarEstadoExemplo()
    expect(reabrirUltimoSemestre(s)).toMatchObject({ ok: false, motivo: 'sem-historico', estado: s })
  })
})

describe('histórico: arquivar, média ponderada e créditos', () => {
  const s = encerrar(criarEstadoExemplo(), { ...DECISOES, COM: { resultado: 'trancado', notaFinal: null } })

  it('arquivar alterna sem apagar', () => {
    const a = alternarArquivado('sem-2026-2')(s)
    expect(a.historico[0].arquivado).toBe(true)
    expect(a.historico[0].cursadas).toBe(s.historico[0].cursadas)
    expect(alternarArquivado('sem-2026-2')(a).historico[0].arquivado).toBe(false)
  })

  it('média ponderada por créditos; reprovações só se pedido; trancadas nunca', () => {
    // MFO (4 cr) 8 aprovado; EDA2 (4 cr) 4 reprovado; COM trancada
    expect(mediaPonderada(s, { incluirReprovacoes: false })).toBe(8)
    expect(mediaPonderada(s, { incluirReprovacoes: true })).toBe(6)
    expect(mediaPonderada(criarEstadoExemplo(), { incluirReprovacoes: true })).toBeNull()
  })

  it('créditos por semestre', () => {
    expect(creditosPorSemestre(s)).toEqual([{ id: 'sem-2026-2', rotulo: '2026/2', aprovados: 4, cursados: 8 }])
  })
})
