import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { criarEstadoExemplo } from '@/data/seed'
import type { AppState } from '@/domain/types'
import { CHAVE_PREFS, STORAGE_KEY, StoreProvider } from '@/store/store'
import { confirmarExclusao, sucesso, toast } from '@/ui/feedback'
import Page from '.'

vi.mock('@/ui/feedback', () => ({ confirmarExclusao: vi.fn(), confirmar: vi.fn(), sucesso: vi.fn(), aviso: vi.fn(), erro: vi.fn(), toast: vi.fn() }))

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] }) // só o relógio: userEvent segue com timers reais
  vi.setSystemTime(new Date(2026, 11, 2, 10, 6)) // quarta
})
afterEach(() => vi.useRealTimers())

function montar(ajuste: (s: AppState) => void = () => {}) {
  const s = criarEstadoExemplo()
  ajuste(s)
  render(<StoreProvider initial={s}><Page /></StoreProvider>)
  return userEvent.setup()
}
const salvo = (): AppState => JSON.parse(localStorage.getItem(STORAGE_KEY)!)
const prefs = () => JSON.parse(localStorage.getItem(CHAVE_PREFS)!)
const blocos = (lista: string) => within(screen.getByRole('list', { name: `Aulas de ${lista}` })).queryAllByRole('button').map((b) => b.getAttribute('aria-label'))
const dialogo = (nome: string) => screen.getByRole('dialog', { name: nome })
const fechado = (nome: string) => waitFor(() => expect(screen.queryByRole('dialog', { name: nome })).toBeNull())
const ultimoToast = () => {
  const [msg, op] = vi.mocked(toast).mock.lastCall!
  return { msg, desfazer: () => act(() => op!.acao!.aoClicar()) }
}
const mudarHora = (campo: HTMLElement, v: string) => { fireEvent.change(campo, { target: { value: v } }); fireEvent.blur(campo) }

describe('Semana · grade', () => {
  it('cabeçalho, horas recortadas às aulas, blocos com nome completo, chips de entrega, hoje e "agora"', () => {
    montar()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Semana')
    expect(screen.getByText('2026/2 · semana 49')).toBeInTheDocument()
    expect(screen.getByText('6 aulas · 3 entregas pendentes')).toBeInTheDocument()
    expect(screen.getByText('30/11 – 05/12')).toBeInTheDocument()

    const grade = within(screen.getByRole('region', { name: 'Grade semanal' }))
    expect(grade.getByText('07:00')).toBeInTheDocument()
    expect(grade.getByText('21:00')).toBeInTheDocument()
    expect(grade.queryByText('06:00')).toBeNull()
    expect(grade.getAllByRole('list', { name: /^Aulas de / })).toHaveLength(6) // Seg–Sáb; domingo sem item fica fora
    expect(blocos('Segunda, 30/11')).toEqual(['MFO 08:00–10:00, Métodos Formais, Segunda, encerrada'])
    expect(blocos('Quarta, 02/12')).toEqual(['MFO 08:00–10:00, Métodos Formais, Quarta, encerrada', 'EDA II 19:00–21:00, Estrutura de Dados II, Quarta'])
    expect(blocos('Sábado, 05/12')).toEqual([])
    const mfo = within(screen.getByRole('list', { name: 'Aulas de Segunda, 30/11' })).getByRole('listitem')
    expect([mfo.style.getPropertyValue('--ini'), mfo.style.getPropertyValue('--dur'), mfo.style.getPropertyValue('--cols')]).toEqual(['60', '120', '1'])

    expect(within(screen.getByRole('list', { name: 'Entregas de Segunda' })).getByRole('button'))
      .toHaveAccessibleName('Lista 5 · EDA II, Lista, atrasada há 2 dias, 23:59')
    expect(within(screen.getByRole('list', { name: 'Entregas de Quinta' })).getByRole('button')).toHaveAccessibleName('Lista 6 · EDA II, Lista, 23:59')
    expect(screen.getByText('hoje').closest('.sem-dia')).toHaveClass('sem-dia--hoje')
    const agora = screen.getByRole('img', { name: 'Agora, 10:06' })
    expect(agora.parentElement).toContainElement(screen.getByRole('list', { name: 'Aulas de Quarta, 02/12' }))
  })

  it('navega semanas, volta com Hoje e avisa quando a semana cai fora do período', async () => {
    const user = montar((s) => { s.semestre.fim = '2026-12-06' })
    expect(screen.queryByText('Fora do período do semestre')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Próxima semana' }))
    expect(screen.getByText('07/12 – 12/12')).toBeInTheDocument()
    expect(screen.getByText('2026/2 · semana 50')).toBeInTheDocument()
    expect(screen.getByText('Fora do período do semestre')).toBeInTheDocument()
    expect(blocos('Segunda, 07/12')).toEqual([]) // aulas só dentro do período
    expect(screen.getByRole('button', { name: /^Trabalho 2 · COM/ })).toBeInTheDocument() // entregas continuam
    await user.click(screen.getByRole('button', { name: 'Hoje' }))
    expect(screen.getByText('30/11 – 05/12')).toBeInTheDocument()
  })

  it('aulas sobrepostas ficam lado a lado; entrega no domingo abre a coluna do domingo', () => {
    montar((s) => {
      s.aulas.push({ id: 'x', materiaId: 'COM', dia: 1, inicio: '09:00', fim: '11:00', sala: '', professor: '' })
      s.entregas.push({ ...s.entregas[1], id: 'dom', titulo: 'Lista 7', data: '2026-12-06' })
    })
    const itens = within(screen.getByRole('list', { name: 'Aulas de Segunda, 30/11' })).getAllByRole('listitem')
    expect(itens.map((li) => `${li.style.getPropertyValue('--col')}/${li.style.getPropertyValue('--cols')}`)).toEqual(['0/2', '1/2'])
    expect(screen.getByRole('list', { name: 'Aulas de Domingo, 06/12' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Entregas de Domingo' })).toBeInTheDocument()
  })

  it('chip de entrega abre o diálogo da entrega', async () => {
    const user = montar()
    await user.click(screen.getByRole('button', { name: 'Lista 6 · EDA II, Lista, 23:59' }))
    expect(within(dialogo('Editar entrega')).getByRole('textbox', { name: 'Título' })).toHaveValue('Lista 6')
  })
})

describe('Semana · diálogo da aula', () => {
  it('"Faltei hoje" registra a falta com Desfazer; aula futura não oferece', async () => {
    const user = montar()
    await user.click(screen.getByRole('button', { name: /^MFO 08:00–10:00, Métodos Formais, Quarta/ }))
    const d = within(dialogo('Aula de MFO'))
    expect(d.getByRole('region', { name: 'Esta aula' })).toHaveTextContent('Qua 02/12 · 08:00–10:00Métodos Formais · 0 faltas no semestre')
    await user.click(d.getByRole('button', { name: 'Faltei hoje' }))
    await fechado('Aula de MFO')
    expect(salvo().disciplinas.MFO.faltas).toBe(1)
    expect(ultimoToast().msg).toBe('Falta registrada em MFO (1 no semestre).')
    ultimoToast().desfazer()
    expect(salvo().disciplinas.MFO.faltas).toBe(0)

    await user.click(screen.getByRole('button', { name: /^MFO 08:00–10:00, Métodos Formais, Segunda/ }))
    expect(within(dialogo('Aula de MFO')).getByRole('button', { name: 'Faltei em Seg 30/11' })).toBeInTheDocument()
    await user.click(within(dialogo('Aula de MFO')).getByRole('button', { name: 'Cancelar' }))
    await fechado('Aula de MFO')
    await user.click(screen.getByRole('button', { name: /^EDA II 19:00–21:00, Estrutura de Dados II, Sexta/ }))
    expect(within(dialogo('Aula de EDA II')).queryByRole('button', { name: /^Faltei/ })).toBeNull()
  })

  it('edita a sala (vazia herda da ficha) e mantém o id', async () => {
    const user = montar((s) => {
      s.disciplinas.COM = { nome: '', professor: 'Rui', email: '', sala: 'B-12', links: [], anotacoes: '', faltas: 0, aulasPrevistas: null }
    })
    expect(blocos('Terça, 01/12')).toEqual(['COM 13:00–15:00, B-12, Compiladores, Terça, encerrada'])
    await user.click(screen.getByRole('button', { name: /^COM 13:00–15:00, B-12, Compiladores, Quinta/ }))
    const d = within(dialogo('Aula de COM'))
    expect(d.getByRole('textbox', { name: 'Sala' })).toHaveAccessibleDescription('Vazia: B-12, da ficha de COM')
    await user.type(d.getByRole('textbox', { name: 'Sala' }), 'Lab 3')
    await user.click(d.getByRole('button', { name: 'Salvar aula' }))
    await fechado('Aula de COM')
    expect(sucesso).toHaveBeenCalledWith('Aula de COM atualizada: Quinta, 13:00–15:00.')
    expect(salvo().aulas.find((a) => a.id === 'a4')).toMatchObject({ sala: 'Lab 3', dia: 4 })
    expect(blocos('Quinta, 03/12')).toEqual(['COM 13:00–15:00, Lab 3, Compiladores, Quinta'])
  })

  it('"Excluir aula" só depois de confirmar; Desfazer devolve com o mesmo id', async () => {
    const user = montar()
    vi.mocked(confirmarExclusao).mockResolvedValueOnce(true)
    await user.click(screen.getByRole('button', { name: /^EDA II 19:00–21:00, Estrutura de Dados II, Sexta/ }))
    await user.click(within(dialogo('Aula de EDA II')).getByRole('button', { name: 'Excluir aula' }))
    expect(confirmarExclusao).toHaveBeenCalledWith('Excluir a aula de EDA II?', 'Sexta, 19:00–21:00. Ela sai de todas as semanas.')
    await fechado('Aula de EDA II')
    expect(blocos('Sexta, 04/12')).toEqual([])
    expect(ultimoToast().msg).toBe('Aula de EDA II excluída.')
    ultimoToast().desfazer()
    expect(blocos('Sexta, 04/12')).toHaveLength(1)
    expect(salvo().aulas.find((a) => a.id === 'a6')).toEqual(criarEstadoExemplo().aulas.find((a) => a.id === 'a6'))
  })

  it('"Nova aula": 1º horário livre, segue o dia; valida fim > início; avisa sobreposição e salva lado a lado', async () => {
    const user = montar()
    await user.click(screen.getByRole('button', { name: 'Nova aula' }))
    const d = within(dialogo('Nova aula'))
    expect(d.getByRole('combobox', { name: 'Matéria' })).toHaveFocus()
    expect(d.getByRole('combobox', { name: 'Dia da semana' })).toHaveValue('1')
    expect([d.getByLabelText('Início'), d.getByLabelText('Fim')].map((i) => (i as HTMLInputElement).value)).toEqual(['10:00', '12:00'])
    expect(d.queryByRole('button', { name: 'Excluir aula' })).toBeNull()

    await user.selectOptions(d.getByRole('combobox', { name: 'Dia da semana' }), '2') // terça livre de manhã: volta ao horário da matéria
    expect(d.getByLabelText('Início')).toHaveValue('08:00')
    mudarHora(d.getByLabelText('Fim'), '07:30')
    expect(d.getByLabelText('Fim')).toHaveAccessibleDescription('O fim deve ser depois do início.')
    await user.click(d.getByRole('button', { name: 'Salvar aula' }))
    expect(d.getByLabelText('Fim')).toHaveFocus()

    mudarHora(d.getByLabelText('Fim'), '14:00')
    expect(d.getByRole('status')).toHaveTextContent('Sobrepõe COM (Terça, 13:00–15:00). Dá para salvar assim mesmo')
    await user.click(d.getByRole('button', { name: 'Salvar aula' }))
    await fechado('Nova aula')
    expect(sucesso).toHaveBeenCalledWith('Aula de MFO salva: Terça, 08:00–14:00.')
    const itens = within(screen.getByRole('list', { name: 'Aulas de Terça, 01/12' })).getAllByRole('listitem')
    expect(itens.map((li) => li.style.getPropertyValue('--cols'))).toEqual(['2', '2'])
    expect(salvo().aulas.at(-1)).toMatchObject({ materiaId: 'MFO', dia: 2, inicio: '08:00', fim: '14:00', sala: '', professor: '' })
  })
})

describe('Semana · agenda', () => {
  it('dia a dia por hora, hoje em destaque com "agora"; item abre o diálogo; preferência persiste', async () => {
    const user = montar()
    await user.click(within(screen.getByRole('group', { name: 'Visão' })).getByRole('button', { name: 'Agenda' }))
    expect(prefs().semana).toBe('agenda')
    expect(screen.getAllByRole('heading', { level: 2, name: /·/ }).map((h) => h.textContent))
      .toEqual(['Segunda · 30/11', 'Terça · 01/12', 'Quarta · 02/12hoje', 'Quinta · 03/12', 'Sexta · 04/12'])

    const hoje = within(screen.getByRole('region', { name: 'Quarta · 02/12hoje' }))
    const itens = hoje.getAllByRole('listitem').map((li) => li.querySelector('button, [role=img]')!.getAttribute('aria-label'))
    expect(itens).toEqual(['MFO · Métodos Formais, 08:00–10:00, encerrada, Aula', 'Agora, 10:06', 'EDA II · Estrutura de Dados II, 19:00–21:00, Aula'])
    const seg = within(screen.getByRole('region', { name: 'Segunda · 30/11' }))
    expect(seg.getByRole('button', { name: 'Lista 5 · EDA II, 23:59, atrasada há 2 dias · parte de Listas (20%), Lista' })).toBeInTheDocument()

    await user.click(hoje.getByRole('button', { name: /^EDA II · Estrutura de Dados II/ }))
    expect(within(dialogo('Aula de EDA II')).getByRole('region', { name: 'Esta aula' })).toHaveTextContent('Qua 02/12 · 19:00–21:00')
  })

  it('mini calendário leva à semana clicada e acompanha a navegada; matérias levam à ficha', async () => {
    const user = montar((s) => { s.prefs.semana = 'agenda' })
    const lateral = within(screen.getByRole('complementary', { name: 'Calendário e matérias' }))
    expect(lateral.getByRole('heading', { name: 'Dezembro 2026' })).toBeInTheDocument()
    expect(lateral.getByRole('button', { name: 'Semana de 30/11 a 06/12, 3 dias com entrega' })).toHaveAttribute('aria-current', 'true')
    await user.click(lateral.getByRole('button', { name: /^Semana de 07\/12 a 13\/12/ }))
    expect(screen.getByText('07/12 – 12/12')).toBeInTheDocument()
    expect(within(screen.getByRole('complementary', { name: 'Calendário e matérias' })).getByRole('button', { name: /^Semana de 07\/12/ }))
      .toHaveAttribute('aria-current', 'true')

    await user.click(screen.getByRole('button', { name: 'Semana anterior' }))
    await user.click(screen.getByRole('button', { name: 'Semana anterior' }))
    expect(within(screen.getByRole('complementary', { name: 'Calendário e matérias' })).getByRole('heading', { name: 'Novembro 2026' })).toBeInTheDocument()

    const materias = within(screen.getByRole('region', { name: 'Matérias em 2026/2' }))
    expect(materias.getByRole('link', { name: 'MFO Métodos Formais' })).toHaveAttribute('href', '#/disciplinas/MFO')
    expect(materias.getByText('Seg e Qua · 08:00–10:00')).toBeInTheDocument()
  })
})

describe('Semana · estados', () => {
  it('sem matérias cursando aponta para o Curso, sem "Nova aula"', () => {
    montar((s) => { for (const k of Object.keys(s.status)) if (s.status[k] === 'doing') s.status[k] = 'none' })
    expect(screen.getByText('Escolha as matérias do semestre')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Escolher matérias' })).toHaveAttribute('href', '#/curso')
    expect(screen.queryByRole('button', { name: 'Nova aula' })).toBeNull()
  })

  it('sem aulas: grade 08–18 vazia com convite; domingo abre na semana seguinte', async () => {
    vi.setSystemTime(new Date(2026, 11, 6, 9, 0)) // domingo
    const user = montar((s) => { s.aulas = [] })
    expect(screen.getByText('07/12 – 12/12')).toBeInTheDocument()
    expect(screen.getByText('Nenhuma aula cadastrada')).toBeInTheDocument()
    const grade = within(screen.getByRole('region', { name: 'Grade semanal' }))
    expect(grade.getByText('08:00')).toBeInTheDocument()
    expect(grade.getByText('17:00')).toBeInTheDocument()
    expect(grade.queryByText('07:00')).toBeNull()
    await user.click(screen.getAllByRole('button', { name: 'Nova aula' })[1])
    expect(dialogo('Nova aula')).toBeInTheDocument()
  })
})
