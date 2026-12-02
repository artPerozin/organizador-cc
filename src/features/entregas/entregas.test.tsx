import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { criarEstadoInicial } from '@/data/seed'
import type { AppState } from '@/domain/types'
import { StoreProvider, STORAGE_KEY } from '@/store/store'
import Page from '.'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] }) // só o relógio: userEvent segue com timers reais
  vi.setSystemTime(new Date(2026, 11, 2, 10, 6))
})
afterEach(() => vi.useRealTimers())

function montar(ajuste: (s: AppState) => void = () => {}) {
  const s = criarEstadoInicial()
  ajuste(s)
  render(<StoreProvider initial={s}><Page /></StoreProvider>)
  return userEvent.setup()
}
const salvo = (): AppState => JSON.parse(localStorage.getItem(STORAGE_KEY)!)
const grupo = (nome: string) => screen.getByRole('region', { name: nome })
const form = () => within(screen.getByRole('complementary', { name: 'Nova entrega' }))
const h1 = () => screen.getByRole('heading', { level: 1 })
// checkboxes dos itens (fora do "Vale nota" do formulário)
const itens = () => screen.queryAllByRole('checkbox').filter((c) => c.closest('section'))
const tituloDo = (c: HTMLElement) => c.closest('label')!.querySelector('.ent-titulo')!.textContent

describe('Entregas · visão lista (A)', () => {
  it('grupos do seed, toggle de entregue e filtros por tipo/matéria', async () => {
    const user = montar()
    expect(h1()).toHaveTextContent('Entregas e provas 6 pendentes')
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(
      ['Atrasadas · 1', 'Esta semana · 2', 'Próximas · 3', 'Entregues · 1', 'Nova entrega'])
    const lista5 = within(grupo('Atrasadas')).getByRole('checkbox', { name: /^Lista 5 · EDA II/ })
    expect(lista5.closest('label')).toHaveTextContent('Lista 5 · EDA IIListaSeg 30/11 · 23:59atrasada há 2 diasparte de Listas (20%)')
    expect(within(grupo('Atrasadas')).getByText('atrasada há 2 dias')).toHaveClass('ent-rel--atrasada')
    expect(within(grupo('Esta semana')).getByRole('checkbox', { name: /^Prova 2 · MFO/ }).closest('label')).toHaveTextContent('Sex 04/12 · 08:00em 2 diasvale 30%')
    expect(within(grupo('Entregues')).getByRole('checkbox', { name: /^Lista 5 · MFO/ })).toBeChecked()

    // RF-E3: marcar move para Entregues, recalcula contagens e rótulo
    await user.click(screen.getByRole('checkbox', { name: /^Lista 6 · EDA II/ }))
    expect(h1()).toHaveTextContent('5 pendentes')
    expect(within(grupo('Entregues')).getByRole('checkbox', { name: /^Lista 6 · EDA II/ })).toBeChecked()
    expect(within(grupo('Entregues')).getByRole('heading')).toHaveTextContent('Entregues · 2')
    expect(within(grupo('Esta semana')).getByRole('heading')).toHaveTextContent('Esta semana · 1')
    expect(screen.getByRole('checkbox', { name: /^Lista 6 · EDA II/ }).closest('label')).toHaveTextContent('entregue')
    // desmarcar volta; marcar a atrasada esconde o grupo vazio
    await user.click(screen.getByRole('checkbox', { name: /^Lista 6 · EDA II/ }))
    expect(within(grupo('Esta semana')).getByRole('heading')).toHaveTextContent('Esta semana · 2')
    await user.click(lista5)
    expect(screen.queryByRole('region', { name: 'Atrasadas' })).toBeNull()
    expect(salvo().entregas.find((e) => e.id === 'e1')!.entregue).toBe(true)

    // RF-E5: chips com aria-pressed e select de matéria
    const tipos = within(screen.getByRole('group', { name: 'Filtrar por tipo' }))
    expect(tipos.getAllByRole('button').map((b) => b.textContent)).toEqual(['Todos', 'Listas', 'Trabalhos', 'Provas'])
    await user.click(tipos.getByRole('button', { name: 'Provas' }))
    expect(tipos.getByRole('button', { name: 'Provas' })).toHaveAttribute('aria-pressed', 'true')
    expect(tipos.getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'false')
    expect(itens()).toHaveLength(3)
    const materia = screen.getByRole('combobox', { name: 'Filtrar por matéria' })
    expect(within(materia).getAllByRole('option').map((o) => o.textContent)).toEqual(['Todas', 'MFO', 'COM', 'EDA II'])
    await user.selectOptions(materia, 'COM')
    expect(itens().map(tituloDo)).toEqual(['Prova 2 · COM'])
    await user.click(tipos.getByRole('button', { name: 'Todos' }))
    expect(itens().map(tituloDo)).toEqual(['Trabalho 2 · COM', 'Prova 2 · COM'])
    await user.selectOptions(materia, 'MFO')
    await user.click(tipos.getByRole('button', { name: 'Trabalhos' }))
    expect(screen.getByText('Nenhuma entrega com esses filtros.')).toBeInTheDocument()
  })
})

describe('Entregas · formulário "Nova entrega" (RF-E6)', () => {
  it('valida obrigatórios com erro acessível e a nova entrega aparece nas duas visões', async () => {
    const user = montar()
    const titulo = form().getByRole('textbox', { name: 'Título' })
    expect(titulo).toHaveAttribute('placeholder', 'Ex.: Lista 7')
    await user.click(form().getByRole('button', { name: 'Salvar entrega' }))
    for (const m of ['Informe o título.', 'Escolha o tipo.', 'Informe a data.']) expect(form().getByText(m)).toBeInTheDocument()
    expect(titulo).toHaveAttribute('aria-invalid', 'true')
    expect(titulo).toHaveAccessibleDescription('Informe o título.')
    expect(titulo).toHaveFocus()
    expect(salvo().entregas).toHaveLength(7)

    await user.type(titulo, 'Lista 7')
    expect(form().queryByText('Informe o título.')).toBeNull() // erro some ao corrigir
    const materia = form().getByRole('combobox', { name: 'Matéria' })
    expect(within(materia).getAllByRole('option').map((o) => o.textContent)).toEqual(
      ['MFO — Métodos Formais', 'COM — Compiladores', 'EDA II — Estrutura de Dados II'])
    await user.selectOptions(materia, 'MFO')
    await user.click(form().getByRole('radio', { name: 'Lista' }))
    fireEvent.change(form().getByLabelText('Data'), { target: { value: '2026-12-11' } })
    fireEvent.change(form().getByLabelText('Hora'), { target: { value: '23:59' } })
    await user.type(form().getByRole('textbox', { name: 'Observação' }), 'Cap. 4')
    await user.click(form().getByRole('button', { name: 'Salvar entrega' }))

    expect(screen.getByRole('status')).toHaveTextContent('Entrega "Lista 7" salva.')
    expect(h1()).toHaveTextContent('7 pendentes')
    expect(within(grupo('Próximas')).getByRole('checkbox', { name: /^Lista 7 · MFO/ }).closest('label')).toHaveTextContent('Sex 11/12 · 23:59em 9 dias')
    expect(salvo().entregas.at(-1)).toMatchObject({ titulo: 'Lista 7', materiaId: 'MFO', tipo: 'Lista', observacao: 'Cap. 4', valeNota: false, avaliacaoId: null })
    expect(titulo).toHaveValue('')

    await user.click(screen.getByRole('button', { name: 'Calendário' }))
    expect(salvo().prefs.entregas).toBe('calendario')
    expect(screen.getByTitle('Lista 7 · MFO')).toHaveClass('pill--lista')
  })

  it('sem matéria cursando, matéria é exigida', async () => {
    const user = montar((s) => { for (const id of ['MFO', 'COM', 'EDA2']) s.status[id] = 'done' })
    expect(form().getByRole('combobox', { name: 'Matéria' })).toHaveTextContent('Nenhuma matéria cursando')
    await user.click(form().getByRole('button', { name: 'Salvar entrega' }))
    expect(form().getByRole('combobox', { name: 'Matéria' })).toHaveAccessibleDescription('Escolha a matéria.')
  })

  it('"Vale nota" habilita a avaliação; "Nova avaliação…" pede o nome, cria em Notas e vincula', async () => {
    const user = montar()
    const av = form().getByRole('combobox', { name: 'Avaliação em Notas' })
    expect(av).toBeDisabled()
    await user.click(form().getByRole('checkbox', { name: 'Vale nota' }))
    expect(av).toBeEnabled()
    await user.selectOptions(form().getByRole('combobox', { name: 'Matéria' }), 'COM')
    expect(within(av).getAllByRole('option').map((o) => o.textContent)).toEqual(
      ['Prova 1 (35%)', 'Trabalho 1 (15%)', 'Trabalho 2 (15%)', 'Prova 2 (35%)', 'Nova avaliação…'])
    expect(form().queryByRole('textbox', { name: 'Nome da nova avaliação' })).toBeNull()
    await user.selectOptions(av, 'Nova avaliação…')
    await user.type(form().getByRole('textbox', { name: 'Título' }), 'Seminário')
    await user.click(form().getByRole('radio', { name: 'Trabalho' }))
    fireEvent.change(form().getByLabelText('Data'), { target: { value: '2026-12-09' } })
    await user.click(form().getByRole('button', { name: 'Salvar entrega' }))
    const nome = form().getByRole('textbox', { name: 'Nome da nova avaliação' })
    expect(nome).toHaveAccessibleDescription('Informe o nome da nova avaliação.')
    expect(nome).toHaveFocus()

    await user.type(nome, 'Seminário')
    await user.click(form().getByRole('button', { name: 'Salvar entrega' }))
    expect(salvo().notas.COM.at(-1)).toEqual({ id: 'com-av1', nome: 'Seminário', peso: 0, nota: null })
    expect(salvo().notas.COM).toHaveLength(5)
    expect(salvo().entregas.at(-1)).toMatchObject({ titulo: 'Seminário', materiaId: 'COM', valeNota: true, avaliacaoId: 'com-av1' })
    expect(screen.getByRole('checkbox', { name: /^Seminário · COM/ }).closest('label')).toHaveTextContent('vale 0%')

    // a avaliação criada passa a ser opção da matéria; desmarcar "Vale nota" desabilita de novo
    await user.click(form().getByRole('checkbox', { name: 'Vale nota' }))
    await user.selectOptions(form().getByRole('combobox', { name: 'Matéria' }), 'COM')
    expect(within(av).getByRole('option', { name: 'Seminário (0%)' })).toBeInTheDocument()
    await user.click(form().getByRole('checkbox', { name: 'Vale nota' }))
    expect(av).toBeDisabled()
  })
})

describe('Entregas · visão calendário (B)', () => {
  it('mês com chips por tipo, atrasada, hoje, legenda, próximos 7 dias, banner e "+ Nova entrega"', async () => {
    const user = montar((s) => { s.prefs.entregas = 'calendario' })
    expect(screen.getByRole('button', { name: 'Calendário' })).toHaveAttribute('aria-pressed', 'true')
    const tabela = screen.getByRole('table', { name: 'Dezembro 2026' })
    expect(within(tabela).getAllByRole('columnheader').map((c) => c.textContent)).toEqual(['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'])
    expect(tabela.querySelector('[aria-current="date"]')).toHaveTextContent(/^2$/)

    const atrasada = screen.getByTitle('Lista 5 · EDA II')
    expect(atrasada).toHaveClass('pill--lista', 'ent-chip--atrasada')
    expect(atrasada).toHaveTextContent('Lista: Lista 5 · EDA II (atrasada)')
    expect(screen.getByTitle('Trabalho 2 · COM')).toHaveTextContent('Trab. 2 · COM')
    expect(screen.getByTitle('Trabalho 2 · COM')).toHaveClass('pill--trabalho')
    expect(screen.getByTitle('Prova 2 · MFO')).toHaveClass('pill--prova')
    expect(screen.getByTitle('Prova 2 · MFO')).not.toHaveClass('ent-chip--atrasada')
    expect(screen.getByRole('list', { name: 'Legenda' })).toHaveTextContent('ProvaTrabalhoListaatrasada')

    const painel = within(screen.getByRole('complementary', { name: 'Próximos 7 dias' }))
    expect(painel.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'ListaQui 03/12Lista 6 · EDA IIamanhã',
      'ProvaSex 04/12Prova 2 · MFOem 2 dias · vale 30%',
      'TrabalhoSeg 07/12Trabalho 2 · COMem 5 dias · vale 15%',
    ])
    expect(painel.getByText(/atrasada:/).parentElement).toHaveTextContent('1 atrasada: Lista 5 · EDA II (30/11)')

    // navegação de mês
    await user.click(screen.getByRole('button', { name: 'Próximo mês' }))
    expect(screen.getByRole('table', { name: 'Janeiro 2027' })).toBeInTheDocument()
    expect(screen.queryByTitle('Prova 2 · COM')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
    expect(screen.getByRole('table', { name: 'Novembro 2026' })).toBeInTheDocument()
    expect(screen.getByTitle('Lista 5 · MFO')).toHaveClass('ent-chip--feita')
    expect(screen.getByTitle('Lista 5 · MFO')).toHaveTextContent('(entregue)')
    await user.click(screen.getByRole('button', { name: 'Próximo mês' }))

    // "+ Nova entrega" abre o formulário; cancelar devolve o foco
    const novo = screen.getByRole('button', { name: '+ Nova entrega' })
    await user.click(novo)
    expect(novo).toHaveAttribute('aria-expanded', 'true')
    expect(form().getByRole('textbox', { name: 'Título' })).toHaveFocus()
    await user.click(form().getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('complementary', { name: 'Nova entrega' })).toBeNull()
    expect(novo).toHaveFocus()

    // salvar pelo calendário: chip no dia, item no painel, formulário fecha
    await user.click(novo)
    await user.type(form().getByRole('textbox', { name: 'Título' }), 'Trabalho 3')
    await user.selectOptions(form().getByRole('combobox', { name: 'Matéria' }), 'EDA2')
    await user.click(form().getByRole('radio', { name: 'Trabalho' }))
    fireEvent.change(form().getByLabelText('Data'), { target: { value: '2026-12-05' } })
    await user.click(form().getByRole('button', { name: 'Salvar entrega' }))
    expect(screen.queryByRole('complementary', { name: 'Nova entrega' })).toBeNull()
    expect(screen.getByTitle('Trabalho 3 · EDA II')).toHaveTextContent('Trab. 3 · EDA II')
    expect(painel.getAllByRole('listitem')).toHaveLength(4)
    expect(painel.getByText('Trabalho 3 · EDA II')).toBeInTheDocument()

    // volta para a lista pela preferência
    await user.click(screen.getByRole('button', { name: 'Lista' }))
    expect(salvo().prefs.entregas).toBe('lista')
    expect(h1()).toHaveTextContent('7 pendentes')
  })
})
