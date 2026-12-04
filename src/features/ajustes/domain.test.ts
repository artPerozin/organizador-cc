import { criarEstadoExemplo, criarEstadoVazio } from '@/data/seed'
import { propostaDeEncerramento, encerrarSemestre } from '@/domain/semestres'
import { atualizarDisciplina } from '@/domain/disciplinas'
import {
  estaVazio, juntar, linhasIniciais, nomeDaQuarentena, nomeDoBackup, paraDecisoes, proximoRotulo, resumoDados, resumoDecisoes, textoMedia,
  textoPeriodo, validarDecisoes, validarFormSemestre, type LinhaEncerramento,
} from './domain'
import { carregarExemplo, definirTema, reabrir, substituirDados } from './actions'

describe('semestre', () => {
  it('juntar nomes em pt-BR', () => {
    expect(juntar([])).toBe('')
    expect(juntar(['MFO'])).toBe('MFO')
    expect(juntar(['MFO', 'COM', 'EDA II'])).toBe('MFO, COM e EDA II')
  })
  it('próximo rótulo: /1 → /2 do mesmo ano; /2 → /1 do ano seguinte; formato livre → vazio', () => {
    expect(proximoRotulo('2026/2')).toBe('2027/1')
    expect(proximoRotulo('2026/1')).toBe('2026/2')
    expect(proximoRotulo(' 2029/2 ')).toBe('2030/1')
    expect(proximoRotulo('Verão 2027')).toBe('')
    expect(proximoRotulo('2026/3')).toBe('')
  })
  it('texto do período em cada combinação', () => {
    expect(textoPeriodo({ inicio: '2026-08-03', fim: '2026-12-12' })).toBe('de 03/08/2026 a 12/12/2026')
    expect(textoPeriodo({ inicio: '2026-08-03', fim: '' })).toBe('a partir de 03/08/2026')
    expect(textoPeriodo({ inicio: '', fim: '2026-12-12' })).toBe('até 12/12/2026')
    expect(textoPeriodo({ inicio: '', fim: '' })).toBe('sem período definido')
  })
  it('validação: rótulo obrigatório e inédito; fim ≥ início; datas opcionais', () => {
    expect(validarFormSemestre({ rotulo: '2027/1', inicio: '', fim: '' }, ['2026/2'])).toEqual({})
    expect(validarFormSemestre({ rotulo: '  ', inicio: '', fim: '' }, [])).toEqual({ rotulo: 'Dê um nome ao semestre (ex.: 2027/1).' })
    expect(validarFormSemestre({ rotulo: '2026/2', inicio: '', fim: '' }, ['2026/2']).rotulo).toBe('Já existe um semestre 2026/2. Use outro nome.')
    expect(validarFormSemestre({ rotulo: '2027/1', inicio: '2027-03-01', fim: '2027-02-01' }, []))
      .toEqual({ fim: 'O semestre deve terminar depois de começar.' })
    expect(validarFormSemestre({ rotulo: '2027/1', inicio: '2027-03-01', fim: '2027-03-01' }, [])).toEqual({}) // mesmo dia vale
  })
})

describe('encerrar semestre', () => {
  const ex = () => criarEstadoExemplo()
  it('linhas começam pela sugestão e pela média (MFO e EDA II parciais, COM abaixo de 6)', () => {
    const ls = linhasIniciais(propostaDeEncerramento(ex()))
    expect(ls).toEqual([
      { materiaId: 'MFO', resultado: 'aprovado', nota: '8,07' },
      { materiaId: 'COM', resultado: 'reprovado', nota: '5,6' },
      { materiaId: 'EDA2', resultado: 'aprovado', nota: '7,21' },
    ])
  })
  it('sem nota lançada: sem sugestão, nota vazia; a escolha é obrigatória', () => {
    const s = ex()
    s.notas = { ...s.notas, COM: [] }
    const ls = linhasIniciais(propostaDeEncerramento(s))
    expect(ls[1]).toEqual({ materiaId: 'COM', resultado: '', nota: '' })
    expect(validarDecisoes(ls)).toEqual({ COM: { resultado: 'Escolha a situação final.', nota: undefined } })
  })
  it('texto da média: final, parcial (com o peso lançado) ou nenhuma', () => {
    const [mfo] = propostaDeEncerramento(ex())
    expect(textoMedia(mfo, 70)).toBe('Média parcial 8,07 (70% do peso)')
    expect(textoMedia({ ...mfo, completa: true }, 100)).toBe('Média 8,07')
    expect(textoMedia({ ...mfo, media: null }, 0)).toBe('Nenhuma nota lançada')
  })
  it('nota final: vazia vale (fica sem nota), fora de 0–10 não', () => {
    const ls: LinhaEncerramento[] = [
      { materiaId: 'A', resultado: 'trancado', nota: '' },
      { materiaId: 'B', resultado: 'aprovado', nota: '11' },
      { materiaId: 'C', resultado: 'aprovado', nota: '9,5' },
    ]
    expect(validarDecisoes(ls)).toEqual({ B: { resultado: undefined, nota: 'Digite uma nota de 0 a 10 (ex.: 7,5).' } })
    expect(paraDecisoes(ls)).toEqual({ A: { resultado: 'trancado', notaFinal: null }, C: { resultado: 'aprovado', notaFinal: 9.5 } })
  })
  it('resumo: aprovadas e reprovadas sempre; trancadas só se houver', () => {
    const l = (resultado: LinhaEncerramento['resultado']): LinhaEncerramento => ({ materiaId: 'x', resultado, nota: '' })
    expect(resumoDecisoes([l('aprovado'), l('aprovado'), l('reprovado')])).toBe('2 aprovadas, 1 reprovada')
    expect(resumoDecisoes([l('aprovado'), l('trancado')])).toBe('1 aprovada, 0 reprovadas, 1 trancada')
  })
  it('decisões das linhas iniciais encerram o exemplo (aprovadas viram "done", COM volta a "none")', () => {
    const s = ex()
    const fim = encerrarSemestre(paraDecisoes(linhasIniciais(propostaDeEncerramento(s))), { rotulo: '2027/1', inicio: '', fim: '' }, 'x', 'sem-x')(s)
    expect(fim.historico.at(-1)!.cursadas.map((c) => [c.materiaId, c.resultado, c.notaFinal])).toEqual([
      ['MFO', 'aprovado', 8.07], ['COM', 'reprovado', 5.6], ['EDA2', 'aprovado', 7.21],
    ])
    expect([fim.status.MFO, fim.status.COM, fim.status.EDA2]).toEqual(['done', 'none', 'done'])
    expect(fim.semestre).toEqual({ id: 'sem-x', rotulo: '2027/1', inicio: '', fim: '' })
  })
})

describe('dados', () => {
  it('nomes de arquivo com a data', () => {
    expect(nomeDoBackup('2026-12-04')).toBe('organizador-cc-2026-12-04.json')
    expect(nomeDaQuarentena('2026-12-04')).toBe('organizador-cc-nao-lidos-2026-12-04.json')
  })
  it('resumo do que um conjunto de dados tem (singular e plural)', () => {
    expect(resumoDados(criarEstadoExemplo())).toBe('3 matérias cursando, 7 entregas, 0 semestres no histórico')
    const s = criarEstadoExemplo()
    s.status = { ...s.status, COM: 'none', EDA2: 'none' }
    s.historico = [{ ...s.semestre, encerradoEm: 'x', arquivado: false, cursadas: [], aulas: [], entregas: [] }]
    expect(resumoDados(s)).toBe('1 matéria cursando, 2 entregas, 1 semestre no histórico') // entregas de quem não está cursando não contam
  })
  it('vazio = nada cursado, nenhuma aula, entrega, nota, ficha ou histórico', () => {
    expect(estaVazio(criarEstadoVazio())).toBe(true)
    expect(estaVazio(criarEstadoExemplo())).toBe(false)
    expect(estaVazio(atualizarDisciplina('MFO', { anotacoes: 'x' })(criarEstadoVazio()))).toBe(false)
    expect(estaVazio({ ...criarEstadoVazio(), status: { ...criarEstadoVazio().status, MFO: 'done' } })).toBe(false)
  })
})

describe('ações', () => {
  it('substituir dados preserva as preferências deste aparelho', () => {
    const atual = { ...criarEstadoVazio(), prefs: { ...criarEstadoVazio().prefs, tema: 'escuro' as const } }
    const backup = { ...criarEstadoExemplo(), prefs: { ...criarEstadoExemplo().prefs, tema: 'claro' as const } }
    const r = substituirDados(backup)(atual)
    expect(r.prefs.tema).toBe('escuro')
    expect(r.entregas).toEqual(backup.entregas)
    expect(carregarExemplo(atual).prefs.tema).toBe('escuro')
    expect(definirTema('claro')(atual).prefs.tema).toBe('claro')
  })
  it('reabrir: desfaz o encerramento; com o semestre novo em uso, nada muda', () => {
    const s = criarEstadoExemplo()
    const fim = encerrarSemestre(paraDecisoes(linhasIniciais(propostaDeEncerramento(s))), { rotulo: '2027/1', inicio: '', fim: '' })(s)
    const volta = reabrir(fim)
    expect(volta.semestre.rotulo).toBe('2026/2')
    expect(volta.historico).toEqual([])
    const emUso = atualizarDisciplina('TEG', { anotacoes: 'já comecei' })({ ...fim, status: { ...fim.status, TEG: 'doing' } })
    expect(reabrir(emUso)).toBe(emUso)
  })
})
