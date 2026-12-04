import { criarEstadoExemplo, criarEstadoVazio } from '@/data/seed'
import type { AppState, Entrega } from '@/domain/types'
import { calc } from '@/domain/notas'
import { atualizarDisciplina, frequencia } from '@/domain/disciplinas'
import {
  agendaDeHoje, aguardandoNotaHoje, diaRelativo, fraseDoDia, mensagemNotas, olhoDoDia, precisaDe, proximaEntrega, proximos7Dias,
  quando, quandoFrase, suasMaterias, textoFaltas, umaCasa,
} from './domain'
import { concluir, desfazerNotaDaProva, lancarNotaDaProva, restaurarEntrega } from './actions'

// Exemplo dos wireframes: hoje = qua 02/12/2026 10:06. Aulas: MFO seg/qua 08–10, COM ter/qui 13–15, EDA II qua/sex 19–21.
const QUA_1006 = new Date(2026, 11, 2, 10, 6)
const SEX_1930 = new Date(2026, 11, 4, 19, 30)
const ex = () => criarEstadoExemplo()
const ent = (e: Partial<Entrega> & Pick<Entrega, 'id' | 'data'>): Entrega =>
  ({ titulo: 'Item', materiaId: 'EDA2', tipo: 'Lista', hora: '', valeNota: false, avaliacaoId: null, observacao: '', entregue: false, ...e })
const com = (s: AppState, ...es: Entrega[]): AppState => ({ ...s, entregas: [...s.entregas, ...es] })

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(QUA_1006) })
afterEach(() => vi.useRealTimers())

describe('textos de data', () => {
  it('rótulo-olho com mês abreviado e semestre', () => {
    expect(olhoDoDia('2026-12-04', '2026/2')).toBe('Sexta · 04 dez · 2026/2')
    expect(olhoDoDia('2027-01-10', '2027/1')).toBe('Domingo · 10 jan · 2027/1')
  })
  it('dia relativo: hoje, amanhã, ontem, senão "seg 07/12"; com hora quando houver', () => {
    expect(diaRelativo('2026-12-02', '2026-12-02')).toBe('hoje')
    expect(diaRelativo('2026-12-03', '2026-12-02')).toBe('amanhã')
    expect(diaRelativo('2026-12-01', '2026-12-02')).toBe('ontem')
    expect(diaRelativo('2026-12-07', '2026-12-02')).toBe('seg 07/12')
    expect(quando(ent({ id: 'x', data: '2026-12-07', hora: '23:59' }), '2026-12-02')).toBe('seg 07/12 · 23:59')
    expect(quando(ent({ id: 'x', data: '2026-12-03' }), '2026-12-02')).toBe('amanhã')
    expect(quandoFrase(ent({ id: 'x', data: '2026-12-07', hora: '23:59' }), '2026-12-02')).toBe('seg 07/12 às 23:59')
  })
  it('uma casa arredondando para cima (nunca promete menos do que precisa)', () => {
    expect(umaCasa(6.4)).toBe('6,4')
    expect(umaCasa(1.1666)).toBe('1,2')
    expect(umaCasa(3.01)).toBe('3,1')
    expect(umaCasa(5)).toBe('5,0')
  })
})

describe('frase do herói', () => {
  it('aula em andamento, com a sala da ficha da disciplina', () => {
    const s = atualizarDisciplina('EDA2', { sala: 'F-205' })(ex())
    expect(fraseDoDia(s, SEX_1930)).toBe('Agora: EDA II até 21:00 · F-205')
  })
  it('sala da aula tem precedência sobre a da ficha', () => {
    const s = atualizarDisciplina('EDA2', { sala: 'F-205' })(ex())
    s.aulas = s.aulas.map((a) => (a.id === 'a6' ? { ...a, sala: 'Lab 3' } : a))
    expect(fraseDoDia(s, SEX_1930)).toBe('Agora: EDA II até 21:00 · Lab 3')
  })
  it('antes da aula: próxima aula de hoje (sem sala, sem "·")', () => {
    expect(fraseDoDia(ex(), QUA_1006)).toBe('Próxima aula: EDA II às 19:00')
    expect(fraseDoDia(ex(), new Date(2026, 11, 2, 7, 0))).toBe('Próxima aula: MFO às 08:00')
  })
  it('fim da aula não é "em andamento"; depois da última aula: "Sem mais aulas hoje."', () => {
    expect(fraseDoDia(ex(), new Date(2026, 11, 2, 10, 0))).toBe('Próxima aula: EDA II às 19:00')
    expect(fraseDoDia(ex(), new Date(2026, 11, 4, 21, 30))).toBe('Sem mais aulas hoje.')
  })
  it('domingo (sem aula): a próxima entrega', () => {
    expect(fraseDoDia(ex(), new Date(2026, 11, 6, 10, 0))).toBe('Sem aulas hoje. Próxima entrega: Trabalho 2 · COM, amanhã às 23:59.')
  })
  it('dia sem nada; semestre vazio', () => {
    const s = { ...ex(), entregas: [] }
    expect(fraseDoDia(s, new Date(2026, 11, 5, 9, 0))).toBe('Sem aulas hoje e nada marcado.')
    expect(fraseDoDia(criarEstadoVazio(), QUA_1006)).toBe('Sem aulas nem entregas por enquanto.')
  })
  it('fora do período do semestre não há aula', () => {
    const s = { ...ex(), semestre: { ...ex().semestre, inicio: '2026-08-03', fim: '2026-11-30' } }
    expect(fraseDoDia(s, SEX_1930)).toMatch(/^Sem aulas hoje\. Próxima entrega: Trabalho 2 · COM/)
  })
})

describe('próxima entrega', () => {
  it('pula as já vencidas hoje (pela hora) e as entregues; sem hora vale até o fim do dia', () => {
    const s = com(ex(), ent({ id: 'cedo', data: '2026-12-02', hora: '09:00' }), ent({ id: 'semhora', data: '2026-12-02' }))
    expect(proximaEntrega(s, QUA_1006)?.id).toBe('semhora')
    expect(proximaEntrega(ex(), QUA_1006)?.id).toBe('e2')
  })
})

describe('agenda de hoje', () => {
  it('aulas e entregas por hora, estado das aulas e marca "agora" depois do que já começou', () => {
    const { itens, agoraEm } = agendaDeHoje(ex(), QUA_1006)
    expect(itens.map((i) => i.chave)).toEqual(['a2', 'a5'])
    const [mfo, eda] = itens
    expect(mfo).toMatchObject({ tipo: 'aula', estado: 'encerrada', podeFaltar: true })
    expect(eda).toMatchObject({ tipo: 'aula', estado: 'depois', podeFaltar: false })
    expect(agoraEm).toBe(1)
  })
  it('aula em andamento pode registrar falta; prova do dia entra na hora dela', () => {
    const { itens, agoraEm } = agendaDeHoje(ex(), SEX_1930)
    expect(itens.map((i) => i.chave)).toEqual(['e3', 'a6'])
    expect(itens[0]).toMatchObject({ tipo: 'entrega', passou: true }) // a prova das 08:00 já aconteceu
    expect(agendaDeHoje(ex(), new Date(2026, 11, 4, 7, 0)).itens[0]).toMatchObject({ passou: false })
    expect(itens[1]).toMatchObject({ estado: 'agora', podeFaltar: true })
    expect(agoraEm).toBe(2)
  })
  it('entrega sem hora vai para o fim do dia e fica depois da marca; entregue não aparece', () => {
    const s = com(ex(), ent({ id: 'semhora', data: '2026-12-02' }), ent({ id: 'feita', data: '2026-12-02', hora: '09:00', entregue: true }))
    const { itens, agoraEm } = agendaDeHoje(s, new Date(2026, 11, 2, 23, 0))
    expect(itens.map((i) => i.chave)).toEqual(['a2', 'a5', 'semhora'])
    expect(agoraEm).toBe(2)
  })
  it('professor e sala vêm da ficha quando a aula não tem', () => {
    const s = atualizarDisciplina('MFO', { sala: 'B-12', professor: 'Ana' })(ex())
    expect(agendaDeHoje(s, QUA_1006).itens[0]).toMatchObject({ sala: 'B-12', professor: 'Ana' })
  })
  it('domingo e dia sem nada: agenda vazia', () => {
    expect(agendaDeHoje(ex(), new Date(2026, 11, 6, 10, 0)).itens).toEqual([])
    expect(agendaDeHoje(criarEstadoVazio(), QUA_1006).itens).toEqual([])
  })
  it('matéria que não está mais cursando some da agenda', () => {
    const s = ex()
    s.status = { ...s.status, EDA2: 'done' }
    expect(agendaDeHoje(s, QUA_1006).itens.map((i) => i.chave)).toEqual(['a2'])
  })
})

describe('listas', () => {
  it('próximos 7 dias: de amanhã até hoje+7, pendentes, por prazo', () => {
    expect(proximos7Dias(ex(), '2026-12-02').map((e) => e.id)).toEqual(['e2', 'e3', 'e4'])
    expect(proximos7Dias(ex(), '2026-12-04').map((e) => e.id)).toEqual(['e4', 'e5'])
  })
  it('aguardando nota: prova passada não marcada e sem nota; com nota lançada em Notas sai da lista', () => {
    expect(aguardandoNotaHoje(ex(), '2026-12-04')).toEqual([])
    expect(aguardandoNotaHoje(ex(), '2026-12-05').map((e) => e.id)).toEqual(['e3'])
    const s = ex()
    s.notas = { ...s.notas, MFO: s.notas.MFO.map((a) => (a.id === 'mfo-p2' ? { ...a, nota: 8 } : a)) }
    expect(aguardandoNotaHoje(s, '2026-12-05')).toEqual([])
  })
  it('aguardando nota inclui prova sem avaliação vinculada; lista passada não entra (é atrasada)', () => {
    const s = com(ex(), ent({ id: 'p', tipo: 'Prova', data: '2026-12-01' }))
    expect(aguardandoNotaHoje(s, '2026-12-02').map((e) => e.id)).toEqual(['p'])
  })
  it('"precisa de X" só para prova com avaliação vinculada e conta fechada', () => {
    const s = ex()
    const prova = (id: string) => s.entregas.find((e) => e.id === id)!
    expect(precisaDe(s, prova('e3'))).toBe('precisa de 1,2') // MFO: (6 − 5,65) / 30%
    expect(precisaDe(s, prova('e5'))).toBe('precisa de 3,2')
    expect(precisaDe(s, prova('e4'))).toBe('') // trabalho
    expect(precisaDe(s, ent({ id: 'p', tipo: 'Prova', data: '2026-12-05' }))).toBe('') // sem avaliação
    s.notas = { ...s.notas, MFO: s.notas.MFO.map((a) => (a.id === 'mfo-p1' ? { ...a, peso: 40 } : a)) } // pesos ≠ 100%
    expect(precisaDe(s, prova('e3'))).toBe('')
    s.notas = { ...s.notas, MFO: [{ id: 'mfo-p2', nome: 'P', peso: 100, nota: null }] }
    expect(precisaDe(s, prova('e3'))).toBe('precisa de 6,0')
  })
})

describe('suas matérias', () => {
  it('mensagens na voz do aluno a partir de calc', () => {
    expect(mensagemNotas(calc([]))).toBe('nenhuma avaliação com peso ainda')
    expect(mensagemNotas(calc([{ id: 'a', nome: 'P', peso: 60, nota: null }]))).toBe('pesos somam 60%, sem conclusão')
    expect(mensagemNotas(calc([{ id: 'a', nome: 'P', peso: 100, nota: 7 }]))).toBe('média final 7,00')
    expect(mensagemNotas(calc([{ id: 'a', nome: 'P', peso: 100, nota: 5 }]))).toBe('média final 5,00, abaixo de 6,0')
    expect(mensagemNotas(calc([{ id: 'a', nome: 'P', peso: 70, nota: 10 }, { id: 'b', nome: 'Q', peso: 30, nota: null }]))).toBe('já garantiu a média')
    expect(mensagemNotas(calc([{ id: 'a', nome: 'P', peso: 70, nota: 1 }, { id: 'b', nome: 'Q', peso: 30, nota: null }])))
      .toBe('não alcança 6,0 só com o que falta')
  })
  it('ordem por risco: Atenção antes de Tranquilo; empate = quem precisa de mais nota', () => {
    const ms = suasMaterias(ex())
    expect(ms.map((m) => m.sigla)).toEqual(['COM', 'EDA II', 'MFO'])
    expect(ms[0]).toMatchObject({ mensagem: 'precisa de 6,4 no que falta (50%)', tom: 'warn', faltas: 'sem faltas' })
    expect(ms[2].garantido).toBeCloseTo(5.65)
  })
  it('faltas no limite sobem a matéria para o topo', () => {
    let s = { ...ex(), semestre: { ...ex().semestre, inicio: '2026-08-03', fim: '2026-12-12' } } // 19 semanas × 2 aulas = 38 ⇒ limite 9
    s = atualizarDisciplina('MFO', { faltas: 9 })(s)
    const ms = suasMaterias(s)
    expect(ms[0]).toMatchObject({ id: 'MFO', faltas: '9 de 9 faltas, no limite', tomFaltas: 'risco' })
    expect(ms[1].faltas).toBe('0 de 9 faltas')
  })
  it('texto de faltas em cada faixa', () => {
    const base = { ...ex(), semestre: { ...ex().semestre, inicio: '2026-08-03', fim: '2026-12-12' } }
    const t = (n: number) => textoFaltas(frequencia(atualizarDisciplina('EDA2', { faltas: n })(base), 'EDA2'))
    expect(t(3)).toBe('3 de 9 faltas')
    expect(t(7)).toBe('7 de 9 faltas, só pode mais 2')
    expect(t(10)).toBe('10 de 9 faltas, passou do limite')
    expect(textoFaltas(frequencia(atualizarDisciplina('EDA2', { faltas: 1 })(ex()), 'EDA2'))).toBe('1 falta') // sem período: sem limite
  })
  it('optativa com nome próprio aparece pelo nome', () => {
    const s = atualizarDisciplina('COM', { nome: 'Visão Computacional' })(ex())
    expect(suasMaterias(s)[0]).toMatchObject({ sigla: 'Visão Computacional', nome: 'Visão Computacional' })
  })
})

describe('ações', () => {
  it('concluir e desfazer devolvem a entrega exatamente como era', () => {
    const s = ex()
    const antes = s.entregas.find((e) => e.id === 'e1')!
    const feito = concluir('e1')(s)
    expect(feito.entregas.find((e) => e.id === 'e1')!.entregue).toBe(true)
    expect(restaurarEntrega(antes)(feito).entregas.find((e) => e.id === 'e1')).toEqual(antes)
  })
  it('lançar nota da prova grava na avaliação e marca feita; desfazer volta tudo', () => {
    const s = ex()
    const prova = s.entregas.find((e) => e.id === 'e3')!
    const depois = lancarNotaDaProva(prova, 7.5)(s)
    expect(depois.notas.MFO.find((a) => a.id === 'mfo-p2')!.nota).toBe(7.5)
    expect(depois.entregas.find((e) => e.id === 'e3')!.entregue).toBe(true)
    expect(aguardandoNotaHoje(depois, '2026-12-05')).toEqual([])
    const volta = desfazerNotaDaProva(prova)(depois)
    expect(volta.notas).toEqual(s.notas)
    expect(volta.entregas).toEqual(s.entregas)
  })
  it('prova sem avaliação: lançar aqui não altera nada', () => {
    const s = com(ex(), ent({ id: 'p', tipo: 'Prova', data: '2026-12-01' }))
    expect(lancarNotaDaProva(s.entregas.at(-1)!, 8)(s)).toBe(s)
  })
})
