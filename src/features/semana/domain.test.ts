import { criarEstadoExemplo } from '@/data/seed'
import type { AppState, Aula } from '@/domain/types'
import {
  agendaDoDia, aulasDoDia, dentroDoPeriodo, diasComEntregaPendente, diasDaSemana, estadoEntrega, faixaSemana,
  HORAS, horariosAgrupados, materiasDoSemestre, posicaoAgora, posicaoBloco, validarAula, validarSemestre,
} from './domain'

const AGORA = new Date(2026, 11, 2, 10, 6) // = wireframes
const s0 = () => criarEstadoExemplo()
const aula = (dia: Aula['dia'], inicio: string, fim: string, materiaId = 'MFO'): Aula =>
  ({ id: `${dia}${inicio}`, materiaId, dia, inicio, fim, sala: '', professor: '' })
const siglas = (s: AppState, data: string) => aulasDoDia(s, data).map((a) => a.materiaId)

describe('semana e grade', () => {
  it('semana Seg–Sáb de 30/11 a 05/12 e faixa', () => {
    expect(diasDaSemana('2026-11-30')).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'])
    expect(faixaSemana('2026-11-30')).toBe('30/11 – 05/12')
    expect(faixaSemana('2026-12-28')).toBe('28/12 – 02/01')
  })

  it('domingo entra na semana quando tem entrega nele (senão ela sumiria)', () => {
    const s = s0()
    expect(diasDaSemana('2026-11-30', s)).toHaveLength(6)
    s.entregas.push({ ...s.entregas[0], id: 'dom', data: '2026-12-06', hora: '23:59' })
    expect(diasDaSemana('2026-11-30', s).at(-1)).toBe('2026-12-06')
    s.status.EDA2 = 'done' // entrega escondida não abre o domingo
    expect(diasDaSemana('2026-11-30', s)).toHaveLength(6)
  })

  it('grade tem linhas 07:00…21:00', () => {
    expect(HORAS[0]).toBe('07:00')
    expect(HORAS.at(-1)).toBe('21:00')
    expect(HORAS).toHaveLength(15)
  })

  it('posição do bloco em minutos desde 07:00, recortada à janela', () => {
    expect(posicaoBloco('08:00', '10:00')).toEqual({ ini: 60, dur: 120 })
    expect(posicaoBloco('19:00', '21:00')).toEqual({ ini: 720, dur: 120 })
    expect(posicaoBloco('06:00', '08:30')).toEqual({ ini: 0, dur: 90 })
    expect(posicaoBloco('21:30', '23:00')).toEqual({ ini: 870, dur: 30 })
    expect(posicaoBloco('05:00', '06:30')).toBeNull()
    expect(posicaoBloco('22:00', '23:00')).toBeNull()
  })

  it('linha "agora" só dentro da janela 07:00–22:00', () => {
    expect(posicaoAgora(AGORA)).toBe(186)
    expect(posicaoAgora(new Date(2026, 11, 2, 6, 59))).toBeNull()
    expect(posicaoAgora(new Date(2026, 11, 2, 22, 1))).toBeNull()
  })
})

describe('aulas do dia', () => {
  it('seed: MFO seg/qua 8–10, COM ter/qui 13–15, EDA II qua/sex 19–21', () => {
    const s = s0()
    expect(siglas(s, '2026-11-30')).toEqual(['MFO'])
    expect(siglas(s, '2026-12-01')).toEqual(['COM'])
    expect(siglas(s, '2026-12-02')).toEqual(['MFO', 'EDA2'])
    expect(siglas(s, '2026-12-03')).toEqual(['COM'])
    expect(siglas(s, '2026-12-04')).toEqual(['EDA2'])
    expect(siglas(s, '2026-12-05')).toEqual([])
    expect(siglas(s, '2026-12-06')).toEqual([]) // domingo
  })

  it('ordena por início', () => {
    const s = { ...s0(), aulas: [aula(1, '14:00', '15:00'), aula(1, '07:30', '09:00')] }
    expect(aulasDoDia(s, '2026-11-30').map((a) => a.inicio)).toEqual(['07:30', '14:00'])
  })

  it('esconde aulas de matéria que deixou de ser "cursando"', () => {
    const s = s0()
    s.status.MFO = 'done'
    expect(siglas(s, '2026-12-02')).toEqual(['EDA2'])
  })

  it('respeita o período do semestre (inclusive nas bordas e com só um limite)', () => {
    expect(dentroDoPeriodo('2026-12-02', { id: 's', rotulo: '', inicio: '', fim: '' })).toBe(true)
    expect(dentroDoPeriodo('2026-12-02', { id: 's', rotulo: '', inicio: '2026-12-02', fim: '2026-12-02' })).toBe(true)
    expect(dentroDoPeriodo('2026-12-01', { id: 's', rotulo: '', inicio: '2026-12-02', fim: '' })).toBe(false)
    expect(dentroDoPeriodo('2026-12-03', { id: 's', rotulo: '', inicio: '', fim: '2026-12-02' })).toBe(false)
    const s = { ...s0(), semestre: { id: 's', rotulo: '2026/2', inicio: '2026-08-01', fim: '2026-12-01' } }
    expect(siglas(s, '2026-12-01')).toEqual(['COM'])
    expect(siglas(s, '2026-12-02')).toEqual([])
  })
})

describe('agenda do dia (hoje = Qua 02/12 10:06)', () => {
  const s = s0()
  const linha = (data: string) => agendaDoDia(s, data, AGORA).map((i) => [i.hora, i.tipo, i.titulo, i.aux])

  it('aula já encerrada hoje = "terminou"; a próxima mostra a sala (vazia no seed)', () => {
    expect(linha('2026-12-02')).toEqual([
      ['08:00–10:00', 'Aula', 'MFO · Métodos Formais', 'terminou'],
      ['19:00–21:00', 'Aula', 'EDA II · Estrutura de Dados II', ''],
    ])
  })

  it('aula de dia passado não vira "terminou"; entrega atrasada em alerta', () => {
    const itens = agendaDoDia(s, '2026-11-30', AGORA)
    expect(itens.map((i) => [i.hora, i.tipo, i.titulo, i.aux])).toEqual([
      ['08:00–10:00', 'Aula', 'MFO · Métodos Formais', ''],
      ['23:59', 'Lista', 'Lista 5 · EDA II', 'atrasada'],
    ])
    expect(itens[1].alerta).toBe(true)
  })

  it('"amanhã" e "vale 30%", ordenado por hora', () => {
    expect(linha('2026-12-03')).toEqual([
      ['13:00–15:00', 'Aula', 'COM · Compiladores', ''],
      ['23:59', 'Lista', 'Lista 6 · EDA II', 'amanhã'],
    ])
    expect(linha('2026-12-04')).toEqual([
      ['08:00', 'Prova', 'Prova 2 · MFO', 'vale 30%'],
      ['19:00–21:00', 'Aula', 'EDA II · Estrutura de Dados II', ''],
    ])
  })

  it('sala e professor, entrega de hoje, entregue e sem horário', () => {
    const t = {
      ...s0(),
      aulas: [{ ...aula(3, '19:00', '21:00', 'EDA2'), sala: 'F-205', professor: 'Ana' }],
      entregas: [
        { ...s.entregas[0], id: 'x', data: '2026-12-02', hora: '' },
        { ...s.entregas[0], id: 'y', data: '2026-12-02', hora: '09:00', entregue: true },
      ],
    }
    expect(agendaDoDia(t, '2026-12-02', AGORA).map((i) => [i.hora, i.aux])).toEqual([
      ['09:00', 'entregue'], ['19:00–21:00', 'F-205 · Ana'], ['sem horário', 'hoje'],
    ])
  })

  it('estado da entrega', () => {
    const e = s.entregas[0] // Lista 5, 30/11, pendente
    expect(estadoEntrega(e, '2026-12-02')).toBe('atrasada')
    expect(estadoEntrega(e, '2026-11-30')).toBe('pendente')
    expect(estadoEntrega({ ...e, entregue: true }, '2026-12-02')).toBe('entregue')
    expect(estadoEntrega({ ...e, tipo: 'Prova' }, '2026-12-02')).toBe('pendente') // prova passada aguarda nota, não "atrasa"
  })
})

describe('matérias do semestre', () => {
  it('seed: ordem da primeira aula e horários agrupados', () => {
    expect(materiasDoSemestre(s0())).toEqual([
      { id: 'MFO', sigla: 'MFO', nome: 'Métodos Formais', horarios: ['Seg e Qua · 08:00–10:00'] },
      { id: 'COM', sigla: 'COM', nome: 'Compiladores', horarios: ['Ter e Qui · 13:00–15:00'] },
      { id: 'EDA2', sigla: 'EDA II', nome: 'Estrutura de Dados II', horarios: ['Qua e Sex · 19:00–21:00'] },
    ])
  })

  it('3+ dias, horários diferentes e matéria sem aula no fim', () => {
    expect(horariosAgrupados([aula(5, '08:00', '10:00'), aula(1, '08:00', '10:00'), aula(3, '08:00', '10:00'), aula(2, '14:00', '16:00')]))
      .toEqual(['Seg, Qua e Sex · 08:00–10:00', 'Ter · 14:00–16:00'])
    expect(horariosAgrupados([])).toEqual([])
    const s = { ...s0(), aulas: s0().aulas.filter((a) => a.materiaId !== 'MFO') }
    expect(materiasDoSemestre(s).map((m) => [m.id, m.horarios])).toEqual([['COM', ['Ter e Qui · 13:00–15:00']], ['EDA2', ['Qua e Sex · 19:00–21:00']], ['MFO', []]])
  })
})

describe('mini calendário', () => {
  it('dez/2026: ponto exatamente em 3, 4, 7, 10 e 14 (pendentes do mês exibido)', () => {
    const dias = [...diasComEntregaPendente(s0(), 2026, 11)].map((d) => Number(d.slice(8))).sort((a, b) => a - b)
    expect(dias).toEqual([3, 4, 7, 10, 14])
  })

  it('nov/2026: 30/11 pendente marca; 27/11 entregue não', () => {
    expect([...diasComEntregaPendente(s0(), 2026, 10)]).toEqual(['2026-11-30'])
  })
})

describe('validação', () => {
  const ok = { materiaId: 'MFO', dia: '1', inicio: '08:00', fim: '10:00', sala: 'F-205', professor: '' }
  const cursando = ['MFO', 'COM', 'EDA2']

  it('aceita aula válida (professor opcional)', () => {
    expect(validarAula(ok, cursando)).toEqual({})
  })

  it('fim precisa ser depois do início', () => {
    expect(validarAula({ ...ok, fim: '08:00' }, cursando)).toEqual({ fim: 'O fim deve ser depois do início.' })
    expect(validarAula({ ...ok, fim: '07:59' }, cursando).fim).toBe('O fim deve ser depois do início.')
  })

  it('campos obrigatórios e matéria fora de "cursando"', () => {
    expect(validarAula({ materiaId: 'PFN', dia: '7', inicio: '', fim: '', sala: '  ', professor: '' }, cursando)).toEqual({
      materiaId: 'Escolha uma das matérias que você está cursando.',
      dia: 'Escolha o dia da semana.',
      inicio: 'Informe o horário de início.',
      fim: 'Informe o horário de fim.',
      sala: 'Informe a sala.',
    })
  })

  it('período do semestre', () => {
    expect(validarSemestre('', '')).toBeNull()
    expect(validarSemestre('2026-08-01', '')).toBeNull()
    expect(validarSemestre('2026-08-01', '2026-08-01')).toBeNull()
    expect(validarSemestre('2026-08-02', '2026-08-01')).toBe('O semestre deve terminar depois de começar.')
  })
})
