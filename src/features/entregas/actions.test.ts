import { criarEstadoExemplo } from '@/data/seed'
import { textoPeso } from '@/domain/selectors'
import { adicionar, criarAvaliacao, definirVisao, editar, mover, remover, restaurar } from './actions'
import { NOVA_AVALIACAO, porColuna, RASCUNHO_VAZIO, type Rascunho } from './domain'

const r: Rascunho = { ...RASCUNHO_VAZIO, titulo: ' Lista 7 ', materiaId: 'MFO', tipo: 'Lista', data: '2026-12-11', hora: '23:59' }

describe('actions', () => {
  it('definirVisao grava prefs.entregas', () => {
    expect(definirVisao('calendario')(criarEstadoExemplo()).prefs.entregas).toBe('calendario')
  })

  it('adicionar cria entrega pendente sem nota (avaliacaoId null) com o id recebido', () => {
    const s = adicionar({ ...r, avaliacao: 'mfo-listas' }, 'x1')(criarEstadoExemplo())
    expect(s.entregas.at(-1)).toEqual({
      id: 'x1', titulo: 'Lista 7', materiaId: 'MFO', tipo: 'Lista', data: '2026-12-11', hora: '23:59',
      valeNota: false, avaliacaoId: null, observacao: '', entregue: false,
    })
  })

  it('sem id, gera um novo e único (nunca reaproveita ids apagados)', () => {
    const s0 = remover('e7')(criarEstadoExemplo())
    const a = adicionar(r)(s0).entregas.at(-1)!.id
    const b = adicionar(r)(s0).entregas.at(-1)!.id
    expect(a).not.toBe(b)
    expect(s0.entregas.map((e) => e.id)).not.toContain(a)
  })

  it('Estudo nunca vale nota', () => {
    const s0 = criarEstadoExemplo()
    const s = adicionar({ ...r, tipo: 'Estudo', valeNota: true, avaliacao: NOVA_AVALIACAO, novaAvaliacao: 'X' })(s0)
    expect(s.entregas.at(-1)).toMatchObject({ tipo: 'Estudo', valeNota: false, avaliacaoId: null })
    expect(s.notas).toBe(s0.notas)
  })

  it('"Nova avaliação…" sem "Vale nota" não cria avaliação', () => {
    const s0 = criarEstadoExemplo()
    const s = adicionar({ ...r, avaliacao: NOVA_AVALIACAO, novaAvaliacao: 'X' })(s0)
    expect(s.notas).toBe(s0.notas)
    expect(s.entregas.at(-1)!.avaliacaoId).toBeNull()
  })

  it('adicionar vincula avaliação existente', () => {
    const s0 = criarEstadoExemplo()
    const s = adicionar({ ...r, valeNota: true, avaliacao: 'mfo-listas' })(s0)
    expect(s.notas).toBe(s0.notas)
    const e = s.entregas.at(-1)!
    expect(e.avaliacaoId).toBe('mfo-listas')
    expect(textoPeso(e, s.notas)).toBe('parte de Listas (20%)')
  })

  it('"Nova avaliação…" acrescenta {nome, peso, nota null} em Notas e vincula', () => {
    const s0 = criarEstadoExemplo()
    const s = adicionar({ ...r, tipo: 'Trabalho', valeNota: true, avaliacao: NOVA_AVALIACAO, novaAvaliacao: ' Seminário ', pesoAvaliacao: '15' }, 'x1', 'av-x')(s0)
    expect(s.notas.MFO).toHaveLength(5)
    expect(s.notas.MFO.at(-1)).toEqual({ id: 'av-x', nome: 'Seminário', peso: 15, nota: null })
    expect(s.entregas.at(-1)!.avaliacaoId).toBe('av-x')
    expect(textoPeso(s.entregas.at(-1)!, s.notas)).toBe('vale 15%')
    expect(s.notas.COM).toBe(s0.notas.COM) // outras matérias intactas
    expect(s0.notas.MFO).toHaveLength(4)
  })

  it('criarAvaliacao em matéria sem notas; ids gerados não se repetem', () => {
    const s0 = criarEstadoExemplo()
    const novo = criarAvaliacao('TEG', ' Prova 1 ', 40, 'av-1')(s0)
    expect(novo.notas.TEG).toEqual([{ id: 'av-1', nome: 'Prova 1', peso: 40, nota: null }])
    const [a, b] = criarAvaliacao('TEG', 'Y', 10)(criarAvaliacao('TEG', 'X', 10)(s0)).notas.TEG
    expect(a.id).not.toBe(b.id)
  })

  it('rascunho inválido não altera o estado', () => {
    const s = criarEstadoExemplo()
    expect(adicionar({ ...r, titulo: '' })(s)).toBe(s)
    expect(adicionar({ ...r, valeNota: true, avaliacao: NOVA_AVALIACAO, novaAvaliacao: '', pesoAvaliacao: '10' })(s)).toBe(s)
    expect(adicionar({ ...r, valeNota: true, avaliacao: NOVA_AVALIACAO, novaAvaliacao: 'X', pesoAvaliacao: '' })(s)).toBe(s)
  })

  it('mover só troca de coluna; a ordem na coluna é sempre por prazo (inclusive para quem chega depois)', () => {
    let s = mover('e4', 'fazendo')(criarEstadoExemplo())
    s = mover('e2', 'fazendo')(s)
    s = mover('e3', 'fazendo')(s)
    s = adicionar({ ...r, titulo: 'Urgente', data: '2026-12-02', hora: '' }, 'x1')(s)
    s = mover('x1', 'fazendo')(s)
    const fazendo = porColuna(s.entregas).find((c) => c.id === 'fazendo')!.itens.map((e) => e.id)
    expect(fazendo).toEqual(['x1', 'e2', 'e3', 'e4'])
    expect(s.entregas.every((e) => !('ordem' in e))).toBe(true)
    expect(mover('e1', 'entregue')(s).entregas.find((e) => e.id === 'e1')).toMatchObject({ entregue: true })
    expect(mover('e1', 'fazer')(mover('e1', 'entregue')(s)).entregas.find((e) => e.id === 'e1')).toMatchObject({ entregue: false, etapa: 'fazer' })
    expect(mover('zz', 'fazendo')(s)).toBe(s)
  })

  it('editar altera só a entrega alvo; inválido ou inexistente não muda', () => {
    const s = criarEstadoExemplo()
    const e1 = s.entregas.find((e) => e.id === 'e1')!
    const ok = editar('e1', { ...RASCUNHO_VAZIO, titulo: ' Novo ', materiaId: e1.materiaId, tipo: 'Prova', data: '2026-12-20', hora: '', valeNota: false, avaliacao: '' })(s)
    expect(ok.entregas.find((e) => e.id === 'e1')).toMatchObject({ titulo: 'Novo', tipo: 'Prova', data: '2026-12-20', avaliacaoId: null, entregue: e1.entregue })
    expect(ok.entregas.filter((e) => e.id !== 'e1')).toEqual(s.entregas.filter((e) => e.id !== 'e1'))
    expect(editar('e1', RASCUNHO_VAZIO)(s)).toBe(s)
    expect(editar('zz', { ...RASCUNHO_VAZIO, titulo: 'x', materiaId: 'MFO', tipo: 'Lista', data: '2026-12-20' })(s)).toBe(s)
  })

  it('remover tira só a entrega e preserva a avaliação em Notas', () => {
    const s = criarEstadoExemplo()
    const r = remover('e3')(s)
    expect(r.entregas.map((e) => e.id)).not.toContain('e3')
    expect(r.entregas).toHaveLength(s.entregas.length - 1)
    expect(r.notas).toEqual(s.notas)
  })

  it('restaurar (Desfazer da exclusão) devolve a entrega igual; se ainda existe, não duplica', () => {
    const s = criarEstadoExemplo()
    const e3 = s.entregas.find((e) => e.id === 'e3')!
    const volta = restaurar(e3)(remover('e3')(s))
    expect(volta.entregas.find((e) => e.id === 'e3')).toEqual(e3)
    expect(volta.entregas).toHaveLength(s.entregas.length)
    expect(restaurar(e3)(s)).toBe(s)
  })
})
