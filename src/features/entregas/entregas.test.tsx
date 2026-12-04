import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { criarEstadoExemplo } from '@/data/seed'
import type { AppState } from '@/domain/types'
import { CHAVE_PREFS, StoreProvider, STORAGE_KEY } from '@/store/store'
import { confirmarExclusao, sucesso } from '@/ui/feedback'
import Page from '.'

vi.mock('@/ui/feedback', () => ({ confirmarExclusao: vi.fn(), confirmar: vi.fn(), sucesso: vi.fn(), aviso: vi.fn(), erro: vi.fn() }))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] }) // só o relógio: userEvent segue com timers reais
  vi.setSystemTime(new Date(2026, 11, 2, 10, 6))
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
const col = (nome: string) => screen.getByRole('region', { name: nome })
const form = () => within(screen.getByRole('complementary', { name: /entrega$/ }))
const h1 = () => screen.getByRole('heading', { level: 1 })
const cards = (nome: string) => within(col(nome)).queryAllByRole('listitem')
const titulos = (nome: string) => cards(nome).map((li) => li.querySelector('.ent-card-titulo')!.textContent)
beforeEach(() => vi.clearAllMocks())
const abrirNova = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: '+ Nova entrega' }))

const abrir = (user: ReturnType<typeof userEvent.setup>, li: HTMLElement) => user.click(within(li).getByRole('button'))
const dt = () => ({ data: {} as Record<string, string>, setData(k: string, v: string) { this.data[k] = v }, getData(k: string) { return this.data[k] ?? '' }, effectAllowed: '' })

describe('Entregas · quadro (estilo Trello)', () => {
  it('listas do seed, cartão com selos, mover pelo detalhe e filtros', async () => {
    const user = montar()
    expect(h1()).toHaveTextContent('Entregas e provas 6 pendentes')
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['A fazer 6', 'Em andamento 0', 'Entregue 1'])
    expect(titulos('Entregue')).toEqual(['Lista 5'])
    const lista5 = cards('A fazer').find((li) => li.textContent?.includes('EDA II') && li.textContent?.includes('Lista 5'))!
    expect(lista5).toHaveTextContent('30/11 23:59')
    expect(lista5.querySelector('.ent-selo--atrasada')).not.toBeNull()
    expect(lista5.querySelector('.ent-etiqueta--lista')).not.toBeNull()

    await abrir(user, lista5)
    await user.selectOptions(screen.getByRole('combobox', { name: 'Mover Lista 5 para' }), 'fazendo')
    expect(sucesso).toHaveBeenCalledWith('"Lista 5" movida para Em andamento.')
    expect(titulos('Em andamento')).toEqual(['Lista 5'])
    expect(salvo().entregas.find((e) => e.id === 'e1')).toMatchObject({ entregue: false, etapa: 'fazendo' })
    await user.selectOptions(screen.getByRole('combobox', { name: 'Mover Lista 5 para' }), 'entregue')
    expect(h1()).toHaveTextContent('5 pendentes')
    expect(salvo().entregas.find((e) => e.id === 'e1')!.entregue).toBe(true)
    await user.click(form().getByRole('button', { name: 'Cancelar' }))

    const tipos = within(screen.getByRole('group', { name: 'Filtrar por tipo' }))
    await user.click(tipos.getByRole('button', { name: 'Provas' }))
    expect(tipos.getByRole('button', { name: 'Provas' })).toHaveAttribute('aria-pressed', 'true')
    expect(cards('A fazer')).toHaveLength(3)
    const materia = screen.getByRole('combobox', { name: 'Filtrar por matéria' })
    await user.selectOptions(materia, 'COM')
    expect(titulos('A fazer')).toEqual(['Prova 2'])
    await user.selectOptions(materia, 'MFO')
    await user.click(tipos.getByRole('button', { name: 'Trabalhos' }))
    expect(screen.getAllByText(/Nada aqui/)).toHaveLength(3)
  })

  it('arrastar e soltar: entre listas e na posição exata', () => {
    montar()
    const [a, b] = cards('A fazer')
    const d = dt()
    fireEvent.dragStart(b, { dataTransfer: d })
    fireEvent.dragOver(col('Em andamento'), { dataTransfer: d })
    fireEvent.drop(col('Em andamento'), { dataTransfer: d })
    expect(cards('Em andamento')).toHaveLength(1)
    const d2 = dt()
    fireEvent.dragStart(a, { dataTransfer: d2 })
    const alvo = cards('Em andamento')[0]
    // jsdom não tem DragEvent (sem clientY): MouseEvent no lugar. clientY -1 = metade de cima do cartão (retângulo zerado) → insere antes dele.
    const ev = new MouseEvent('dragover', { bubbles: true, cancelable: true, clientY: -1 })
    Object.defineProperty(ev, 'dataTransfer', { value: d2 })
    fireEvent(alvo, ev)
    fireEvent.drop(col('Em andamento'), { dataTransfer: d2 })
    expect(titulos('Em andamento')).toEqual([a, b].map((li) => li.querySelector('.ent-card-titulo')!.textContent))
    expect(salvo().entregas.filter((e) => e.etapa === 'fazendo')).toHaveLength(2)
  })

  it('adiciona cartão pela própria lista, com validação', async () => {
    const user = montar()
    const lista = within(col('Em andamento'))
    await user.click(lista.getByRole('button', { name: /Adicionar um cartão/ }))
    await user.click(lista.getByRole('button', { name: 'Adicionar cartão' }))
    expect(lista.getByRole('alert')).toHaveTextContent('Informe o título.')
    await user.type(lista.getByRole('textbox', { name: 'Título do cartão' }), 'Lista 9{Enter}')
    expect(titulos('Em andamento')).toEqual(['Lista 9'])
    expect(salvo().entregas.at(-1)).toMatchObject({ titulo: 'Lista 9', tipo: 'Lista', etapa: 'fazendo', entregue: false })
    expect(sucesso).toHaveBeenCalledWith('Cartão "Lista 9" adicionado.')
    expect(within(col('Entregue')).queryByRole('button', { name: /Adicionar um cartão/ })).toBeNull()
  })

  it('edita pelo cartão (modal), mantém a lista e avisa', async () => {
    const user = montar()
    await abrir(user, cards('A fazer').find((li) => li.textContent?.includes('Trabalho 2'))!)
    const titulo = form().getByRole('textbox', { name: 'Título' })
    expect(titulo).toHaveValue('Trabalho 2')
    await user.clear(titulo)
    await user.type(titulo, 'Trabalho 2 revisado')
    await user.click(form().getByRole('button', { name: 'Salvar alterações' }))
    expect(screen.queryByRole('complementary')).toBeNull()
    expect(titulos('A fazer')).toContain('Trabalho 2 revisado')
    expect(salvo().entregas.find((e) => e.titulo === 'Trabalho 2 revisado')).toMatchObject({ entregue: false })
    expect(sucesso).toHaveBeenCalledWith('Entrega "Trabalho 2 revisado" atualizada.')
  })

  it('exclui só depois de confirmar; cancelar não remove', async () => {
    const user = montar()
    vi.mocked(confirmarExclusao).mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    const total = criarEstadoExemplo().entregas.length
    await abrir(user, cards('A fazer').find((li) => li.textContent?.includes('Lista 6'))!)
    await user.click(screen.getByRole('button', { name: 'Excluir entrega' }))
    expect(salvo()).toBeNull() // cancelou: nada gravado
    await user.click(screen.getByRole('button', { name: 'Excluir entrega' }))
    expect(salvo().entregas).toHaveLength(total - 1)
    expect(salvo().entregas.some((e) => e.titulo === 'Lista 6')).toBe(false)
    expect(sucesso).toHaveBeenCalledWith('"Lista 6" excluída.')
  })
})

describe('Entregas · formulário "Nova entrega" (RF-E6)', () => {
  it('valida obrigatórios com erro acessível e a nova entrega aparece nas duas visões', async () => {
    const user = montar()
    await abrirNova(user)
    const titulo = form().getByRole('textbox', { name: 'Título' })
    expect(titulo).toHaveAttribute('placeholder', 'Ex.: Lista 7')
    await user.click(form().getByRole('button', { name: 'Salvar entrega' }))
    for (const m of ['Informe o título.', 'Escolha o tipo.', 'Informe a data.']) expect(form().getByText(m)).toBeInTheDocument()
    expect(titulo).toHaveAttribute('aria-invalid', 'true')
    expect(titulo).toHaveAccessibleDescription('Informe o título.')
    expect(titulo).toHaveFocus()
    expect(salvo()).toBeNull()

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

    expect(sucesso).toHaveBeenCalledWith('Entrega "Lista 7" criada.')
    expect(h1()).toHaveTextContent('7 pendentes')
    expect(titulos('A fazer')).toContain('Lista 7')
    expect(salvo().entregas.at(-1)).toMatchObject({ titulo: 'Lista 7', materiaId: 'MFO', tipo: 'Lista', observacao: 'Cap. 4', valeNota: false, avaliacaoId: null })

    await user.click(screen.getByRole('button', { name: 'Calendário' }))
    expect(prefs().entregas).toBe('calendario')
    expect(screen.getByTitle('Lista 7 · MFO')).toHaveClass('pill--lista')
  })

  it('sem matéria cursando, matéria é exigida', async () => {
    const user = montar((s) => { for (const id of ['MFO', 'COM', 'EDA2']) s.status[id] = 'done' })
    await abrirNova(user)
    expect(form().getByRole('combobox', { name: 'Matéria' })).toHaveTextContent('Nenhuma matéria cursando')
    await user.click(form().getByRole('button', { name: 'Salvar entrega' }))
    expect(form().getByRole('combobox', { name: 'Matéria' })).toHaveAccessibleDescription('Escolha a matéria.')
  })

  it('"Vale nota" habilita a avaliação; "Nova avaliação…" pede o nome, cria em Notas e vincula', async () => {
    const user = montar()
    await abrirNova(user)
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
    const nova = salvo().notas.COM.at(-1)!
    expect(nova).toMatchObject({ nome: 'Seminário', peso: 0, nota: null })
    expect(salvo().notas.COM).toHaveLength(5)
    expect(salvo().entregas.at(-1)).toMatchObject({ titulo: 'Seminário', materiaId: 'COM', valeNota: true, avaliacaoId: nova.id })
    expect(within(col('A fazer')).getByText('Seminário')).toBeInTheDocument()
    expect(col('A fazer')).toHaveTextContent('vale 0%')

    // a avaliação criada passa a ser opção da matéria
    await abrirNova(user)
    await user.click(form().getByRole('checkbox', { name: 'Vale nota' }))
    await user.selectOptions(form().getByRole('combobox', { name: 'Matéria' }), 'COM')
    expect(within(form().getByRole('combobox', { name: 'Avaliação em Notas' })).getByRole('option', { name: 'Seminário (0%)' })).toBeInTheDocument()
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
    await user.click(screen.getByRole('button', { name: 'Quadro' }))
    expect(prefs().entregas).toBe('quadro')
    expect(h1()).toHaveTextContent('7 pendentes')
  })
})
