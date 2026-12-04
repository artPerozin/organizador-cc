import { criarEstadoExemplo } from '@/data/seed'
import type { AppState, Aula } from '@/domain/types'
import {
  agendaDoDia, aulasDoDia, conflitoAula, dentroDoPeriodo, diasDaSemana, emColunas, encerrada, faixaHoras, faixaSemana, gradeDoMesSeg,
  horariosAgrupados, horarioLivre, horasDaFaixa, indiceAgora, marcaDoDia, materiasDoSemestre, numeroSemana, posicaoAgora, posicaoBloco,
  professorDaAula, rascunhoNovaAula, salaDaAula, semanaForaDoPeriodo, semanaInicial, validarAula, validarSemestre,
} from './domain'

const AGORA = new Date(2026, 11, 2, 10, 6) // = wireframes (quarta)
const s0 = () => criarEstadoExemplo()
const aula = (dia: Aula['dia'], inicio: string, fim: string, materiaId = 'MFO', id = `${materiaId}${dia}${inicio}`): Aula =>
  ({ id, materiaId, dia, inicio, fim, sala: '', professor: '' })
const siglas = (s: AppState, data: string) => aulasDoDia(s, data).map((a) => a.materiaId)
const sem = (inicio: string, fim: string) => ({ id: 's', rotulo: '2026/2', inicio, fim })

describe('semana navegada', () => {
  it('abre na semana de hoje; no domingo, na que começa amanhã (S2)', () => {
    expect(semanaInicial('2026-12-02')).toBe('2026-11-30') // quarta
    expect(semanaInicial('2026-11-30')).toBe('2026-11-30') // segunda
    expect(semanaInicial('2026-12-05')).toBe('2026-11-30') // sábado
    expect(semanaInicial('2026-12-06')).toBe('2026-12-07') // domingo → próxima
    expect(semanaInicial('2026-12-27')).toBe('2026-12-28') // domingo na virada do ano
  })

  it('número da semana ISO (do ano da quinta-feira)', () => {
    expect(numeroSemana('2026-11-30')).toBe(49)
    expect(numeroSemana('2026-12-28')).toBe(53) // 2026 tem 53 semanas
    expect(numeroSemana('2027-01-04')).toBe(1)
    expect(numeroSemana('2025-12-29')).toBe(1) // segunda de dez/2025 já é a semana 1 de 2026
  })

  it('Seg–Sáb e faixa; domingo entra quando tem entrega nele', () => {
    expect(diasDaSemana('2026-11-30')).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'])
    expect(faixaSemana('2026-12-28')).toBe('28/12 – 02/01')
    const s = s0()
    expect(diasDaSemana('2026-11-30', s)).toHaveLength(6)
    s.entregas.push({ ...s.entregas[0], id: 'dom', data: '2026-12-06', hora: '23:59' })
    expect(diasDaSemana('2026-11-30', s).at(-1)).toBe('2026-12-06')
    s.status.EDA2 = 'done' // entrega escondida não abre o domingo
    expect(diasDaSemana('2026-11-30', s)).toHaveLength(6)
  })

  it('semana fora do período: só quando a semana inteira cai fora; sem período nunca', () => {
    expect(semanaForaDoPeriodo('2026-11-30', sem('', ''))).toBe(false)
    expect(semanaForaDoPeriodo('2026-11-30', sem('2026-08-03', '2026-12-05'))).toBe(false)
    expect(semanaForaDoPeriodo('2026-11-30', sem('2026-08-03', '2026-11-30'))).toBe(false) // encosta no fim
    expect(semanaForaDoPeriodo('2026-12-07', sem('2026-08-03', '2026-12-06'))).toBe(true)
    expect(semanaForaDoPeriodo('2026-07-27', sem('2026-08-03', ''))).toBe(true)
    expect(semanaForaDoPeriodo('2026-07-27', sem('2026-08-02', ''))).toBe(false) // domingo 02/08 dentro
  })
})

describe('aulas do dia', () => {
  it('seed: MFO seg/qua 8–10, COM ter/qui 13–15, EDA II qua/sex 19–21; ordem por início', () => {
    const s = s0()
    expect(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'].map((d) => siglas(s, d)))
      .toEqual([['MFO'], ['COM'], ['MFO', 'EDA2'], ['COM'], ['EDA2'], [], []])
    const t = { ...s, aulas: [aula(1, '14:00', '15:00'), aula(1, '07:30', '09:00')] }
    expect(aulasDoDia(t, '2026-11-30').map((a) => a.inicio)).toEqual(['07:30', '14:00'])
  })

  it('esconde matéria que deixou de ser "cursando" e respeita o período (bordas e um limite só)', () => {
    const s = s0()
    s.status.MFO = 'done'
    expect(siglas(s, '2026-12-02')).toEqual(['EDA2'])
    expect(dentroDoPeriodo('2026-12-02', sem('2026-12-02', '2026-12-02'))).toBe(true)
    expect(dentroDoPeriodo('2026-12-01', sem('2026-12-02', ''))).toBe(false)
    expect(dentroDoPeriodo('2026-12-03', sem('', '2026-12-02'))).toBe(false)
    const t = { ...s0(), semestre: sem('2026-08-01', '2026-12-01') }
    expect(siglas(t, '2026-12-01')).toEqual(['COM'])
    expect(siglas(t, '2026-12-02')).toEqual([])
  })

  it('sala e professor vazios herdam da ficha da disciplina', () => {
    const s = s0()
    s.disciplinas.MFO = { ...{ nome: '', email: '', links: [], anotacoes: '', faltas: 0, aulasPrevistas: null }, sala: 'F-205', professor: 'Ana' }
    const a = s.aulas[0]
    expect([salaDaAula(s, a), professorDaAula(s, a)]).toEqual(['F-205', 'Ana'])
    expect(salaDaAula(s, { ...a, sala: 'Lab 3' })).toBe('Lab 3')
    expect(salaDaAula(s, s.aulas[2])).toBe('') // COM sem ficha
  })

  it('encerrada: dia passado, ou hoje depois do fim', () => {
    const a = aula(3, '08:00', '10:00')
    expect(encerrada(a, '2026-12-01', AGORA)).toBe(true)
    expect(encerrada(a, '2026-12-02', AGORA)).toBe(true)
    expect(encerrada(aula(3, '09:00', '10:07'), '2026-12-02', AGORA)).toBe(false)
    expect(encerrada(a, '2026-12-03', AGORA)).toBe(false)
  })
})

describe('grade', () => {
  it('faixa recortada às aulas (±1 h, horas cheias); vazia = 08–18; limites 0–24', () => {
    expect(faixaHoras(s0().aulas)).toEqual({ ini: 7, fim: 22 })
    expect(faixaHoras([aula(1, '13:00', '15:00')])).toEqual({ ini: 12, fim: 16 })
    expect(faixaHoras([aula(1, '13:30', '14:10')])).toEqual({ ini: 12, fim: 16 })
    expect(faixaHoras([])).toEqual({ ini: 8, fim: 18 })
    expect(faixaHoras([aula(1, '00:30', '23:30')])).toEqual({ ini: 0, fim: 24 })
    expect(horasDaFaixa({ ini: 7, fim: 10 })).toEqual(['07:00', '08:00', '09:00'])
  })

  it('posição do bloco e da linha "agora" relativas à faixa', () => {
    const f = { ini: 7, fim: 22 }
    expect(posicaoBloco('08:00', '10:00', f)).toEqual({ ini: 60, dur: 120 })
    expect(posicaoBloco('06:00', '08:30', f)).toEqual({ ini: 0, dur: 90 })
    expect(posicaoBloco('22:00', '23:00', f)).toBeNull()
    expect(posicaoAgora(AGORA, f)).toBe(186)
    expect(posicaoAgora(AGORA, { ini: 12, fim: 16 })).toBeNull()
    expect(posicaoAgora(new Date(2026, 11, 2, 22, 0), f)).toBe(900)
  })

  it('aulas sobrepostas lado a lado; encostadas não dividem; grupos independentes', () => {
    const col = (as: Aula[]) => emColunas(as).map((p) => `${p.aula.inicio}:${p.col}/${p.cols}`)
    expect(col([aula(1, '08:00', '10:00'), aula(1, '10:00', '12:00')])).toEqual(['08:00:0/1', '10:00:0/1'])
    expect(col([aula(1, '09:00', '11:00', 'COM'), aula(1, '08:00', '10:00')])).toEqual(['08:00:0/2', '09:00:1/2'])
    // A 08–12 cobre B 08–09 e C 10–11: no empate vai antes a mais curta (B); C reaproveita a coluna de B
    expect(emColunas([aula(1, '08:00', '12:00', 'A'), aula(1, '08:00', '09:00', 'B'), aula(1, '10:00', '11:00', 'C')])
      .map((p) => `${p.aula.materiaId}:${p.col}/${p.cols}`)).toEqual(['B:0/2', 'A:1/2', 'C:0/2'])
    expect(col([aula(1, '08:00', '10:00'), aula(1, '09:00', '10:00', 'B'), aula(1, '13:00', '15:00', 'C')]))
      .toEqual(['08:00:0/2', '09:00:1/2', '13:00:0/1'])
    expect(col([aula(1, '08:00', '10:00'), aula(1, '08:30', '10:00', 'B'), aula(1, '09:00', '10:00', 'C')]).map((x) => x.slice(-3)))
      .toEqual(['0/3', '1/3', '2/3'])
    expect(emColunas([])).toEqual([])
  })
})

describe('agenda do dia (hoje = Qua 02/12 10:06)', () => {
  const s = s0()
  const linha = (data: string, t = s) => agendaDoDia(t, data, AGORA).map((i) => [i.hora, i.titulo, i.aux, i.estado])

  it('aula encerrada hoje é marcada; a próxima segue normal', () => {
    expect(linha('2026-12-02')).toEqual([
      ['08:00–10:00', 'MFO · Métodos Formais', 'encerrada', 'encerrada'],
      ['19:00–21:00', 'EDA II · Estrutura de Dados II', '', ''],
    ])
  })

  it('dia passado: aula encerrada (sem texto) e entrega atrasada com o relativo', () => {
    expect(linha('2026-11-30')).toEqual([
      ['08:00–10:00', 'MFO · Métodos Formais', '', 'encerrada'],
      ['23:59', 'Lista 5 · EDA II', 'atrasada há 2 dias · parte de Listas (20%)', 'atrasada'],
    ])
  })

  it('"amanhã", peso e ordem por hora; prova passada aguarda nota', () => {
    expect(linha('2026-12-03')).toEqual([
      ['13:00–15:00', 'COM · Compiladores', '', ''],
      ['23:59', 'Lista 6 · EDA II', 'amanhã · parte de Listas (20%)', 'pendente'],
    ])
    expect(linha('2026-12-04')[0]).toEqual(['08:00', 'Prova 2 · MFO', 'vale 30%', 'pendente'])
    const t = { ...s0(), entregas: [{ ...s.entregas[2], data: '2026-12-01' }] }
    expect(linha('2026-12-01', t)[0]).toEqual(['08:00', 'Prova 2 · MFO', 'aguardando nota · vale 30%', 'aguardando'])
  })

  it('sala/professor, entrega de hoje, entregue e sem horário (fim do dia, por último)', () => {
    const t = {
      ...s0(),
      aulas: [{ ...aula(3, '19:00', '21:00', 'EDA2'), sala: 'F-205', professor: 'Ana' }],
      entregas: [
        { ...s.entregas[0], id: 'x', data: '2026-12-02', hora: '' },
        { ...s.entregas[0], id: 'y', data: '2026-12-02', hora: '09:00', entregue: true },
      ],
    }
    expect(agendaDoDia(t, '2026-12-02', AGORA).map((i) => [i.hora, i.aux])).toEqual([
      ['09:00', 'entregue · parte de Listas (20%)'], ['19:00–21:00', 'F-205 · Ana'], ['fim do dia', 'hoje · parte de Listas (20%)'],
    ])
  })

  it('linha "agora" entra antes do primeiro item que ainda não começou', () => {
    const itens = agendaDoDia(s, '2026-12-02', AGORA)
    expect(indiceAgora(itens, AGORA)).toBe(1)
    expect(indiceAgora(itens, new Date(2026, 11, 2, 7, 0))).toBe(0)
    expect(indiceAgora(itens, new Date(2026, 11, 2, 22, 0))).toBe(2)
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

  it('3+ dias, horários diferentes, matéria sem aula no fim e nome da optativa', () => {
    expect(horariosAgrupados([aula(5, '08:00', '10:00'), aula(1, '08:00', '10:00'), aula(3, '08:00', '10:00'), aula(2, '14:00', '16:00')]))
      .toEqual(['Seg, Qua e Sex · 08:00–10:00', 'Ter · 14:00–16:00'])
    const s = { ...s0(), aulas: s0().aulas.filter((a) => a.materiaId !== 'MFO') }
    expect(materiasDoSemestre(s).map((m) => [m.id, m.horarios])).toEqual([['COM', ['Ter e Qui · 13:00–15:00']], ['EDA2', ['Qua e Sex · 19:00–21:00']], ['MFO', []]])
    const t = s0()
    t.status.OP1 = 'doing'
    t.disciplinas.OP1 = { nome: 'Visão Computacional', professor: '', email: '', sala: '', links: [], anotacoes: '', faltas: 0, aulasPrevistas: null }
    expect(materiasDoSemestre(t).find((m) => m.id === 'OP1')).toMatchObject({ sigla: 'Visão Computacional', nome: 'Visão Computacional' })
  })
})

describe('mini calendário', () => {
  it('mês em semanas Seg–Dom com os vizinhos', () => {
    const dez = gradeDoMesSeg(2026, 11)
    expect([dez.length, dez[0].data, dez.at(-1)!.data]).toEqual([35, '2026-11-30', '2027-01-03'])
    expect(dez.filter((c) => c.doMes)).toHaveLength(31)
    const fev = gradeDoMesSeg(2027, 1) // 01/02/2027 é segunda; 28/02 é domingo
    expect([fev.length, fev[0].data, fev.at(-1)!.data]).toEqual([28, '2027-02-01', '2027-02-28'])
  })

  it('marca: atrasada (vermelho) > pendente (neutro); entregue e dia vazio não marcam', () => {
    const s = s0()
    expect(['2026-11-30', '2026-12-03', '2026-12-04', '2026-11-27', '2026-12-01'].map((d) => marcaDoDia(s, d, '2026-12-02')))
      .toEqual(['atrasada', 'pendente', 'pendente', null, null])
  })
})

describe('diálogo da aula', () => {
  const ok = { materiaId: 'MFO', dia: '1', inicio: '08:00', fim: '10:00', sala: '', professor: '' }
  const cursando = ['MFO', 'COM', 'EDA2']

  it('sala e professor opcionais; fim depois do início; obrigatórios', () => {
    expect(validarAula(ok, cursando)).toEqual({})
    expect(validarAula({ ...ok, fim: '08:00' }, cursando)).toEqual({ fim: 'O fim deve ser depois do início.' })
    expect(validarAula({ materiaId: 'PFN', dia: '7', inicio: '', fim: '', sala: '', professor: '' }, cursando)).toEqual({
      materiaId: 'Escolha uma das matérias que você está cursando.', dia: 'Escolha o dia da semana.',
      inicio: 'Informe o horário de início.', fim: 'Informe o horário de fim.',
    })
  })

  it('conflito: mesmo dia e sobreposição real; encostar não conta; ignora a própria aula', () => {
    const aulas = s0().aulas
    expect(conflitoAula({ ...ok, inicio: '09:00', fim: '11:00' }, aulas)?.id).toBe('a1')
    expect(conflitoAula({ ...ok, inicio: '10:00', fim: '12:00' }, aulas)).toBeUndefined()
    expect(conflitoAula(ok, aulas, 'a1')).toBeUndefined()
    expect(conflitoAula({ ...ok, dia: '2' }, aulas)).toBeUndefined()
  })

  it('horário livre: duração e horário da matéria, sem colidir; sem vaga = 08–10', () => {
    const aulas = s0().aulas
    expect(horarioLivre(aulas, 'MFO', '2')).toEqual({ inicio: '08:00', fim: '10:00' }) // terça livre no horário de sempre
    expect(horarioLivre(aulas, 'MFO', '1')).toEqual({ inicio: '10:00', fim: '12:00' }) // segunda 08–10 já é dela
    expect(horarioLivre(aulas, 'COM', '3')).toEqual({ inicio: '13:00', fim: '15:00' })
    expect(horarioLivre(aulas, 'MFO', '1', 'a1')).toEqual({ inicio: '08:00', fim: '10:00' }) // editando a própria
    expect(horarioLivre([], 'TEG', '1')).toEqual({ inicio: '07:00', fim: '09:00' }) // sem aulas: 2 h a partir das 07:00
    const cheio = Array.from({ length: 16 }, (_, i) => aula(1, `${String(7 + i).padStart(2, '0')}:00`, `${String(8 + i).padStart(2, '0')}:00`, 'X'))
    expect(horarioLivre(cheio, 'TEG', '1')).toEqual({ inicio: '08:00', fim: '10:00' })
  })

  it('padrões de "+ Aula": matéria com menos aulas, segunda, primeiro horário livre', () => {
    expect(rascunhoNovaAula(s0())).toEqual({ materiaId: 'MFO', dia: '1', inicio: '10:00', fim: '12:00', sala: '', professor: '' })
    const s = s0()
    s.status.TEG = 'doing'
    // TEG sem aulas: 2 h; 07–09 e seguintes colidem com MFO 08–10 na segunda → 10–12
    expect(rascunhoNovaAula(s)).toMatchObject({ materiaId: 'TEG', inicio: '10:00', fim: '12:00' })
  })

  it('período do semestre (Ajustes reusa)', () => {
    expect(validarSemestre('', '')).toBeNull()
    expect(validarSemestre('2026-08-01', '2026-08-01')).toBeNull()
    expect(validarSemestre('2026-08-02', '2026-08-01')).toBe('O semestre deve terminar depois de começar.')
  })
})
