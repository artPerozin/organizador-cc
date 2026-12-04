import { criarEstadoExemplo } from '@/data/seed'
import type { Entrega } from '@/domain/types'
import {
  atrasadas, avaliacaoSugerida, dataCompleta, estadoDe, estaAtrasada, filtrar, grupoDe, lerPeso, linkNotas, NOVA_AVALIACAO, ordenar,
  pendentes, porColuna, proximos7Dias, RASCUNHO_VAZIO, rascunhoDe, rascunhoNovo, rotulo, rotuloFiltro, textoAtrasadas, textoContexto,
  textoPendentes, textoRelativo, validar,
} from './domain'

const HOJE = '2026-12-02' // quarta; semana Seg 30/11 – Dom 06/12
const s = criarEstadoExemplo()
const por = (id: string) => s.entregas.find((e) => e.id === id)!
const com = (p: Partial<Entrega>): Entrega => ({ ...por('e2'), ...p })

describe('grupoDe (RF-E2, usado pela tela Hoje)', () => {
  it('seed com hoje = 02/12/2026', () => {
    expect(s.entregas.map((e) => [e.id, grupoDe(e, HOJE)])).toEqual([
      ['e1', 'atrasada'], ['e2', 'semana'], ['e3', 'semana'], ['e4', 'proxima'], ['e5', 'proxima'], ['e6', 'proxima'], ['e7', 'entregue'],
    ])
  })
  it('bordas: hoje e domingo são "esta semana"; segunda seguinte é "próximas"; ontem é atrasada', () => {
    expect(grupoDe(com({ data: HOJE }), HOJE)).toBe('semana')
    expect(grupoDe(com({ data: '2026-12-06' }), HOJE)).toBe('semana')
    expect(grupoDe(com({ data: '2026-12-07' }), HOJE)).toBe('proxima')
    expect(grupoDe(com({ data: '2026-12-01' }), HOJE)).toBe('atrasada')
    expect(grupoDe(com({ data: '2026-11-01', entregue: true }), HOJE)).toBe('entregue')
  })
})

describe('estado e textos da entrega', () => {
  const prova = com({ id: 'p', tipo: 'Prova', data: '2026-12-01' })

  it('estado: entregue > aguardando nota (prova passada) > atrasada > pendente', () => {
    expect(s.entregas.map((e) => estadoDe(e, HOJE))).toEqual(['atrasada', 'pendente', 'pendente', 'pendente', 'pendente', 'pendente', 'entregue'])
    expect(estadoDe(prova, HOJE)).toBe('aguardando')
    expect(estadoDe({ ...prova, entregue: true }, HOJE)).toBe('entregue')
    expect(estadoDe(com({ tipo: 'Prova', data: HOJE }), HOJE)).toBe('pendente') // prova de hoje ainda não "aguarda"
    expect(estadoDe(com({ tipo: 'Trabalho', data: '2026-12-01' }), HOJE)).toBe('atrasada')
  })

  it('prova passada não conta como atrasada', () => {
    expect(estaAtrasada(prova, HOJE)).toBe(false)
    expect(atrasadas([...s.entregas, prova], HOJE).map((e) => e.id)).toEqual(['e1'])
  })

  it('relativo: atrasada há N dias, hoje, amanhã, em N dias, aguardando nota, entregue', () => {
    expect(['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7'].map((id) => textoRelativo(por(id), HOJE))).toEqual(
      ['atrasada há 2 dias', 'amanhã', 'em 2 dias', 'em 5 dias', 'em 8 dias', 'em 12 dias', 'entregue'])
    expect(textoRelativo(com({ data: HOJE }), HOJE)).toBe('hoje')
    expect(textoRelativo(com({ data: '2026-12-01' }), HOJE)).toBe('atrasada há 1 dia')
    expect(textoRelativo(prova, HOJE)).toBe('aguardando nota')
  })

  it('data completa secundária; sem hora some; ano quando não é o de hoje', () => {
    expect(dataCompleta(por('e1'), HOJE)).toBe('Seg 30/11 · 23:59')
    expect(dataCompleta(por('e7'), HOJE)).toBe('Sex 27/11')
    expect(dataCompleta(com({ data: '2027-01-04', hora: '' }), HOJE)).toBe('Seg 04/01/2027')
  })

  it('rótulo "Título · SIGLA" (optativa com o nome próprio) e link para Notas', () => {
    expect(rotulo(s, por('e1'))).toBe('Lista 5 · EDA II')
    const t = criarEstadoExemplo()
    t.disciplinas.OP1 = { nome: 'Visão Computacional', professor: '', email: '', sala: '', links: [], anotacoes: '', faltas: 0, aulasPrevistas: null }
    expect(rotulo(t, com({ materiaId: 'OP1' }))).toBe('Lista 6 · Visão Computacional')
    expect(linkNotas('EDA2')).toBe('#/notas?m=EDA2')
  })

  it('contexto do cabeçalho: zeros somem; nada pendente = "Tudo entregue"; vazio = ""', () => {
    expect(textoContexto(s.entregas, HOJE)).toBe('6 pendentes · 1 atrasada')
    expect(textoContexto([...s.entregas, prova], HOJE)).toBe('7 pendentes · 1 atrasada · 1 aguardando nota')
    expect(textoContexto([por('e7')], HOJE)).toBe('Tudo entregue')
    expect(textoContexto([], HOJE)).toBe('')
    expect([textoPendentes(pendentes(s.entregas)), textoPendentes(1), textoAtrasadas(1), textoAtrasadas(3)])
      .toEqual(['6 pendentes', '1 pendente', '1 atrasada', '3 atrasadas'])
  })
})

describe('filtros (iguais nas duas visões)', () => {
  it('por tipo, por matéria e combinados; Estudo é filtrável', () => {
    expect(filtrar(s.entregas, 'Todos', '')).toHaveLength(7)
    expect(filtrar(s.entregas, 'Prova', '').map((e) => e.id)).toEqual(['e3', 'e5', 'e6'])
    expect(filtrar(s.entregas, 'Todos', 'COM').map((e) => e.id)).toEqual(['e4', 'e6'])
    expect(filtrar(s.entregas, 'Lista', 'EDA2').map((e) => e.id)).toEqual(['e1', 'e2'])
    expect(filtrar([...s.entregas, com({ id: 'x', tipo: 'Estudo' })], 'Estudo', '').map((e) => e.id)).toEqual(['x'])
    expect(['Todos', 'Lista', 'Trabalho', 'Prova', 'Estudo'].map((t) => rotuloFiltro(t as never)))
      .toEqual(['Todos', 'Listas', 'Trabalhos', 'Provas', 'Estudo'])
  })
})

describe('próximos 7 dias (calendário)', () => {
  it('hoje até hoje+7 (mesmo fim da lista de Hoje), pendentes, por prazo', () => {
    expect(proximos7Dias(s.entregas, HOJE).map((e) => e.data)).toEqual(['2026-12-03', '2026-12-04', '2026-12-07'])
    const es = [com({ id: 'd6', data: '2026-12-08' }), com({ id: 'h', data: HOJE }), com({ id: 'd7', data: '2026-12-09' }), com({ id: 'd8', data: '2026-12-10' }), com({ id: 'x', data: '2026-12-03', entregue: true }), com({ id: 'ontem', data: '2026-12-01' })]
    expect(proximos7Dias(es, HOJE).map((e) => e.id)).toEqual(['h', 'd6', 'd7']) // 10/12 já passa de hoje+7; atrasada e entregue ficam fora
  })
})

describe('quadro', () => {
  it('colunas por prazo (sem hora = fim do dia); Entregue com as mais recentes primeiro', () => {
    const es = [com({ id: 'b', data: '2026-12-03', hora: '23:59' }), com({ id: 'a', data: '2026-12-03', hora: '08:00' }), com({ id: 'c', data: HOJE, hora: '' }), com({ id: 'd', data: '2026-12-03', hora: '' })]
    expect(ordenar(es).map((e) => e.id)).toEqual(['c', 'a', 'b', 'd'])
    const ents = [com({ id: 'v', data: '2026-11-01', entregue: true }), com({ id: 'n', data: '2026-11-20', entregue: true }), com({ id: 'f', etapa: 'fazendo' })]
    expect(porColuna([...s.entregas, ...ents]).map((c) => [c.id, c.itens.map((e) => e.id)])).toEqual([
      ['fazer', ['e1', 'e2', 'e3', 'e4', 'e5', 'e6']], ['fazendo', ['f']], ['entregue', ['e7', 'n', 'v']],
    ])
  })
})

describe('diálogo de entrega', () => {
  const ok = { ...RASCUNHO_VAZIO, titulo: 'Lista 7', materiaId: 'MFO', tipo: 'Lista' as const, data: '2026-12-11' }

  it('padrões da nova: Lista, hoje+7, 23:59; matéria do filtro e data do dia clicado', () => {
    expect(rascunhoNovo(HOJE)).toEqual({ ...RASCUNHO_VAZIO, tipo: 'Lista', data: '2026-12-09', hora: '23:59' })
    expect(rascunhoNovo(HOJE, { materiaId: 'COM', data: '2026-12-15' })).toMatchObject({ materiaId: 'COM', data: '2026-12-15' })
    expect(rascunhoDe(por('e3'))).toMatchObject({ titulo: 'Prova 2', tipo: 'Prova', hora: '08:00', valeNota: true, avaliacao: 'mfo-p2' })
  })

  it('obrigatórios na ordem da tela; válido sem hora/observação', () => {
    expect(Object.keys(validar(RASCUNHO_VAZIO))).toEqual(['titulo', 'materiaId', 'tipo', 'data'])
    expect(validar({ ...RASCUNHO_VAZIO, titulo: '   ' }).titulo).toBe('Informe o título.')
    expect(validar(ok)).toEqual({})
  })

  it('"Nova avaliação…" exige nome e peso (1–100, vírgula aceita) só com Vale nota e fora de Estudo', () => {
    const nova = { ...ok, valeNota: true, avaliacao: NOVA_AVALIACAO }
    expect(validar(nova)).toEqual({ novaAvaliacao: 'Informe o nome da nova avaliação.', pesoAvaliacao: 'Informe o peso, de 1 a 100%.' })
    expect(validar({ ...nova, novaAvaliacao: 'Seminário', pesoAvaliacao: '12,5' })).toEqual({})
    expect(['0', '101', 'abc', ' '].map((p) => validar({ ...nova, novaAvaliacao: 'X', pesoAvaliacao: p }).pesoAvaliacao)).toEqual(Array(4).fill('Informe o peso, de 1 a 100%.'))
    expect(validar({ ...nova, valeNota: false })).toEqual({})
    expect(validar({ ...nova, tipo: 'Estudo' })).toEqual({})
    expect([lerPeso('20'), lerPeso(' 12,5 '), lerPeso(''), lerPeso('x')]).toEqual([20, 12.5, null, null])
  })

  it('avaliação sugerida: parecida com o tipo e livre (listas dividem); senão a primeira livre; senão nova', () => {
    expect(avaliacaoSugerida(s, 'MFO', 'Lista')).toBe('mfo-listas')
    expect(avaliacaoSugerida(s, 'MFO', 'Prova')).toBe(NOVA_AVALIACAO) // Prova 1 tem nota, Prova 2 é da e3
    expect(avaliacaoSugerida(s, 'MFO', 'Prova', 'e3')).toBe('mfo-p2') // editando a própria e3
    expect(avaliacaoSugerida(s, 'TEG', 'Lista')).toBe(NOVA_AVALIACAO)
    const t = { ...s, entregas: s.entregas.filter((e) => e.id !== 'e4') }
    expect(avaliacaoSugerida(t, 'COM', 'Trabalho')).toBe('com-t2')
    expect(avaliacaoSugerida(t, 'COM', 'Lista')).toBe('com-t2') // nenhuma "Lista" em COM: a primeira livre
  })
})
