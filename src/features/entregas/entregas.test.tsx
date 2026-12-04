import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { criarEstadoExemplo } from '@/data/seed'
import type { AppState, Entrega } from '@/domain/types'
import { CHAVE_PREFS, StoreProvider, STORAGE_KEY } from '@/store/store'
import { confirmarExclusao, sucesso, toast } from '@/ui/feedback'
import Page from '.'

vi.mock('@/ui/feedback', () => ({ confirmarExclusao: vi.fn(), confirmar: vi.fn(), sucesso: vi.fn(), aviso: vi.fn(), erro: vi.fn(), toast: vi.fn() }))

beforeEach(() => {
  vi.clearAllMocks()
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
const titulos = (nome: string) => [...col(nome).querySelectorAll('.ent-card-titulo')].map((t) => t.textContent)
const dialogo = (nome: string) => screen.getByRole('dialog', { name: nome })
const fechado = (nome: string) => waitFor(() => expect(screen.queryByRole('dialog', { name: nome })).toBeNull())
/** Último toast: mensagem e o "Desfazer". */
const ultimoToast = () => {
  const [msg, op] = vi.mocked(toast).mock.lastCall!
  return { msg, desfazer: () => act(() => op!.acao!.aoClicar()) }
}
const entregue = (id: string, data: string): Entrega =>
  ({ id, titulo: `Antiga ${id}`, materiaId: 'MFO', tipo: 'Lista', data, hora: '', valeNota: false, avaliacaoId: null, observacao: '', entregue: true })

describe('Entregas · quadro', () => {
  it('cabeçalho, colunas por prazo, faixa de atrasadas e cartão com nome acessível completo', () => {
    montar()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Entregas e provas')
    expect(screen.getByText('6 pendentes · 1 atrasada')).toBeInTheDocument()
    expect(screen.getByText('2026/2 · quadro')).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['A fazer 6', 'Em andamento 0', 'Entregue 1'])
    expect(titulos('A fazer')).toEqual(['Lista 5', 'Lista 6', 'Prova 2', 'Trabalho 2', 'Prova 2', 'Prova 2'])
    expect(within(col('A fazer')).getByText('1 atrasada')).toHaveClass('ent-faixa')
    expect(within(col('Em andamento')).getByText('Nada em andamento.')).toBeInTheDocument()

    const nomes = within(col('A fazer')).getAllByRole('button', { name: /^(Lista|Prova|Trabalho) \d · / }).map((b) => b.getAttribute('aria-label'))
    expect(nomes[0]).toBe('Lista 5 · EDA II, Lista, atrasada há 2 dias, Seg 30/11 · 23:59 · parte de Listas (20%)')
    expect(nomes[2]).toBe('Prova 2 · MFO, Prova, em 2 dias, Sex 04/12 · 08:00 · vale 30%')
    expect(new Set(nomes).size).toBe(6) // três "Prova 2" distinguidas pela matéria
  })

  it('concluir pelo círculo com Desfazer; avançar para Em andamento pelo botão do cartão', async () => {
    const user = montar()
    await user.click(screen.getByRole('button', { name: 'Concluir Lista 6 · EDA II' }))
    expect(titulos('Entregue')).toEqual(['Lista 6', 'Lista 5'])
    const t = ultimoToast()
    expect(t.msg).toBe('“Lista 6 · EDA II” concluída.')
    t.desfazer()
    expect(titulos('Entregue')).toEqual(['Lista 5'])
    expect(salvo().entregas.find((e) => e.id === 'e2')!.entregue).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Mover Trabalho 2 · COM para Em andamento' }))
    expect(titulos('Em andamento')).toEqual(['Trabalho 2'])
    expect(sucesso).toHaveBeenCalledWith('“Trabalho 2 · COM” em Em andamento.')
    await user.click(screen.getByRole('button', { name: 'Reabrir Lista 5 · MFO' }))
    expect(titulos('A fazer')).toContain('Lista 5')
    expect(screen.getByText('Nada entregue ainda.')).toBeInTheDocument()
  })

  it('arrastar e soltar entre colunas', () => {
    montar()
    const lista6 = screen.getByRole('button', { name: /^Lista 6 · EDA II/ }).closest('li')!
    const dt = { data: {} as Record<string, string>, setData(k: string, v: string) { this.data[k] = v }, getData(k: string) { return this.data[k] ?? '' }, effectAllowed: '' }
    fireEvent.dragStart(lista6, { dataTransfer: dt })
    fireEvent.dragOver(col('Em andamento'), { dataTransfer: dt })
    expect(col('Em andamento')).toHaveClass('ent-col--alvo')
    fireEvent.drop(col('Em andamento'), { dataTransfer: dt })
    expect(titulos('Em andamento')).toEqual(['Lista 6'])
    expect(salvo().entregas.find((e) => e.id === 'e2')).toMatchObject({ etapa: 'fazendo', entregue: false })
  })

  it('prova passada aguarda nota (não atrasada) e "Lançar nota" leva à matéria em Notas', () => {
    montar((s) => { s.entregas.find((e) => e.id === 'e3')!.data = '2026-12-01' })
    expect(screen.getByText('6 pendentes · 1 atrasada · 1 aguardando nota')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Prova 2 · MFO, Prova, aguardando nota, Ter 01\/12/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Lançar nota de Prova 2 · MFO' })).toHaveAttribute('href', '#/notas?m=MFO')
    expect(within(col('A fazer')).getByText('1 atrasada')).toBeInTheDocument()
  })

  it('Entregue mostra as 5 mais recentes e "Ver todas (N)"', async () => {
    const user = montar((s) => { s.entregas.push(...['10', '11', '12', '13', '14', '15'].map((d) => entregue(`x${d}`, `2026-11-${d}`))) })
    expect(titulos('Entregue')).toEqual(['Lista 5', 'Antiga x15', 'Antiga x14', 'Antiga x13', 'Antiga x12'])
    const ver = screen.getByRole('button', { name: 'Ver todas (7)' })
    await user.click(ver)
    expect(titulos('Entregue')).toHaveLength(7)
    expect(screen.getByRole('button', { name: 'Mostrar só as 5 mais recentes' })).toHaveAttribute('aria-expanded', 'true')
  })

  it('criação rápida no pé da coluna: erro junto do campo, prazo padrão daqui a 7 dias', async () => {
    const user = montar()
    await user.click(screen.getByRole('button', { name: 'Adicionar entrega em Em andamento' }))
    const coluna = within(col('Em andamento'))
    await user.click(coluna.getByRole('button', { name: 'Adicionar entrega' }))
    const titulo = coluna.getByRole('textbox', { name: 'Título da entrega' })
    expect(titulo).toHaveAccessibleDescription('Informe o título.')
    expect(titulo).toHaveFocus()
    expect(coluna.getByLabelText('Prazo da entrega')).toHaveValue('2026-12-09')
    await user.type(titulo, 'Lista 9{Enter}')
    expect(titulos('Em andamento')).toEqual(['Lista 9'])
    expect(salvo().entregas.at(-1)).toMatchObject({ titulo: 'Lista 9', tipo: 'Lista', data: '2026-12-09', hora: '23:59', etapa: 'fazendo' })
    expect(titulo).toHaveValue('') // segue aberta para a próxima
    await user.click(coluna.getByRole('button', { name: 'Fechar criação rápida' }))
    expect(coluna.queryByRole('textbox')).toBeNull()
  })
})

describe('Entregas · diálogo', () => {
  it('nova: padrões, validação no salvar, "Nova avaliação…" pede nome e peso e cria em Notas', async () => {
    const user = montar()
    await user.click(screen.getByRole('button', { name: 'Nova entrega' }))
    const d = within(dialogo('Nova entrega'))
    expect(d.getByRole('textbox', { name: 'Título' })).toHaveFocus()
    expect(d.getByRole('radio', { name: 'Lista' })).toBeChecked()
    expect(d.getByLabelText('Data')).toHaveValue('2026-12-09')
    expect(d.getByLabelText('Hora')).toHaveValue('23:59')
    expect(d.queryByRole('button', { name: 'Excluir' })).toBeNull()

    await user.click(d.getByRole('button', { name: 'Salvar entrega' }))
    expect(d.getByRole('textbox', { name: 'Título' })).toHaveAccessibleDescription('Informe o título.')
    expect(d.getByRole('textbox', { name: 'Título' })).toHaveFocus()

    await user.type(d.getByRole('textbox', { name: 'Título' }), 'Seminário 1')
    await user.selectOptions(d.getByRole('combobox', { name: 'Matéria' }), 'COM')
    await user.click(d.getByRole('radio', { name: 'Trabalho' }))
    await user.click(d.getByRole('checkbox', { name: 'Vale nota' }))
    expect(d.getByRole('combobox', { name: 'Avaliação em Notas' })).toHaveValue('__nova__') // Trabalho 2 de COM já é da e4
    await user.click(d.getByRole('button', { name: 'Salvar entrega' }))
    expect(d.getByRole('textbox', { name: 'Nome da avaliação' })).toHaveAccessibleDescription('Informe o nome da nova avaliação.')
    expect(d.getByRole('textbox', { name: 'Peso (%)' })).toHaveAccessibleDescription('Informe o peso, de 1 a 100%.')
    await user.type(d.getByRole('textbox', { name: 'Nome da avaliação' }), 'Seminário')
    await user.type(d.getByRole('textbox', { name: 'Peso (%)' }), '10')
    await user.click(d.getByRole('button', { name: 'Salvar entrega' }))

    await fechado('Nova entrega')
    const s = salvo()
    const nova = s.notas.COM.at(-1)!
    expect(nova).toMatchObject({ nome: 'Seminário', peso: 10, nota: null })
    expect(s.entregas.at(-1)).toMatchObject({ titulo: 'Seminário 1', materiaId: 'COM', tipo: 'Trabalho', valeNota: true, avaliacaoId: nova.id })
    expect(sucesso).toHaveBeenCalledWith('“Seminário 1 · COM” criada.')
  })

  it('Estudo esconde "Vale nota"; matéria do filtro ativo vira o padrão; Cancelar não salva', async () => {
    const user = montar()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filtrar por matéria' }), 'EDA2')
    await user.click(screen.getByRole('button', { name: 'Nova entrega' }))
    const d = within(dialogo('Nova entrega'))
    expect(d.getByRole('combobox', { name: 'Matéria' })).toHaveValue('EDA2')
    await user.click(d.getByRole('radio', { name: 'Estudo' }))
    expect(d.queryByRole('checkbox', { name: 'Vale nota' })).toBeNull()
    expect(d.getByText(/Estudo não vale nota/)).toBeInTheDocument()
    await user.type(d.getByRole('textbox', { name: 'Título' }), 'Revisar árvores')
    await user.click(d.getByRole('button', { name: 'Cancelar' }))
    await fechado('Nova entrega')
    expect(salvo()?.entregas.length ?? 7).toBe(7)
  })

  it('editar: situação no topo, Mover para imediato, salvar avisa e mantém a coluna', async () => {
    const user = montar()
    await user.click(screen.getByRole('button', { name: /^Lista 6 · EDA II/ }))
    const d = within(dialogo('Editar entrega'))
    const sit = within(d.getByRole('region', { name: 'Situação' }))
    expect(sit.getByText('amanhã')).toBeInTheDocument()
    expect(sit.getByText('Qui 03/12 · 23:59 · parte de Listas (20%)')).toBeInTheDocument()
    await user.click(within(sit.getByRole('group', { name: 'Mover para' })).getByRole('button', { name: 'Em andamento' }))
    expect(within(sit.getByRole('group', { name: 'Mover para' })).getByRole('button', { name: 'Em andamento' })).toHaveAttribute('aria-pressed', 'true')
    expect(titulos('Em andamento')).toEqual(['Lista 6'])

    const titulo = d.getByRole('textbox', { name: 'Título' })
    await user.clear(titulo)
    await user.type(titulo, 'Lista 6 (árvores)')
    await user.click(d.getByRole('button', { name: 'Salvar entrega' }))
    await fechado('Editar entrega')
    expect(sucesso).toHaveBeenLastCalledWith('“Lista 6 (árvores) · EDA II” atualizada.')
    expect(salvo().entregas.find((e) => e.id === 'e2')).toMatchObject({ titulo: 'Lista 6 (árvores)', etapa: 'fazendo', avaliacaoId: 'eda2-listas' })
  })

  it('"Concluir" no diálogo salva, conclui e oferece Desfazer', async () => {
    const user = montar()
    await user.click(screen.getByRole('button', { name: /^Trabalho 2 · COM/ }))
    await user.click(within(dialogo('Editar entrega')).getByRole('button', { name: 'Concluir' }))
    await fechado('Editar entrega')
    expect(titulos('Entregue')).toEqual(['Trabalho 2', 'Lista 5'])
    expect(ultimoToast().msg).toBe('“Trabalho 2 · COM” concluída.')
    ultimoToast().desfazer()
    expect(titulos('Entregue')).toEqual(['Lista 5'])
  })

  it('Excluir só depois de confirmar; Desfazer devolve a entrega e Notas não muda', async () => {
    const user = montar()
    vi.mocked(confirmarExclusao).mockResolvedValueOnce(false)
    await user.click(screen.getByRole('button', { name: /^Prova 2 · MFO/ }))
    await user.click(within(dialogo('Editar entrega')).getByRole('button', { name: 'Excluir' }))
    expect(confirmarExclusao).toHaveBeenCalledWith('Excluir “Prova 2 · MFO”?', expect.stringContaining('A avaliação e a nota em Notas continuam.'))
    expect(dialogo('Editar entrega')).toBeInTheDocument()

    vi.mocked(confirmarExclusao).mockResolvedValueOnce(true)
    await user.click(within(dialogo('Editar entrega')).getByRole('button', { name: 'Excluir' }))
    await fechado('Editar entrega')
    expect(screen.queryByRole('button', { name: /^Prova 2 · MFO/ })).toBeNull()
    expect(salvo().notas.MFO).toHaveLength(4)
    expect(ultimoToast().msg).toBe('“Prova 2 · MFO” excluída.')
    ultimoToast().desfazer()
    expect(screen.getByRole('button', { name: /^Prova 2 · MFO/ })).toBeInTheDocument()
    expect(salvo().entregas.find((e) => e.id === 'e3')).toEqual(criarEstadoExemplo().entregas.find((e) => e.id === 'e3'))
  })
})

describe('Entregas · calendário', () => {
  it('mês com chips (estado em texto), hoje, painel de atrasadas e próximos 7 dias; filtros valem nas duas visões', async () => {
    const user = montar()
    await user.click(screen.getByRole('button', { name: 'Provas' }))
    await user.click(screen.getByRole('button', { name: 'Calendário' }))
    expect(prefs().entregas).toBe('calendario')
    expect(screen.getByText('2026/2 · calendário')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Provas' })).toHaveAttribute('aria-pressed', 'true')
    const cal = within(screen.getByRole('region', { name: /^Calendário de dezembro/ }))
    expect(cal.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
      'Prova 2 · MFO, Prova, Sex 04/12 · 08:00', 'Prova 2 · EDA II, Prova, Qui 10/12 · 19:00', 'Prova 2 · COM, Prova, Seg 14/12 · 13:00',
    ])
    expect(document.querySelector('td[aria-current="date"]')).toHaveTextContent('2, hoje')

    await user.click(screen.getByRole('button', { name: 'Todos' }))
    const lado = within(screen.getByRole('complementary', { name: 'Atrasadas e próximos 7 dias' }))
    expect(lado.getByRole('heading', { name: 'Atrasadas 1' })).toBeInTheDocument()
    expect(lado.getByRole('heading', { name: 'Próximos 7 dias 3' })).toBeInTheDocument()
    expect(lado.getAllByRole('button', { name: /^(Concluir|Reabrir) / })).toHaveLength(4)
    expect(screen.getByRole('button', { name: 'Lista 5 · EDA II, Lista, atrasada há 2 dias, Seg 30/11 · 23:59' })).toHaveTextContent('atrasada')

    await user.click(lado.getByRole('button', { name: 'Concluir Lista 6 · EDA II' }))
    expect(lado.getByRole('heading', { name: 'Próximos 7 dias 2' })).toBeInTheDocument()
  })

  it('navega meses e volta com Hoje; dia vazio cria entrega com aquela data; chip abre o diálogo', async () => {
    const user = montar((s) => { s.prefs.entregas = 'calendario' })
    await user.click(screen.getByRole('button', { name: 'Próximo mês' }))
    expect(screen.getByRole('region', { name: /^Calendário de janeiro/ })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Hoje' }))
    expect(screen.getByRole('region', { name: /^Calendário de dezembro/ })).toBeInTheDocument()

    await user.click(screen.getByTitle('Nova entrega em Ter 15/12'))
    expect(within(dialogo('Nova entrega')).getByLabelText('Data')).toHaveValue('2026-12-15')
    await user.click(within(dialogo('Nova entrega')).getByRole('button', { name: 'Cancelar' }))
    await fechado('Nova entrega')

    await user.click(screen.getByRole('button', { name: /^Trabalho 2 · COM, Trabalho/ }))
    expect(within(dialogo('Editar entrega')).getByRole('textbox', { name: 'Título' })).toHaveValue('Trabalho 2')
  })
})

describe('Entregas · estados vazios', () => {
  it('sem matérias cursando aponta para o Curso', () => {
    montar((s) => { for (const k of Object.keys(s.status)) if (s.status[k] === 'doing') s.status[k] = 'none' })
    expect(screen.getByText('Escolha as matérias do semestre')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Escolher matérias' })).toHaveAttribute('href', '#/curso')
    expect(screen.queryByRole('button', { name: 'Nova entrega' })).toBeNull()
  })

  it('sem entregas: frase e "Nova entrega", sem barra de filtros', () => {
    montar((s) => { s.entregas = [] })
    expect(screen.getByText('Nenhuma entrega ainda')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Nova entrega' })).toHaveLength(2)
    expect(screen.queryByRole('combobox', { name: 'Filtrar por matéria' })).toBeNull()
  })

  it('filtro sem resultado oferece "Limpar filtros"', async () => {
    const user = montar()
    await user.click(screen.getByRole('button', { name: 'Estudo' }))
    expect(screen.getByText('Nenhuma entrega com esse filtro')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    expect(titulos('A fazer')).toHaveLength(6)
    expect(screen.getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'true')
  })
})
