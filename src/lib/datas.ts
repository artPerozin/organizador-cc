// Datas como string 'YYYY-MM-DD' (sem fuso). Semana começa na segunda (grade Seg–Sáb).
export const hoje = (): string => toISO(new Date())

export const toISO = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const parseISO = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const addDias = (s: string, n: number): string => {
  const d = parseISO(s)
  d.setDate(d.getDate() + n)
  return toISO(d)
}

export const diffDias = (a: string, b: string): number =>
  Math.round((parseISO(a).getTime() - parseISO(b).getTime()) / 86400000)

/** Segunda-feira da semana de `s`. */
export const inicioSemana = (s: string): string => addDias(s, -((parseISO(s).getDay() + 6) % 7))

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const DIAS_LONGOS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']
const dm = (s: string) => s.slice(8, 10) + '/' + s.slice(5, 7)

export const diaSemanaCurto = (s: string) => DIAS[parseISO(s).getDay()]
export const diaSemanaLongo = (s: string) => DIAS_LONGOS[parseISO(s).getDay()]
export const nomeMes = (ano: number, mes0: number) => `${MESES[mes0]} ${ano}`
/** "Seg 30/11" */
export const diaCurto = (s: string) => `${diaSemanaCurto(s)} ${dm(s)}`
/** "30/11" */
export const diaMes = dm

/** "amanhã", "em 2 dias", "hoje", "atrasada há 2 dias" (para itens pendentes). */
export function relativo(data: string, ref: string = hoje()): string {
  const n = diffDias(data, ref)
  if (n === 0) return 'hoje'
  if (n === 1) return 'amanhã'
  if (n > 1) return `em ${n} dias`
  return `atrasada há ${-n} ${n === -1 ? 'dia' : 'dias'}`
}

export interface CelulaMes { data: string; doMes: boolean }
/** Grade do mês (semanas começando no domingo, como nos wireframes), com dias vizinhos. mes0: 0–11. */
export function gradeDoMes(ano: number, mes0: number): CelulaMes[] {
  const primeiro = toISO(new Date(ano, mes0, 1))
  const ini = addDias(primeiro, -parseISO(primeiro).getDay())
  const dias = new Date(ano, mes0 + 1, 0).getDate()
  const total = Math.ceil((parseISO(primeiro).getDay() + dias) / 7) * 7
  return Array.from({ length: total }, (_, i) => {
    const data = addDias(ini, i)
    return { data, doMes: parseISO(data).getMonth() === mes0 }
  })
}
