import { criarEstadoExemplo } from '@/data/seed'
import { adicionarAula, definirSemestre, definirVisao, removerAula } from './actions'

describe('actions da semana', () => {
  it('adiciona e remove aula sem mutar o estado', () => {
    const s = criarEstadoExemplo()
    const dados = { materiaId: 'COM', dia: 6 as const, inicio: '09:00', fim: '11:00', sala: 'F-205', professor: '' }
    const t = adicionarAula(dados, 'nova')(s)
    expect(t.aulas.at(-1)).toEqual({ ...dados, id: 'nova' })
    expect(s.aulas).toHaveLength(6)
    expect(removerAula('nova')(t).aulas).toEqual(s.aulas)
    expect(adicionarAula(dados)(s).aulas.at(-1)?.id).not.toBe(adicionarAula(dados)(s).aulas.at(-1)?.id) // id novo a cada criação
  })

  it('define período do semestre e visão', () => {
    const s = criarEstadoExemplo()
    expect(definirSemestre({ inicio: '2026-08-03' })(s).semestre).toEqual({ id: 'sem-2026-2', rotulo: '2026/2', inicio: '2026-08-03', fim: '' })
    expect(definirVisao('agenda')(s).prefs).toEqual({ ...s.prefs, semana: 'agenda' })
    expect(s.prefs.semana).toBe('grade')
  })
})
