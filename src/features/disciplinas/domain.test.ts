import { criarEstadoExemplo } from '@/data/seed'
import { atualizarDisciplina, frequencia } from '@/domain/disciplinas'
import type { AppState } from '@/domain/types'
import {
  entregasPendentes, ERRO_EMAIL, ERRO_TOTAL, ERRO_URL, ERRO_URL_VAZIA, faltasCurto, horarios, hostDe, lerEmail, lerTotalAulas,
  nomesExibidos, normalizarUrl, origemPrevistas, rotuloSugerido, textoFrequencia,
} from './domain'

describe('links: só http(s), com normalização', () => {
  it('aceita http e https; sem esquema ganha https://', () => {
    expect(normalizarUrl('moodle.udesc.br/course/view.php?id=12')).toEqual({ ok: true, valor: 'https://moodle.udesc.br/course/view.php?id=12' })
    expect(normalizarUrl('  https://drive.google.com/drive/folders/x ')).toEqual({ ok: true, valor: 'https://drive.google.com/drive/folders/x' })
    expect(normalizarUrl('HTTP://Moodle.UDESC.br')).toEqual({ ok: true, valor: 'http://moodle.udesc.br/' })
    expect(normalizarUrl('//moodle.udesc.br/x')).toEqual({ ok: true, valor: 'https://moodle.udesc.br/x' })
    expect(normalizarUrl('moodle.udesc.br:8443/x')).toEqual({ ok: true, valor: 'https://moodle.udesc.br:8443/x' }) // ":porta" não é esquema
    expect(normalizarUrl('localhost:5173')).toEqual({ ok: true, valor: 'https://localhost:5173/' })
  })
  it('recusa vazio, espaços, outros esquemas e hosts sem ponto', () => {
    expect(normalizarUrl('   ')).toEqual({ ok: false, erro: ERRO_URL_VAZIA })
    for (const t of ['javascript:alert(1)', 'JavaScript:alert(1)', 'data:text/html,<b>x</b>', 'mailto:prof@udesc.br', 'ftp://arquivos.udesc.br',
      'file:///etc/passwd', 'https://', 'https://moodle', 'moodle udesc br', 'https://exa mple.com', 'vbscript:x'])
      expect(normalizarUrl(t), t).toEqual({ ok: false, erro: ERRO_URL })
  })
  it('rótulo sugerido pelo endereço e host exibido', () => {
    expect(rotuloSugerido('https://moodle.udesc.br/course/1')).toBe('Moodle')
    expect(rotuloSugerido('https://drive.google.com/drive/x')).toBe('Drive')
    expect(rotuloSugerido('https://docs.google.com/document/d/x')).toBe('Drive')
    expect(rotuloSugerido('https://chat.whatsapp.com/abc')).toBe('Grupo')
    expect(rotuloSugerido('https://t.me/turma')).toBe('Grupo')
    expect(rotuloSugerido('https://www.udesc.br/plano.pdf')).toBe('udesc.br')
    expect(hostDe('https://www.udesc.br/x')).toBe('udesc.br')
    expect(hostDe('lixo')).toBe('lixo')
  })
})

describe('e-mail e total de aulas', () => {
  it('e-mail vazio ou válido; senão erro', () => {
    expect(lerEmail('')).toEqual({ ok: true, valor: '' })
    expect(lerEmail(' prof@udesc.br ')).toEqual({ ok: true, valor: 'prof@udesc.br' })
    for (const t of ['prof', 'prof@udesc', '@udesc.br', 'a b@udesc.br']) expect(lerEmail(t), t).toEqual({ ok: false, erro: ERRO_EMAIL })
  })
  it('total de aulas: inteiro 1–999; vazio volta ao cálculo (null)', () => {
    expect(lerTotalAulas('36')).toEqual({ ok: true, valor: 36 })
    expect(lerTotalAulas(' ')).toEqual({ ok: true, valor: null })
    for (const t of ['0', '-3', '12,5', '1000', 'abc']) expect(lerTotalAulas(t), t).toEqual({ ok: false, erro: ERRO_TOTAL })
  })
})

describe('frequência em texto', () => {
  const comFaltas = (faltas: number, aulasPrevistas: number | null) =>
    frequencia(atualizarDisciplina('MFO', { faltas, aulasPrevistas })(criarEstadoExemplo()), 'MFO')
  it('"pode faltar mais N" / "no limite" / "passou do limite" / limite desconhecido', () => {
    expect(textoFrequencia(comFaltas(3, 36))).toBe('pode faltar mais 6') // limite 9
    expect(textoFrequencia(comFaltas(9, 36))).toBe('no limite')
    expect(textoFrequencia(comFaltas(11, 36))).toBe('passou do limite (2 a mais)')
    expect(textoFrequencia(comFaltas(2, null))).toBe('limite desconhecido') // exemplo não tem período
  })
  it('"3 de 9" ou só o número sem total', () => {
    expect(faltasCurto(comFaltas(3, 36))).toBe('3 de 9')
    expect(faltasCurto(comFaltas(3, null))).toBe('3')
  })
})

describe('aulas previstas: de onde vem o total', () => {
  const s = criarEstadoExemplo() // MFO: 2 aulas por semana; sem período
  const comPeriodo: AppState = { ...s, semestre: { ...s.semestre, inicio: '2026-08-03', fim: '2026-12-12' } }
  it('sem período: não calcula; com período: aulas por semana × semanas', () => {
    expect(origemPrevistas(s, 'MFO')).toEqual({ digitado: null, calculado: null, porSemana: 2, semanas: null, temPeriodo: false })
    expect(origemPrevistas(comPeriodo, 'MFO')).toEqual({ digitado: null, calculado: 38, porSemana: 2, semanas: 19, temPeriodo: true })
    expect(origemPrevistas(comPeriodo, 'TEG')).toMatchObject({ calculado: null, porSemana: 0 })
  })
  it('digitado vence, mas o cálculo continua disponível para comparar', () => {
    const s2 = atualizarDisciplina('MFO', { aulasPrevistas: 30 })(comPeriodo)
    expect(origemPrevistas(s2, 'MFO')).toMatchObject({ digitado: 30, calculado: 38 })
    expect(frequencia(s2, 'MFO').limite).toBe(7)
  })
})

describe('neste semestre e nomes', () => {
  const s = criarEstadoExemplo()
  it('horários na ordem da semana, com a sala da aula ou a padrão', () => {
    expect(horarios(s, 'MFO')).toEqual(['Seg 08:00–10:00', 'Qua 08:00–10:00'])
    const s2 = atualizarDisciplina('MFO', { sala: 'F-205' })({ ...s, aulas: s.aulas.map((a) => (a.id === 'a2' ? { ...a, sala: 'Lab 3' } : a)) })
    expect(horarios(s2, 'MFO')).toEqual(['Seg 08:00–10:00 · F-205', 'Qua 08:00–10:00 · Lab 3'])
  })
  it('entregas pendentes só da matéria e do semestre', () => {
    expect(entregasPendentes(s, 'EDA2')).toBe(3)
    expect(entregasPendentes(s, 'MFO')).toBe(1) // Lista 5 já entregue
  })
  it('optativa com nome próprio não repete o nome: "Computação Gráfica" + "Optativa I"', () => {
    expect(nomesExibidos(s, 'MFO')).toEqual({ sigla: 'MFO', nome: 'Métodos Formais' })
    expect(nomesExibidos(s, 'OP1')).toEqual({ sigla: 'OP I', nome: 'Optativa I' })
    expect(nomesExibidos(atualizarDisciplina('OP1', { nome: 'Computação Gráfica' })(s), 'OP1')).toEqual({ sigla: 'Computação Gráfica', nome: 'Optativa I' })
  })
})
