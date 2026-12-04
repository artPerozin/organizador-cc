import { criarEstadoExemplo } from '@/data/seed'
import { CURRICULO } from '@/data/curriculo'
import { entregasDoDia, materia, textoPeso } from './selectors'

describe('selectors', () => {
  const s = criarEstadoExemplo()
  const e = (id: string) => s.entregas.find((x) => x.id === id)!
  it('textoPeso como nos wireframes', () => {
    expect(textoPeso(e('e2'), s.notas)).toBe('parte de Listas (20%)')
    expect(textoPeso(e('e3'), s.notas)).toBe('vale 30%')
    expect(textoPeso(e('e6'), s.notas)).toBe('vale 35%')
    expect(textoPeso({ ...e('e3'), valeNota: false }, s.notas)).toBe('')
    const a = s.notas[e('e3').materiaId].find((x) => x.id === e('e3').avaliacaoId)!
    expect(textoPeso(e('e3'), { ...s.notas, [e('e3').materiaId]: [{ ...a, peso: 12.5 }] })).toBe('vale 12,5%')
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
    const s = criarEstadoExemplo()
    expect(entregasAtivas(s)).toHaveLength(7)
    s.status.COM = 'none'
    expect(entregasAtivas(s).map((x) => x.materiaId)).not.toContain('COM')
    expect(entregasDoDia(s, '2026-12-07')).toEqual([]) // Trabalho 2 · COM
  })
  it('remover avaliação desvincula as entregas (sem vínculo morto)', async () => {
    const { removerAvaliacao } = await import('@/features/notas/actions')
    const s2 = removerAvaliacao('MFO', 'mfo-p2')(criarEstadoExemplo())
    const e3 = s2.entregas.find((x) => x.id === 'e3')!
    expect(e3).toMatchObject({ avaliacaoId: null, valeNota: false })
    expect(s2.notas.MFO.some((a) => a.id === 'mfo-p2')).toBe(false)
  })
})

describe('semestre atual, nomes e prazos (v2)', () => {
  it('aulasAtivas: só matérias cursando (conflito de horário ignora aulas escondidas)', async () => {
    const { aulasAtivas } = await import('./selectors')
    const { conflitoAula } = await import('@/features/semana/domain')
    const s = criarEstadoExemplo()
    s.status.MFO = 'done'
    const r = { materiaId: 'TEG', dia: '1', inicio: '08:00', fim: '10:00', sala: 'X', professor: '' } // Seg 08–10 era de MFO
    expect(aulasAtivas(s).some((a) => a.materiaId === 'MFO')).toBe(false)
    expect(conflitoAula(r, s.aulas)?.materiaId).toBe('MFO')
    expect(conflitoAula(r, aulasAtivas(s))).toBeUndefined()
  })

  it('nome/sigla exibidos usam o nome dado à optativa; ficha ausente = vazia', async () => {
    const { infoDisciplina, nomeMateria, siglaMateria } = await import('./selectors')
    const s = criarEstadoExemplo()
    expect([nomeMateria(s, 'OP1'), siglaMateria(s, 'OP1')]).toEqual(['Optativa I', 'OP I'])
    expect(infoDisciplina(s, 'OP1')).toEqual({ nome: '', professor: '', email: '', sala: '', links: [], anotacoes: '', faltas: 0, aulasPrevistas: null })
    s.disciplinas.OP1 = { ...infoDisciplina(s, 'OP1'), nome: 'Aprendizado de Máquina' }
    expect([nomeMateria(s, 'OP1'), siglaMateria(s, 'OP1')]).toEqual(['Aprendizado de Máquina', 'Aprendizado de Máquina'])
    expect(siglaMateria(s, 'EDA2')).toBe('EDA II')
    expect(siglaMateria(s, 'NAO-EXISTE')).toBe('NAO-EXISTE')
  })

  it('entrega sem hora vai para o fim do dia em todas as visões', () => {
    const s = criarEstadoExemplo()
    const base = s.entregas[0]
    s.entregas = [{ ...base, id: 'sem', hora: '', data: '2026-12-09' }, { ...base, id: 'tarde', hora: '23:00', data: '2026-12-09' }, { ...base, id: 'cedo', hora: '07:00', data: '2026-12-09' }]
    expect(entregasDoDia(s, '2026-12-09').map((e) => e.id)).toEqual(['cedo', 'tarde', 'sem'])
  })

  it('prova passada e não marcada: aguardando nota (não atrasada)', async () => {
    const { aguardandoNota, estaAtrasada } = await import('./selectors')
    const e3 = criarEstadoExemplo().entregas.find((x) => x.id === 'e3')! // Prova 2 · MFO em 04/12
    expect([aguardandoNota(e3, '2026-12-05'), estaAtrasada(e3, '2026-12-05')]).toEqual([true, false])
    expect([aguardandoNota(e3, '2026-12-04'), aguardandoNota({ ...e3, entregue: true }, '2026-12-05')]).toEqual([false, false])
  })
})
