import { criarEstadoExemplo } from '@/data/seed'
import type { Entrega } from '@/domain/types'
import {
  atrasadas, estaAtrasada, filtrar, grupoDe, NOVA_AVALIACAO, ordenar, pendentes, proximos7Dias, RASCUNHO_VAZIO, rotulo, rotuloCurto,
  subPainel, textoAtrasadas, textoPendentes, textoRelativo, validar,
} from './domain'

const HOJE = '2026-12-02' // quarta; semana Seg 30/11 – Dom 06/12
const s = criarEstadoExemplo()
const por = (id: string) => s.entregas.find((e) => e.id === id)!
const com = (p: Partial<Entrega>): Entrega => ({ ...por('e2'), ...p })

describe('grupoDe (RF-E2)', () => {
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
  })
  it('hoje no domingo: semana ainda é Seg–Dom (não começa no domingo)', () => {
    expect(grupoDe(com({ data: '2026-12-06' }), '2026-12-06')).toBe('semana')
    expect(grupoDe(com({ data: '2026-12-07' }), '2026-12-06')).toBe('proxima')
    expect(grupoDe(com({ data: '2026-11-30' }), '2026-12-06')).toBe('atrasada')
  })
  it('entregue vence atrasada', () => {
    expect(grupoDe(com({ data: '2026-11-01', entregue: true }), HOJE)).toBe('entregue')
  })
})

describe('prova passada não marcada: aguardando nota, não atrasada', () => {
  const prova = com({ id: 'p', tipo: 'Prova', data: '2026-12-01' })
  it('não conta como atrasada em grupos, selos, banner e relativo', () => {
    expect(estaAtrasada(prova, HOJE)).toBe(false)
    expect(grupoDe(prova, HOJE)).toBe('aguardando')
    expect(textoRelativo(prova, HOJE)).toBe('aguardando nota')
    expect(atrasadas([...s.entregas, prova], HOJE).map((e) => e.id)).toEqual(['e1'])
  })
  it('trabalho passado continua atrasado; prova de hoje ou futura segue normal', () => {
    expect(estaAtrasada(com({ tipo: 'Trabalho', data: '2026-12-01' }), HOJE)).toBe(true)
    expect(grupoDe(com({ tipo: 'Prova', data: HOJE }), HOJE)).toBe('semana')
  })
})

describe('pendentes e ordem (RF-E1)', () => {
  it('"6 pendentes" no seed; rótulo "Título · SIGLA"', () => {
    expect(rotulo(por('e1'))).toBe('Lista 5 · EDA II')
    expect(textoPendentes(pendentes(s.entregas))).toBe('6 pendentes')
    expect(textoPendentes(1)).toBe('1 pendente')
  })
  it('ordena por data e hora; sem hora = fim do dia', () => {
    const es = [com({ id: 'b', data: '2026-12-03', hora: '23:59' }), com({ id: 'a', data: '2026-12-03', hora: '08:00' }), com({ id: 'c', data: HOJE, hora: '' }), com({ id: 'd', data: '2026-12-03', hora: '' })]
    expect(ordenar(es).map((e) => e.id)).toEqual(['c', 'a', 'b', 'd'])
  })
})

describe('filtrar (RF-E5)', () => {
  it('por tipo, por matéria e combinados', () => {
    expect(filtrar(s.entregas, 'Todos', '')).toHaveLength(7)
    expect(filtrar(s.entregas, 'Prova', '').map((e) => e.id)).toEqual(['e3', 'e5', 'e6'])
    expect(filtrar(s.entregas, 'Todos', 'COM').map((e) => e.id)).toEqual(['e4', 'e6'])
    expect(filtrar(s.entregas, 'Lista', 'EDA2').map((e) => e.id)).toEqual(['e1', 'e2'])
    expect(filtrar(s.entregas, 'Trabalho', 'MFO')).toEqual([])
  })
})

describe('textos do item (RF-E4)', () => {
  it('relativo: atrasada há N dias, amanhã, em N dias, entregue', () => {
    expect(['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7'].map((id) => textoRelativo(por(id), HOJE))).toEqual(
      ['atrasada há 2 dias', 'amanhã', 'em 2 dias', 'em 5 dias', 'em 8 dias', 'em 12 dias', 'entregue'])
    expect(textoRelativo(com({ data: HOJE }), HOJE)).toBe('hoje')
    expect(textoRelativo(com({ data: '2026-12-01' }), HOJE)).toBe('atrasada há 1 dia')
  })
  it('chip do calendário abrevia Trabalho', () => {
    expect(rotuloCurto(por('e4'))).toBe('Trab. 2 · COM')
    expect(rotuloCurto(por('e3'))).toBe('Prova 2 · MFO')
    expect(rotuloCurto(com({ titulo: 'Trabalhosa' }))).toBe('Trabalhosa · EDA II')
  })
})

describe('calendário (RF-E7)', () => {
  it('próximos 7 dias = 03/12, 04/12, 07/12 no seed; inclui hoje; exclui entregues e dia 8', () => {
    expect(proximos7Dias(s.entregas, HOJE).map((e) => e.data)).toEqual(['2026-12-03', '2026-12-04', '2026-12-07'])
    const es = [com({ id: 'h', data: HOJE }), com({ id: 'd7', data: '2026-12-09' }), com({ id: 'd8', data: '2026-12-10' }), com({ id: 'x', data: '2026-12-03', entregue: true })]
    expect(proximos7Dias(es, HOJE).map((e) => e.id)).toEqual(['h', 'd7'])
  })
  it('linha auxiliar do painel como no artefato', () => {
    expect(subPainel(por('e2'), s.notas, HOJE)).toBe('amanhã')
    expect(subPainel(por('e3'), s.notas, HOJE)).toBe('em 2 dias · vale 30%')
    expect(subPainel(por('e4'), s.notas, HOJE)).toBe('em 5 dias · vale 15%')
  })
  it('banner de atrasadas no singular e no plural', () => {
    expect(textoAtrasadas(atrasadas(s.entregas, HOJE))).toEqual({ titulo: '1 atrasada:', lista: 'Lista 5 · EDA II (30/11)' })
    const dois = atrasadas([...s.entregas, com({ id: 'z', titulo: 'Trabalho 9', materiaId: 'COM', data: '2026-12-01' })], HOJE)
    expect(textoAtrasadas(dois)).toEqual({ titulo: '2 atrasadas:', lista: 'Lista 5 · EDA II (30/11), Trabalho 9 · COM (01/12)' })
  })
})

describe('validar (RF-E6)', () => {
  it('título, matéria, tipo e data obrigatórios', () => {
    expect(Object.keys(validar(RASCUNHO_VAZIO))).toEqual(['titulo', 'materiaId', 'tipo', 'data'])
    expect(validar({ ...RASCUNHO_VAZIO, titulo: '   ' }).titulo).toBe('Informe o título.')
  })
  it('válido sem hora/observação; nome exigido só ao criar avaliação com Vale nota', () => {
    const ok = { ...RASCUNHO_VAZIO, titulo: 'Lista 7', materiaId: 'MFO', tipo: 'Lista' as const, data: '2026-12-11' }
    expect(validar(ok)).toEqual({})
    expect(validar({ ...ok, valeNota: true, avaliacao: NOVA_AVALIACAO })).toEqual({ novaAvaliacao: 'Informe o nome da nova avaliação.' })
    expect(validar({ ...ok, valeNota: false, avaliacao: NOVA_AVALIACAO })).toEqual({})
  })
})
