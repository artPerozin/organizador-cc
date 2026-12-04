import { criarEstadoExemplo } from '@/data/seed'
import {
  adicionarAvaliacao, ajustarPesos, desfazerLancamento, lancarNota, lancarNotaPendente, mudarPeso, provasPendentes, removerAvaliacao,
  renomearAvaliacao, restaurarAvaliacao,
} from './actions'
import { calc } from './domain'

describe('actions', () => {
  const s = criarEstadoExemplo()
  const entrega = (st: typeof s, id: string) => st.entregas.find((e) => e.id === id)!

  it('lança e apaga nota sem tocar no resto do estado', () => {
    const s2 = lancarNota('MFO', 'mfo-p2', 6)(s)
    expect(s2.notas.MFO.find((a) => a.id === 'mfo-p2')!.nota).toBe(6)
    expect(calc(s2.notas.MFO).msg).toBe('Média final 7,45, passou')
    expect(s2.notas.COM).toBe(s.notas.COM)
    expect(s2.entregas.filter((e) => e.entregue !== s.entregas.find((x) => x.id === e.id)!.entregue).map((e) => e.avaliacaoId)).toEqual(['mfo-p2']) // só a prova vinculada fica feita
    expect(lancarNota('MFO', 'mfo-p2', null)(s).entregas).toBe(s.entregas) // limpar não mexe em entregas
    expect(s.notas.MFO.find((a) => a.id === 'mfo-p2')!.nota).toBeNull() // imutável
    expect(lancarNota('MFO', 'mfo-p2', null)(s2).notas.MFO.find((a) => a.id === 'mfo-p2')!.nota).toBeNull()
  })

  it('muda peso, renomeia e ajusta vários pesos de uma vez', () => {
    expect(calc(mudarPeso('COM', 'com-p2', 25)(s).notas.COM).tw).toBe(90)
    expect(renomearAvaliacao('COM', 'com-p2', 'Prova final')(s).notas.COM.find((a) => a.id === 'com-p2')!.nome).toBe('Prova final')
    const s2 = ajustarPesos('COM', { 'com-p1': 40, 'com-p2': 30, inexistente: 99 })(s)
    expect(s2.notas.COM.map((a) => a.peso)).toEqual([40, 15, 15, 30])
    expect(s2.notas.MFO).toBe(s.notas.MFO)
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

  it('"+ Lançar nota" marca como feita só a prova pendente vinculada; desfazer volta tudo', () => {
    expect(provasPendentes(s, 'mfo-p2')).toEqual(['e3'])
    expect(provasPendentes(s, 'eda2-listas')).toEqual([]) // listas não são provas
    const s2 = lancarNotaPendente('MFO', 'mfo-p2', 7.5)(s)
    expect(s2.notas.MFO.find((a) => a.id === 'mfo-p2')!.nota).toBe(7.5)
    expect(entrega(s2, 'e3').entregue).toBe(true)
    expect(s2.entregas.filter((e) => e.entregue).map((e) => e.id)).toEqual(['e3', 'e7'])
    const lista = lancarNotaPendente('EDA2', 'eda2-listas', 9)(s)
    expect(lista.entregas.filter((e) => e.entregue).map((e) => e.id)).toEqual(['e7']) // Lista 5/6 continuam pendentes
    const s3 = desfazerLancamento('MFO', 'mfo-p2', ['e3'])(s2)
    expect(s3.notas.MFO).toEqual(s.notas.MFO)
    expect(entrega(s3, 'e3').entregue).toBe(false)
  })

  it('remover desvincula as entregas; restaurar devolve a avaliação na mesma posição e o vínculo', () => {
    const a = s.notas.EDA2[1] // Listas (Lista 5 e Lista 6)
    const s2 = removerAvaliacao('EDA2', a.id)(s)
    expect(s2.notas.EDA2.map((x) => x.id)).toEqual(['eda2-p1', 'eda2-t', 'eda2-p2'])
    expect(entrega(s2, 'e1')).toMatchObject({ avaliacaoId: null, valeNota: false })
    const s3 = restaurarAvaliacao('EDA2', a, 1, ['e1', 'e2'])(s2)
    expect(s3.notas.EDA2).toEqual(s.notas.EDA2)
    expect(entrega(s3, 'e1')).toMatchObject({ avaliacaoId: 'eda2-listas', valeNota: true })
    expect(restaurarAvaliacao('EDA2', a, 1, ['e1'])(s3)).toEqual(s3) // restaurar de novo não duplica
  })
})
