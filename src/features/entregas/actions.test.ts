import { criarEstadoInicial } from '@/data/seed'
import { textoPeso } from '@/domain/selectors'
import { adicionar, alternarEntregue, criarAvaliacao, definirVisao, idNovo } from './actions'
import { NOVA_AVALIACAO, RASCUNHO_VAZIO, type Rascunho } from './domain'

const r: Rascunho = { ...RASCUNHO_VAZIO, titulo: ' Lista 7 ', materiaId: 'MFO', tipo: 'Lista', data: '2026-12-11', hora: '23:59' }

describe('actions', () => {
  it('alternarEntregue marca/desmarca sem mutar', () => {
    const s = criarEstadoInicial()
    const a = alternarEntregue('e2')(s)
    expect(a.entregas.find((e) => e.id === 'e2')!.entregue).toBe(true)
    expect(s.entregas.find((e) => e.id === 'e2')!.entregue).toBe(false)
    expect(alternarEntregue('e2')(a).entregas.find((e) => e.id === 'e2')!.entregue).toBe(false)
  })

  it('definirVisao grava prefs.entregas', () => {
    expect(definirVisao('calendario')(criarEstadoInicial()).prefs.entregas).toBe('calendario')
  })

  it('idNovo pula ids usados', () => {
    expect(idNovo('e', ['e1', 'e2', 'e4'])).toBe('e3')
  })

  it('adicionar cria entrega pendente sem nota (avaliacaoId null)', () => {
    const s = adicionar({ ...r, avaliacao: 'mfo-listas' })(criarEstadoInicial())
    expect(s.entregas.at(-1)).toEqual({
      id: 'e8', titulo: 'Lista 7', materiaId: 'MFO', tipo: 'Lista', data: '2026-12-11', hora: '23:59',
      valeNota: false, avaliacaoId: null, observacao: '', entregue: false,
    })
  })

  it('"Nova avaliação…" sem "Vale nota" não cria avaliação', () => {
    const s0 = criarEstadoInicial()
    const s = adicionar({ ...r, avaliacao: NOVA_AVALIACAO, novaAvaliacao: 'X' })(s0)
    expect(s.notas).toBe(s0.notas)
    expect(s.entregas.at(-1)!.avaliacaoId).toBeNull()
  })

  it('adicionar vincula avaliação existente', () => {
    const s0 = criarEstadoInicial()
    const s = adicionar({ ...r, valeNota: true, avaliacao: 'mfo-listas' })(s0)
    expect(s.notas).toBe(s0.notas)
    const e = s.entregas.at(-1)!
    expect(e.avaliacaoId).toBe('mfo-listas')
    expect(textoPeso(e, s.notas)).toBe('parte de Listas (20%)')
  })

  it('"Nova avaliação…" acrescenta {peso 0, nota null} em Notas e vincula', () => {
    const s0 = criarEstadoInicial()
    const s = adicionar({ ...r, tipo: 'Trabalho', valeNota: true, avaliacao: NOVA_AVALIACAO, novaAvaliacao: ' Seminário ' })(s0)
    expect(s.notas.MFO).toHaveLength(5)
    expect(s.notas.MFO.at(-1)).toEqual({ id: 'mfo-av1', nome: 'Seminário', peso: 0, nota: null })
    expect(s.entregas.at(-1)!.avaliacaoId).toBe('mfo-av1')
    expect(textoPeso(s.entregas.at(-1)!, s.notas)).toBe('vale 0%')
    expect(s.notas.COM).toBe(s0.notas.COM) // outras matérias intactas
    expect(s0.notas.MFO).toHaveLength(4)
  })

  it('criarAvaliacao em matéria sem notas e sem reaproveitar id ainda vinculado', () => {
    const s0 = criarEstadoInicial()
    const novo = criarAvaliacao('TEG', 'Prova 1')(s0)
    expect(novo.notas.TEG).toEqual([{ id: 'teg-av1', nome: 'Prova 1', peso: 0, nota: null }])
    const orfa = { ...s0, entregas: [...s0.entregas, { ...s0.entregas[0], id: 'e9', materiaId: 'TEG', avaliacaoId: 'teg-av1' }] }
    expect(criarAvaliacao('TEG', 'X')(orfa).notas.TEG[0].id).toBe('teg-av2')
  })

  it('rascunho inválido não altera o estado', () => {
    const s = criarEstadoInicial()
    expect(adicionar({ ...r, titulo: '' })(s)).toBe(s)
    expect(adicionar({ ...r, valeNota: true, avaliacao: NOVA_AVALIACAO, novaAvaliacao: '' })(s)).toBe(s)
  })
})
