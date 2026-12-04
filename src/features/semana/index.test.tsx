import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CHAVE_PREFS, STORAGE_KEY, StoreProvider } from '@/store/store'
import { criarEstadoExemplo } from '@/data/seed'
import type { AppState } from '@/domain/types'
import Page from '.'

const montar = (s?: AppState) => {
  const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) })
  const r = render(<StoreProvider initial={s ?? criarEstadoExemplo()}><Page /></StoreProvider>)
  return { user, ...r }
}
const salvo = (): AppState => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
const prefs = () => JSON.parse(localStorage.getItem(CHAVE_PREFS)!)
const blocos = (dia: string) =>
  within(screen.getByRole('list', { name: `Aulas de ${dia}` })).queryAllByRole('listitem')
    .map((li) => `${li.querySelector('.sem-bloco-sigla')?.textContent} ${li.querySelector('.sem-bloco-info')?.textContent}`)
const cabecalho = (texto: string) => screen.getByText(texto).parentElement as HTMLElement

vi.mock('@/ui/feedback', () => ({ confirmarExclusao: vi.fn(), confirmar: vi.fn(async () => true), sucesso: vi.fn(), aviso: vi.fn(), erro: vi.fn() }))
import { confirmar, confirmarExclusao } from '@/ui/feedback'

beforeEach(() => {
  // shouldAdvanceTime: o asyncWrapper do Testing Library espera um setTimeout(0) real entre eventos.
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.setSystemTime(new Date(2026, 11, 2, 10, 6))
})
afterEach(() => vi.useRealTimers())

describe('Semana · grade', () => {
  it('semana 30/11–05/12 com blocos do seed, chips no topo do dia, hoje e linha "agora"; navega e volta com Hoje', async () => {
    const { user } = montar()
    expect(screen.getByRole('heading', { level: 1, name: 'Grade da semana' })).toBeInTheDocument()
    expect(screen.getByText('30/11 – 05/12')).toBeInTheDocument()
    const grade = screen.getByRole('region', { name: 'Grade semanal' })
    for (const h of ['07:00', '21:00']) expect(within(grade).getByText(h)).toBeInTheDocument()
    expect(within(grade).getByText('Qua 02/12 · hoje').parentElement).toHaveClass('sem-dia--hoje')

    expect(blocos('Segunda, 30/11')).toEqual(['MFO 08:00–10:00'])
    expect(blocos('Terça, 01/12')).toEqual(['COM 13:00–15:00'])
    expect(blocos('Quarta, 02/12')).toEqual(['MFO 08:00–10:00', 'EDA II 19:00–21:00'])
    expect(blocos('Quinta, 03/12')).toEqual(['COM 13:00–15:00'])
    expect(blocos('Sexta, 04/12')).toEqual(['EDA II 19:00–21:00'])
    expect(blocos('Sábado, 05/12')).toEqual([])
    const mfo = within(screen.getByRole('list', { name: 'Aulas de Segunda, 30/11' })).getByRole('listitem')
    expect([mfo.style.getPropertyValue('--ini'), mfo.style.getPropertyValue('--dur')]).toEqual(['60', '120'])

    expect(within(cabecalho('Qui 03/12')).getByText('Lista 6 · EDA II')).toBeInTheDocument()
    expect(within(cabecalho('Sex 04/12')).getByText('Prova 2 · MFO')).toHaveClass('pill--prova')
    expect(cabecalho('Seg 30/11')).toHaveTextContent('Lista 5 · EDA II (atrasada)')
    expect(cabecalho('Seg 30/11').querySelector('.sem-chip')).toHaveClass('sem-chip--atrasada')

    const agora = screen.getByRole('img', { name: 'Agora, 10:06' })
    expect(agora.parentElement).toContainElement(screen.getByRole('list', { name: 'Aulas de Quarta, 02/12' }))
    act(() => { vi.advanceTimersByTime(60_000) })
    expect(screen.getByRole('img', { name: 'Agora, 10:07' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Próxima semana' }))
    expect(screen.getByText('07/12 – 12/12')).toBeInTheDocument()
    expect(within(cabecalho('Seg 07/12')).getByText('Trabalho 2 · COM')).toBeInTheDocument()
    expect(screen.queryByText(/· hoje/)).toBeNull()
    expect(screen.queryByRole('img', { name: /Agora/ })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Semana anterior' }))
    await user.click(screen.getByRole('button', { name: 'Semana anterior' }))
    expect(screen.getByText('23/11 – 28/11')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Hoje' }))
    expect(screen.getByText('30/11 – 05/12')).toBeInTheDocument()
  })

  it('remove aula só depois de confirmar', async () => {
    const { user } = montar()
    vi.mocked(confirmarExclusao).mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    const botao = () => screen.getByRole('button', { name: 'Remover aula de MFO, Segunda 08:00–10:00' })
    await user.click(botao())
    expect(blocos('Segunda, 30/11')).toEqual(['MFO 08:00–10:00'])
    await user.click(botao())
    await waitFor(() => expect(blocos('Segunda, 30/11')).toEqual([]))
    expect(salvo().aulas.map((a) => a.id)).not.toContain('a1')
  })

  it('só mostra matérias "cursando" (grade, formulário e lista acompanham o Mapa)', () => {
    const s = criarEstadoExemplo()
    s.status.MFO = 'done'
    montar(s)
    expect(blocos('Quarta, 02/12')).toEqual(['EDA II 19:00–21:00'])
    expect(within(screen.getByLabelText('Matéria')).getAllByRole('option').map((o) => o.textContent))
      .toEqual(['COM — Compiladores', 'EDA II — Estrutura de Dados II'])
  })
})

describe('Semana · formulário e período', () => {
  it('valida campos obrigatórios e fim > início, depois salva e persiste', async () => {
    const { user } = montar()
    const form = within(screen.getByRole('complementary', { name: 'Adicionar aula' }))
    expect(within(form.getByLabelText('Matéria')).getAllByRole('option').map((o) => o.textContent))
      .toEqual(['MFO — Métodos Formais', 'COM — Compiladores', 'EDA II — Estrutura de Dados II'])
    const sala = form.getByLabelText('Sala')
    const fim = form.getByLabelText('Fim')

    await user.click(form.getByRole('button', { name: 'Salvar aula' }))
    expect(sala).toHaveAttribute('aria-invalid', 'true')
    expect(sala).toHaveAccessibleDescription('Informe a sala.')
    expect(sala).toHaveFocus()
    expect(salvo()).toBeNull() // nada gravado

    await user.selectOptions(form.getByLabelText('Matéria'), 'COM')
    await user.selectOptions(form.getByLabelText('Dia da semana'), 'Sábado')
    fireEvent.change(form.getByLabelText('Início'), { target: { value: '10:00' } })
    fireEvent.change(fim, { target: { value: '10:00' } })
    await user.type(sala, 'F-205')
    expect(sala).not.toHaveAttribute('aria-invalid')
    await user.click(form.getByRole('button', { name: 'Salvar aula' }))
    expect(fim).toHaveAccessibleDescription('O fim deve ser depois do início.')
    expect(fim).toHaveFocus()

    fireEvent.change(fim, { target: { value: '12:00' } })
    await user.type(form.getByLabelText('Professor(a)'), 'Ana')
    await user.click(form.getByRole('button', { name: 'Salvar aula' }))
    expect(form.getByRole('status')).toHaveTextContent('Aula de COM salva: Sábado, 10:00–12:00.')
    expect(blocos('Sábado, 05/12')).toEqual(['COM 10:00–12:00 · F-205'])
    expect(screen.getByRole('list', { name: 'Aulas de Sábado, 05/12' })).toHaveTextContent('Ana')
    expect(salvo().aulas.at(-1)).toMatchObject({ materiaId: 'COM', dia: 6, inicio: '10:00', fim: '12:00', sala: 'F-205', professor: 'Ana' })
    expect(sala).toHaveValue('')
  })

  it('período do semestre filtra as aulas e recusa término antes do começo', () => {
    montar()
    fireEvent.change(screen.getByLabelText('Começa'), { target: { value: '2026-12-03' } })
    expect(salvo().semestre.inicio).toBe('2026-12-03')
    expect(blocos('Quarta, 02/12')).toEqual([])
    expect(blocos('Quinta, 03/12')).toEqual(['COM 13:00–15:00'])

    fireEvent.change(screen.getByLabelText('Termina'), { target: { value: '2026-12-01' } })
    expect(screen.getByRole('alert')).toHaveTextContent('O semestre deve terminar depois de começar.')
    expect(screen.getByLabelText('Termina')).toHaveAttribute('aria-invalid', 'true')
    expect(salvo().semestre.fim).toBe('')

    fireEvent.change(screen.getByLabelText('Termina'), { target: { value: '2026-12-03' } })
    expect(screen.queryByRole('alert')).toBeNull()
    expect(salvo().semestre).toMatchObject({ inicio: '2026-12-03', fim: '2026-12-03' })
    expect(blocos('Sexta, 04/12')).toEqual([])
  })

  it('sem matérias cursando, avisa e aponta para o Mapa', () => {
    const s = criarEstadoExemplo()
    for (const id of ['MFO', 'COM', 'EDA2']) s.status[id] = 'done'
    montar(s)
    expect(screen.getByRole('link', { name: 'Marque no Mapa de matérias' })).toHaveAttribute('href', '#/mapa')
  })

  it('"+ Aula" foca o formulário na grade; na agenda abre, foca e fecha devolvendo o foco', async () => {
    const { user } = montar()
    await user.click(screen.getByRole('button', { name: '+ Aula' }))
    expect(screen.getByLabelText('Matéria')).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Agenda' }))
    expect(screen.queryByRole('complementary', { name: 'Adicionar aula' })).toBeNull()
    await user.click(screen.getByRole('button', { name: '+ Aula' }))
    expect(screen.getByLabelText('Matéria')).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByRole('complementary', { name: 'Adicionar aula' })).toBeNull()
    expect(screen.getByRole('button', { name: '+ Aula' })).toHaveFocus()
  })
})

describe('Semana · agenda', () => {
  it('lista dia a dia com pílulas, "terminou", atrasada, amanhã e peso; mini calendário e matérias; preferência persiste', async () => {
    const { user, unmount } = montar()
    await user.click(screen.getByRole('button', { name: 'Agenda' }))
    expect(screen.getByRole('button', { name: 'Agenda' })).toHaveAttribute('aria-pressed', 'true')
    expect(prefs().semana).toBe('agenda')

    const linhas = (nome: string) => within(screen.getByRole('region', { name: nome })).getAllByRole('listitem').map((li) => li.textContent)
    expect(linhas('Segunda, 30/11')).toEqual(['08:00–10:00AulaMFO · Métodos Formais', '23:59ListaLista 5 · EDA IIatrasada'])
    expect(within(screen.getByRole('region', { name: 'Segunda, 30/11' })).getByText('atrasada')).toHaveClass('sem-ag-aux--alerta')
    expect(linhas('Terça, 01/12')).toEqual(['13:00–15:00AulaCOM · Compiladores'])
    expect(linhas('Quarta, 02/12 · hoje')).toEqual(['08:00–10:00AulaMFO · Métodos Formaisterminou', '19:00–21:00AulaEDA II · Estrutura de Dados II'])
    expect(screen.getByRole('region', { name: 'Quarta, 02/12 · hoje' })).toHaveClass('sem-ag-dia--hoje')
    expect(linhas('Quinta, 03/12')).toEqual(['13:00–15:00AulaCOM · Compiladores', '23:59ListaLista 6 · EDA IIamanhã'])
    expect(linhas('Sexta, 04/12')).toEqual(['08:00ProvaProva 2 · MFOvale 30%', '19:00–21:00AulaEDA II · Estrutura de Dados II'])
    expect(within(screen.getByRole('region', { name: 'Sexta, 04/12' })).getByText('Prova')).toHaveClass('pill--prova')
    expect(screen.queryByRole('region', { name: /Sábado/ })).toBeNull()

    const cal = screen.getByRole('region', { name: 'Calendário de dezembro 2026' })
    const pontos = () => [...cal.querySelectorAll('.sem-mini-dia--entrega')].map((d) => parseInt(d.textContent ?? ''))
    expect(pontos()).toEqual([3, 4, 7, 10, 14])
    expect(cal.querySelector('[aria-current=date]')?.textContent).toBe('2')
    expect(within(cal).getByText('dia com entrega ou prova')).toBeInTheDocument()
    await user.click(within(cal).getByRole('button', { name: 'Próximo mês' }))
    expect(within(cal).getByText('Janeiro 2027')).toBeInTheDocument()
    expect(pontos()).toEqual([])
    await user.click(within(cal).getByRole('button', { name: 'Mês anterior' }))
    await user.click(within(cal).getByRole('button', { name: 'Mês anterior' }))
    expect(within(cal).getByText('Novembro 2026')).toBeInTheDocument()
    expect(pontos()).toEqual([30])

    const mats = within(screen.getByRole('region', { name: 'Matérias do semestre' }))
    expect(mats.getByRole('heading', { name: 'Matérias em 2026/2' })).toBeInTheDocument()
    expect(mats.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'MFO · Métodos FormaisSeg e Qua · 08:00–10:00',
      'COM · CompiladoresTer e Qui · 13:00–15:00',
      'EDA II · Estrutura de Dados IIQua e Sex · 19:00–21:00',
    ])

    await user.click(screen.getByRole('button', { name: 'Próxima semana' }))
    expect(screen.getByText('07/12 – 12/12')).toBeInTheDocument()
    expect(linhas('Segunda, 07/12')).toContain('23:59TrabalhoTrabalho 2 · COMvale 15%')
    await user.click(screen.getByRole('button', { name: 'Hoje' }))
    expect(screen.getByRole('region', { name: 'Calendário de dezembro 2026' })).toBeInTheDocument()

    unmount()
    render(<StoreProvider><Page /></StoreProvider>) // recarrega do localStorage
    expect(screen.getByRole('button', { name: 'Agenda' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('region', { name: 'Grade semanal' })).toBeNull()
  })
})

describe('Semana · mês (ADR 0004)', () => {
  it('grade mensal Dom–Sáb com aulas e chips; navega mês e volta com Hoje', async () => {
    const { user } = montar()
    await user.click(screen.getByRole('button', { name: 'Mês' }))
    const tabela = screen.getByRole('table', { name: 'Dezembro 2026' })
    expect(within(tabela).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'])
    const dia = (n: string) => within(tabela).getAllByRole('cell').find((td) => !td.classList.contains('sem-mes-fora') && td.querySelector('.sem-mes-num')?.textContent === n) as HTMLElement
    expect(dia('2')).toHaveAttribute('aria-current', 'date')
    expect(dia('2')).toHaveTextContent('08:00 MFO19:00 EDA II')
    expect(dia('4')).toHaveTextContent('19:00 EDA IIProva 2 · MFO')
    expect(dia('6')).toHaveTextContent(/^6$/) // domingo sem aula
    expect(dia('14')).toHaveTextContent('Prova 2 · COM')

    await user.click(screen.getByRole('button', { name: 'Próximo mês' }))
    expect(screen.getByRole('table', { name: 'Janeiro 2027' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Hoje' }))
    expect(screen.getByRole('table', { name: 'Dezembro 2026' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Semana' }))
    expect(screen.getByText('30/11 – 05/12')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Grade semanal' })).toBeInTheDocument()
  })
})

describe('Semana · editar aula, sobreposição e período', () => {
  it('edita uma aula pela grade e mantém o id', async () => {
    const { user } = montar()
    await user.click(screen.getByRole('button', { name: 'Editar aula de MFO, Segunda 08:00–10:00' }))
    const f = within(screen.getByRole('complementary', { name: 'Editar aula' }))
    expect(f.getByLabelText('Sala')).toHaveValue(criarEstadoExemplo().aulas.find((a) => a.id === 'a1')!.sala)
    await user.clear(f.getByLabelText('Sala'))
    await user.type(f.getByLabelText('Sala'), 'Z-9')
    await user.click(f.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(screen.queryByRole('complementary', { name: 'Editar aula' })).toBeNull())
    expect(salvo().aulas.find((a) => a.id === 'a1')).toMatchObject({ sala: 'Z-9', dia: 1, inicio: '08:00' })
    expect(salvo().aulas).toHaveLength(6)
  })

  it('aula sobreposta pede confirmação; recusar não salva', async () => {
    const { user } = montar()
    vi.mocked(confirmar).mockResolvedValueOnce(false)
    const f = within(screen.getByRole('complementary', { name: 'Adicionar aula' }))
    await user.selectOptions(f.getByLabelText('Matéria'), 'COM')
    await user.type(f.getByLabelText('Sala'), 'X-1') // Segunda 08:00–10:00 já é de MFO
    await user.click(f.getByRole('button', { name: 'Salvar aula' }))
    expect(confirmar).toHaveBeenCalledWith('Horário sobreposto', expect.stringContaining('MFO'), 'Salvar mesmo assim')
    expect(salvo()).toBeNull() // recusou: nada gravado
    await user.click(f.getByRole('button', { name: 'Salvar aula' }))
    await waitFor(() => expect(salvo().aulas).toHaveLength(7))
  })

  it('aula escondida (matéria que já não é "cursando") não acusa sobreposição', async () => {
    const s = criarEstadoExemplo()
    s.status.MFO = 'done'
    const { user } = montar(s)
    const f = within(screen.getByRole('complementary', { name: 'Adicionar aula' }))
    await user.selectOptions(f.getByLabelText('Matéria'), 'COM')
    await user.type(f.getByLabelText('Sala'), 'X-1') // Segunda 08:00–10:00 era de MFO
    await user.click(f.getByRole('button', { name: 'Salvar aula' }))
    expect(confirmar).not.toHaveBeenCalled()
    await waitFor(() => expect(salvo().aulas).toHaveLength(7))
  })

  it('entrega no domingo abre a coluna do domingo na grade e na agenda', async () => {
    const s = criarEstadoExemplo()
    s.entregas.push({ ...s.entregas[0], id: 'dom', titulo: 'Lista 7', data: '2026-12-06', hora: '23:59' })
    const { user } = montar(s)
    expect(within(screen.getByRole('region', { name: 'Grade semanal' })).getByText('Dom 06/12').parentElement).toHaveTextContent('Lista 7 · EDA II')
    await user.click(screen.getByRole('button', { name: 'Agenda' }))
    expect(screen.getByRole('region', { name: 'Domingo, 06/12' })).toHaveTextContent('Lista 7 · EDA II')
  })

  it('Semana | Mês persiste nas preferências', async () => {
    const { user } = montar()
    await user.click(screen.getByRole('button', { name: 'Mês' }))
    expect(prefs().semanaPeriodo).toBe('mes')
  })
})
