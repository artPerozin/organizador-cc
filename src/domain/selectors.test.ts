import { criarEstadoInicial } from '@/data/seed'
import { CURRICULO } from '@/data/curriculo'
import { entregasDoDia, materia, textoPeso } from './selectors'

describe('selectors', () => {
  const s = criarEstadoInicial()
  const e = (id: string) => s.entregas.find((x) => x.id === id)!
  it('textoPeso como nos wireframes', () => {
    expect(textoPeso(e('e2'), s.notas)).toBe('parte de Listas (20%)')
    expect(textoPeso(e('e3'), s.notas)).toBe('vale 30%')
    expect(textoPeso(e('e6'), s.notas)).toBe('vale 35%')
    expect(textoPeso({ ...e('e3'), valeNota: false }, s.notas)).toBe('')
  })
  it('entregas do dia e lookup', () => {
    expect(entregasDoDia(s, '2026-12-04').map((x) => x.id)).toEqual(['e3'])
    expect(materia('TEG')?.preReqs).toEqual(['EDA1'])
  })
  it('currículo íntegro: 54 matérias, pré-requisitos existentes, 9 fases', () => {
    expect(CURRICULO).toHaveLength(54)
    const ids = new Set(CURRICULO.map((m) => m.id))
    expect(ids.size).toBe(54)
    for (const m of CURRICULO) for (const p of m.preReqs) expect(ids.has(p), `${m.id}→${p}`).toBe(true)
    expect(Math.max(...CURRICULO.map((m) => m.fase))).toBe(9)
  })
})

describe('entregas órfãs e vínculo de avaliação', () => {
  it('entregas de matéria que saiu de "cursando" somem das telas', async () => {
    const { entregasAtivas } = await import('./selectors')
    const s = criarEstadoInicial()
    expect(entregasAtivas(s)).toHaveLength(7)
    s.status.COM = 'none'
    expect(entregasAtivas(s).map((x) => x.materiaId)).not.toContain('COM')
    expect(entregasDoDia(s, '2026-12-07')).toEqual([]) // Trabalho 2 · COM
  })
  it('remover avaliação desvincula as entregas (sem vínculo morto)', async () => {
    const { removerAvaliacao } = await import('@/features/notas/actions')
    const s2 = removerAvaliacao('MFO', 'mfo-p2')(criarEstadoInicial())
    const e3 = s2.entregas.find((x) => x.id === 'e3')!
    expect(e3).toMatchObject({ avaliacaoId: null, valeNota: false })
    expect(s2.notas.MFO.some((a) => a.id === 'mfo-p2')).toBe(false)
  })
})
