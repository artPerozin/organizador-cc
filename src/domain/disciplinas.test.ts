import { criarEstadoExemplo } from '@/data/seed'
import { atualizarDisciplina, aulasPrevistas, frequencia, registrarFalta } from './disciplinas'

const base = () => ({ ...criarEstadoExemplo(), semestre: { id: 's', rotulo: '2026/2', inicio: '2026-08-03', fim: '2026-12-11' } })

describe('disciplinas', () => {
  it('previstas = aulas por semana × semanas do período; o número digitado vence', () => {
    const s = base() // MFO: 2 aulas/semana; 03/08–11/12 = 19 semanas
    expect(aulasPrevistas(s, 'MFO')).toBe(38)
    expect(aulasPrevistas(atualizarDisciplina('MFO', { aulasPrevistas: 30 })(s), 'MFO')).toBe(30)
  })
  it('sem período ou sem aulas não inventa limite', () => {
    const s = { ...base(), semestre: { id: 's', rotulo: '2026/2', inicio: '', fim: '' } }
    expect(frequencia(s, 'MFO')).toMatchObject({ previstas: null, limite: null, tom: 'ok' })
  })
  it('falta soma, desfaz e nunca fica negativa; o tom acompanha o limite de 25%', () => {
    let s = base() // limite = floor(38 × 0,25) = 9
    s = registrarFalta('MFO', -1)(s)
    expect(frequencia(s, 'MFO')).toMatchObject({ faltas: 0, limite: 9, restam: 9, tom: 'ok' })
    for (let i = 0; i < 7; i++) s = registrarFalta('MFO', 1)(s)
    expect(frequencia(s, 'MFO').tom).toBe('atencao')
    s = registrarFalta('MFO', 1)(registrarFalta('MFO', 1)(s))
    expect(frequencia(s, 'MFO').tom).toBe('risco')
    expect(frequencia(registrarFalta('MFO', 1)(s), 'MFO')).toMatchObject({ restam: -1, tom: 'estourou' })
  })
  it('editar a ficha preserva os outros campos', () => {
    const s = atualizarDisciplina('MFO', { sala: 'F-205' })(atualizarDisciplina('MFO', { professor: 'Ana' })(base()))
    expect(s.disciplinas.MFO).toMatchObject({ professor: 'Ana', sala: 'F-205', faltas: 0 })
  })
})
