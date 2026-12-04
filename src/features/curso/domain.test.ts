import { criarEstadoExemplo, criarEstadoVazio } from '@/data/seed'
import { infoVazia } from '@/domain/selectors'
import { encerrarSemestre, mediaPonderada } from '@/domain/semestres'
import type { AppState, Cursada } from '@/domain/types'
import { calcular } from '@/features/mapa/domain'
import {
  cursadasSemHistorico, fmtNota, fraseTentativa, linkSeguro, nomeDaCursada, nomeNoCurso, semestresDoHistorico, tentativas, textoResumo,
} from './domain'
import { estadoComHistorico } from './exemploHistorico'

const cursada = (resultado: Cursada['resultado'], notaFinal: number | null): Cursada =>
  ({ materiaId: 'LFA', resultado, notaFinal, avaliacoes: [], info: infoVazia() })

describe('resumo do curso (cabeçalho)', () => {
  it('créditos, cursadas e cursando; singular quando é uma', () => {
    expect(textoResumo(calcular(criarEstadoExemplo().status))).toBe('84 de 214 créditos · 21 cursadas · 3 cursando')
    expect(textoResumo(calcular({ PFN: 'done' }))).toBe('4 de 214 créditos · 1 cursada · 0 cursando')
    expect(textoResumo(calcular(criarEstadoVazio().status))).toBe('0 de 214 créditos · 0 cursadas · 0 cursando')
  })
})

describe('notas e tentativas', () => {
  it('nota final com uma casa quando basta', () => {
    expect(fmtNota(7.8)).toBe('7,8')
    expect(fmtNota(8)).toBe('8,0')
    expect(fmtNota(7.85)).toBe('7,85')
    expect(fmtNota(10)).toBe('10,0')
  })

  it('frase da tentativa por resultado', () => {
    expect(fraseTentativa('2026/2', cursada('aprovado', 7.8))).toBe('Cursei em 2026/2 · 7,8 · aprovado')
    expect(fraseTentativa('2026/1', cursada('reprovado', 4.2))).toBe('Cursei em 2026/1 · 4,2 · reprovado')
    expect(fraseTentativa('2026/1', cursada('aprovado', null))).toBe('Cursei em 2026/1 · aprovado')
    expect(fraseTentativa('2025/2', cursada('trancado', null))).toBe('Tranquei em 2025/2')
  })

  it('tentativas da matéria: mais recente primeiro (inclui semestre arquivado)', () => {
    const s = estadoComHistorico()
    expect(tentativas(s, 'LFA')).toEqual(['Cursei em 2026/1 · 7,8 · aprovado', 'Cursei em 2025/2 · 4,2 · reprovado'])
    expect(tentativas(s, 'TEG')).toEqual([])
  })
})

describe('nome exibido', () => {
  it('optativa: ficha atual, depois o nome guardado no histórico, depois o currículo', () => {
    const s = criarEstadoExemplo()
    expect(nomeNoCurso(s, 'OP1')).toBe('Optativa I')
    const comFicha: AppState = { ...s, status: { ...s.status, OP1: 'doing' }, disciplinas: { OP1: { ...infoVazia(), nome: 'Computação Quântica' } } }
    expect(nomeNoCurso(comFicha, 'OP1')).toBe('Computação Quântica')
    const decisoes = { MFO: { resultado: 'aprovado' as const, notaFinal: 8 }, COM: { resultado: 'aprovado' as const, notaFinal: 7 },
      EDA2: { resultado: 'aprovado' as const, notaFinal: 7 }, OP1: { resultado: 'aprovado' as const, notaFinal: 9 } }
    const depois = encerrarSemestre(decisoes, { rotulo: '2027/1', inicio: '', fim: '' }, '2026-12-20T00:00:00Z', 'sem-2027-1')(comFicha)
    expect(depois.disciplinas.OP1).toBeUndefined()
    expect(nomeNoCurso(depois, 'OP1')).toBe('Computação Quântica')
    expect(nomeDaCursada(depois.historico[0].cursadas.find((c) => c.materiaId === 'OP1')!)).toBe('Computação Quântica')
    expect(nomeDaCursada(cursada('aprovado', 7))).toBe('Linguagens Formais e Autômatos')
  })
})

describe('histórico por semestre', () => {
  it('mais recente primeiro, com créditos; arquivados à parte', () => {
    const { ativos, arquivados } = semestresDoHistorico(estadoComHistorico())
    expect(ativos.map((x) => [x.sem.rotulo, x.aprovados, x.cursados])).toEqual([['2026/1', 12, 12]])
    expect(arquivados.map((x) => [x.sem.rotulo, x.aprovados, x.cursados])).toEqual([['2025/2', 4, 8]])
    expect(semestresDoHistorico(criarEstadoExemplo())).toEqual({ ativos: [], arquivados: [] })
  })

  it('três semestres: ordem do mais recente', () => {
    const s = estadoComHistorico()
    const decisoes = { MFO: { resultado: 'aprovado' as const, notaFinal: 8 }, COM: { resultado: 'trancado' as const, notaFinal: null },
      EDA2: { resultado: 'reprovado' as const, notaFinal: 5 } }
    const t = encerrarSemestre(decisoes, { rotulo: '2027/1', inicio: '', fim: '' }, '2026-12-20T00:00:00Z', 'sem-2027-1')(s)
    expect(semestresDoHistorico(t).ativos.map((x) => [x.sem.rotulo, x.aprovados, x.cursados])).toEqual([['2026/2', 4, 8], ['2026/1', 12, 12]])
  })

  it('"Cursei" sem aprovação registrada entra na lista de antes do histórico; a soma fecha com o total', () => {
    const s = estadoComHistorico()
    const antes = cursadasSemHistorico(s)
    expect(antes.materias.map((m) => m.id)).not.toContain('LFA')
    expect(antes.materias).toHaveLength(17)
    expect(antes.creditos).toBe(68)
    const aprovadosNoHistorico = semestresDoHistorico(s).ativos.concat(semestresDoHistorico(s).arquivados).reduce((a, x) => a + x.aprovados, 0)
    expect(antes.creditos + aprovadosNoHistorico).toBe(calcular(s.status).creditos)
    // só reprovação registrada + marcada "Cursei" depois: conta como de antes
    const t: AppState = { ...s, status: { ...s.status, LFA: 'done' }, historico: s.historico.slice(0, 1) }
    expect(cursadasSemHistorico(t).materias.map((m) => m.id)).toContain('LFA')
    expect(cursadasSemHistorico(criarEstadoVazio())).toEqual({ materias: [], creditos: 0 })
  })

  it('média ponderada do exemplo, com e sem reprovações', () => {
    const s = estadoComHistorico()
    expect(mediaPonderada(s, { incluirReprovacoes: false })).toBeCloseTo(7.8)
    expect(mediaPonderada(s, { incluirReprovacoes: true })).toBeCloseTo(7.08)
  })
})

describe('links da ficha', () => {
  it('só http(s) vira link', () => {
    expect(linkSeguro('https://moodle.udesc.br')).toBe(true)
    expect(linkSeguro('  http://x.com')).toBe(true)
    expect(linkSeguro('javascript:alert(1)')).toBe(false)
    expect(linkSeguro('moodle.udesc.br')).toBe(false)
  })
})
