import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CURRICULO } from '@/data/curriculo'
import { criarEstadoExemplo } from '@/data/seed'
import { CHAVE_PREFS, StoreProvider, STORAGE_KEY } from '@/store/store'
import { confirmar } from '@/ui/feedback'
import Page from '.'

vi.mock('@/ui/feedback', () => ({ confirmar: vi.fn(async () => true), confirmarExclusao: vi.fn(), sucesso: vi.fn(), aviso: vi.fn(), erro: vi.fn() }))

const renderPage = (visao: 'fase' | 'area' = 'fase') => {
  const s = criarEstadoExemplo()
  render(<StoreProvider initial={{ ...s, prefs: { ...s.prefs, mapa: visao } }}><Page /></StoreProvider>)
}
const salvo = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!)
const prefs = () => JSON.parse(localStorage.getItem(CHAVE_PREFS)!)
const legenda = () => screen.getByRole('group', { name: 'Legenda' })

describe('Mapa — visão por fase (A)', () => {
  it('seleção inicial, motivos, navegação pelo painel e marcar recalculam tudo', async () => {
    renderPage()
    expect(screen.getByRole('heading', { level: 1, name: 'Mapa de matérias' })).toBeInTheDocument()
    expect(screen.getByText('84 de 214')).toBeInTheDocument()
    for (const t of ['✓Cursei · 21', '◐Cursando · 3', '○Pode cursar · 16', '✕Ainda não pode · 14']) expect(legenda()).toHaveTextContent(t)

    const painel = screen.getByRole('complementary', { name: 'Detalhes da matéria' })
    expect(within(painel).getByRole('heading', { level: 2 })).toHaveTextContent('Teoria dos Grafos')
    expect(painel).toHaveTextContent('TEG0002 · 4ª fase · 4 créditos')
    expect(within(painel).getByText('Pode cursar')).toBeInTheDocument()
    const teg = screen.getByRole('button', { name: 'Teoria dos Grafos — Pode cursar' })
    expect(teg).toHaveAttribute('aria-current', 'true')
    expect(within(teg).getByText('○')).toHaveAttribute('aria-hidden', 'true')
    // realce direto: EDA I é pré-requisito, LPG (indireto) fica atenuada
    expect(screen.getByRole('button', { name: 'Estrutura de Dados I — Cursei' })).toHaveClass('mapa-rel-pre')
    expect(screen.getByRole('button', { name: 'Linguagem de Programação — Cursei' })).toHaveClass('mapa-rel-dim')
    expect(screen.getByRole('button', { name: 'Complexidade de Algoritmos — Ainda não pode' })).toHaveClass('mapa-rel-dep')

    await userEvent.click(screen.getByRole('button', { name: 'Trabalho de Conclusão I — Ainda não pode' }))
    expect(painel).toHaveTextContent('Falta: MEP · Precisa de 120 créditos (você tem 84)')
    expect(within(painel).getByRole('button', { name: /TCC II/ })).toBeInTheDocument()

    await userEvent.click(within(painel).getByRole('button', { name: /MEP/ }))
    const titulo = within(painel).getByRole('heading', { level: 2 })
    expect(titulo).toHaveTextContent('Metodologia da Pesquisa')
    expect(titulo).toHaveFocus()

    await userEvent.click(within(painel).getByRole('button', { name: 'Cursei' }))
    expect(within(painel).getByRole('button', { name: 'Cursei' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('88 de 214')).toBeInTheDocument()
    expect(legenda()).toHaveTextContent('Cursei · 22')
    expect(screen.getByRole('button', { name: 'Metodologia da Pesquisa — Cursei' })).toBeInTheDocument()
    expect(salvo().status.MEP).toBe('done')
    // TCC I agora só depende dos créditos
    await userEvent.click(within(painel).getByRole('button', { name: /TCC I/ }))
    expect(painel).toHaveTextContent('Precisa de 120 créditos (você tem 88)')
    await userEvent.click(within(painel).getByRole('button', { name: /TCC II/ }))
    expect(within(painel).getByText('Não é pré-requisito de nenhuma')).toBeInTheDocument()
  })

  it('funciona só com teclado', async () => {
    renderPage()
    const user = userEvent.setup()
    screen.getByRole('button', { name: 'Programação Funcional — Cursei' }).focus()
    await user.keyboard('{Enter}')
    const painel = screen.getByRole('complementary', { name: 'Detalhes da matéria' })
    expect(within(painel).getByRole('heading', { level: 2 })).toHaveTextContent('Programação Funcional')
    await user.tab()
    expect(screen.getByRole('button', { name: 'Lógica Matemática — Cursei' })).toHaveFocus()
    await user.keyboard(' ')
    expect(within(painel).getByRole('heading', { level: 2 })).toHaveTextContent('Lógica Matemática')
  })
})

describe('Mapa — visão por área (B)', () => {
  it('alterna e persiste a visão, mostra só a trilha, liga/desliga as outras ligações e compartilha a seleção', async () => {
    renderPage()
    await userEvent.click(screen.getByRole('button', { name: 'Por área' }))
    expect(prefs().mapa).toBe('area')

    const area = screen.getByRole('region', { name: 'Matérias por área e fase' })
    expect(within(area).getAllByRole('button')).toHaveLength(CURRICULO.length)
    for (const faixa of ['Programação e dados', 'Matemática', 'Teoria da computação', 'Sistemas e hardware', 'Software e pesquisa', 'Extensão e optativas'])
      expect(within(area).getByText(faixa)).toBeInTheDocument()

    const sel = screen.getByRole('region', { name: 'Matéria selecionada' })
    expect(within(sel).getByRole('heading', { level: 2 })).toHaveTextContent('TEG · Teoria dos Grafos')
    expect(sel).toHaveTextContent('3 matérias antes desta, todas cursadas.')
    expect(legenda()).toHaveTextContent('Cursei · 21')

    // trilha transitiva (≠ visão A): LPG e AGT também realçadas; setas = 3 da trilha + 3 do que libera
    expect(within(area).getByRole('button', { name: 'Linguagem de Programação — Cursei' })).toHaveClass('mapa-rel-pre')
    expect(within(area).getByRole('button', { name: 'Algoritmos — Cursei' })).toHaveClass('mapa-rel-pre')
    const svg = area.querySelector('svg')!
    expect(svg.querySelectorAll('.mapa-aresta--trilha')).toHaveLength(3)
    expect(svg.querySelectorAll('.mapa-aresta--libera')).toHaveLength(3)
    expect(svg.querySelectorAll('polygon')).toHaveLength(6)
    const bd2 = within(area).getByRole('button', { name: 'Banco de Dados II — Pode cursar' })
    expect(bd2).toHaveClass('mapa-rel-dim')

    await userEvent.click(screen.getByRole('button', { name: 'Mostrar todas as ligações' }))
    const total = CURRICULO.reduce((a, c) => a + c.preReqs.length, 0)
    expect(svg.querySelectorAll('g')).toHaveLength(total)
    expect(bd2).not.toHaveClass('mapa-rel-dim')
    await userEvent.click(screen.getByRole('button', { name: 'Esconder as outras ligações' }))
    expect(svg.querySelectorAll('g')).toHaveLength(6)

    await userEvent.click(within(area).getByRole('button', { name: 'Complexidade de Algoritmos — Ainda não pode' }))
    expect(sel).toHaveTextContent('Ainda falta TEG (3 de 4 feitas).')
    expect(sel).toHaveTextContent('Falta: TEG')
    await userEvent.click(within(sel).getByRole('button', { name: 'TEG — Pode cursar' }))
    expect(within(sel).getByRole('heading', { level: 2 })).toHaveTextContent('TEG · Teoria dos Grafos')
    expect(within(sel).getByRole('heading', { level: 2 })).toHaveFocus()

    await userEvent.click(within(sel).getByRole('button', { name: 'Cursando' }))
    expect(legenda()).toHaveTextContent('Cursando · 4')
    expect(within(area).getByRole('button', { name: 'Teoria dos Grafos — Cursando' })).toHaveAttribute('aria-current', 'true')

    await userEvent.click(screen.getByRole('button', { name: 'Por fase' }))
    const painel = screen.getByRole('complementary', { name: 'Detalhes da matéria' })
    expect(within(painel).getByRole('heading', { level: 2 })).toHaveTextContent('Teoria dos Grafos')
    expect(painel.querySelector('.pill')).toHaveTextContent('Cursando')
  })

  it('optativa: sem trilha, motivo da escolha e "Nada" a liberar', async () => {
    renderPage('area')
    await userEvent.click(screen.getByRole('button', { name: 'Optativa I — Ainda não pode' }))
    const sel = screen.getByRole('region', { name: 'Matéria selecionada' })
    expect(sel).toHaveTextContent('Sem pré-requisitos: dá para cursar a qualquer momento.')
    expect(sel).toHaveTextContent('Escolha qual optativa vai fazer')
    expect(within(sel).getByText('Nenhum')).toBeInTheDocument()
    expect(within(sel).getByText('Nada')).toBeInTheDocument()
  })
})

describe('Mapa — sair de "Cursando"', () => {
  it('pede confirmação quando a matéria tem aulas/entregas; recusar mantém o status', async () => {
    renderPage()
    await userEvent.click(screen.getByRole('button', { name: 'Métodos Formais — Cursando' }))
    const painel = screen.getByRole('complementary', { name: 'Detalhes da matéria' })
    vi.mocked(confirmar).mockResolvedValueOnce(false)
    await userEvent.click(within(painel).getByRole('button', { name: 'Cursei' }))
    expect(confirmar).toHaveBeenCalledWith('Tirar MFO de "Cursando"?', expect.stringContaining('2 aula(s), 2 entrega(s) e 4 avaliação(ões)'), 'Tirar de Cursando')
    expect(salvo()).toBeNull() // recusou: nada mudou
    await userEvent.click(within(painel).getByRole('button', { name: 'Cursei' }))
    await vi.waitFor(() => expect(salvo().status.MFO).toBe('done'))
  })

  it('matéria só com notas também pede confirmação, com a sigla no título', async () => {
    const s = criarEstadoExemplo()
    s.aulas = s.aulas.filter((a) => a.materiaId !== 'EDA2')
    s.entregas = s.entregas.filter((e) => e.materiaId !== 'EDA2')
    render(<StoreProvider initial={s}><Page /></StoreProvider>)
    await userEvent.click(screen.getByRole('button', { name: 'Estrutura de Dados II — Cursando' }))
    vi.mocked(confirmar).mockResolvedValueOnce(false)
    await userEvent.click(within(screen.getByRole('complementary', { name: 'Detalhes da matéria' })).getByRole('button', { name: 'Não cursei' }))
    expect(confirmar).toHaveBeenCalledWith('Tirar EDA II de "Cursando"?', expect.stringContaining('0 aula(s), 0 entrega(s) e 4 avaliação(ões)'), 'Tirar de Cursando')
    expect(salvo()).toBeNull()
  })
})
