import { addDias, diaCurto, gradeDoMes, inicioSemana, relativo } from './datas'

describe('datas', () => {
  it('semana começa na segunda', () => {
    expect(inicioSemana('2026-12-02')).toBe('2026-11-30') // quarta -> seg
    expect(inicioSemana('2026-11-30')).toBe('2026-11-30')
    expect(inicioSemana('2026-12-06')).toBe('2026-11-30') // domingo -> seg anterior
  })
  it('formata e calcula relativo como nos wireframes', () => {
    expect(diaCurto('2026-11-30')).toBe('Seg 30/11')
    expect(relativo('2026-12-03', '2026-12-02')).toBe('amanhã')
    expect(relativo('2026-12-04', '2026-12-02')).toBe('em 2 dias')
    expect(relativo('2026-11-30', '2026-12-02')).toBe('atrasada há 2 dias')
    expect(addDias('2026-12-31', 1)).toBe('2027-01-01')
  })
  it('grade de dezembro/2026 = 5 semanas, de 29/11 a 02/01', () => {
    const g = gradeDoMes(2026, 11)
    expect(g).toHaveLength(35)
    expect(g[0]).toEqual({ data: '2026-11-29', doMes: false })
    expect(g[34]).toEqual({ data: '2027-01-02', doMes: false })
    expect(g.filter((c) => c.doMes)).toHaveLength(31)
  })
})
