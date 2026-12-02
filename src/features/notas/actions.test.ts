import { criarEstadoInicial } from '@/data/seed'
import { adicionarAvaliacao, lancarNota, mudarPeso, mudarVisao, removerAvaliacao } from './actions'
import { calc } from './domain'

describe('actions', () => {
  const s = criarEstadoInicial()

  it('lança e apaga nota sem tocar no resto do estado', () => {
    const s2 = lancarNota('MFO', 'mfo-p2', 6)(s)
    expect(s2.notas.MFO.find((a) => a.id === 'mfo-p2')!.nota).toBe(6)
    expect(calc(s2.notas.MFO).msg).toBe('Média final 7,45, passou')
    expect(s2.notas.COM).toBe(s.notas.COM)
    expect(s2.entregas).toBe(s.entregas)
    expect(s.notas.MFO.find((a) => a.id === 'mfo-p2')!.nota).toBeNull() // imutável
    expect(lancarNota('MFO', 'mfo-p2', null)(s2).notas.MFO.find((a) => a.id === 'mfo-p2')!.nota).toBeNull()
  })

  it('muda peso e o resumo acompanha (aceitação 4)', () => {
    const s2 = mudarPeso('COM', 'com-p2', 25)(s)
    expect(calc(s2.notas.COM).tw).toBe(90)
  })

  it('adiciona avaliação pendente (inclusive em matéria sem notas) e remove', () => {
    const s2 = adicionarAvaliacao('MFO', 'Seminário', 10, 'novo')(s)
    expect(s2.notas.MFO.at(-1)).toEqual({ id: 'novo', nome: 'Seminário', peso: 10, nota: null })
    expect(calc(s2.notas.MFO).tw).toBe(110)
    const s3 = removerAvaliacao('MFO', 'novo')(s2)
    expect(s3.notas.MFO).toEqual(s.notas.MFO)
    expect(adicionarAvaliacao('TEG', 'Prova', 50)(s).notas.TEG).toHaveLength(1)
    expect(removerAvaliacao('TEG', 'x')(s).notas.TEG).toEqual([])
  })

  it('ids gerados são únicos', () => {
    const s2 = adicionarAvaliacao('MFO', 'B', 0)(adicionarAvaliacao('MFO', 'A', 0)(s))
    const [a, b] = s2.notas.MFO.slice(-2)
    expect(a.id).not.toBe(b.id)
  })

  it('persiste a visão em prefs.notas', () => {
    expect(mudarVisao('simulador')(s).prefs).toEqual({ ...s.prefs, notas: 'simulador' })
  })
})
