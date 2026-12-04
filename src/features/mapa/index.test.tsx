import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { CURRICULO } from '@/data/curriculo'
import { criarEstadoExemplo } from '@/data/seed'
import { infoVazia } from '@/domain/selectors'
import type { AppState } from '@/domain/types'
import { CHAVE_PREFS, StoreProvider, STORAGE_KEY } from '@/store/store'
import { confirmar, toast } from '@/ui/feedback'
import { estadoComHistorico } from '@/features/curso/exemploHistorico'
import Mapa from '.'

vi.mock('@/ui/feedback', () => ({ confirmar: vi.fn(async () => true), confirmarExclusao: vi.fn(), toast: vi.fn(), sucesso: vi.fn(), aviso: vi.fn(), erro: vi.fn() }))

const renderMapa = (s: AppState = criarEstadoExemplo(), visao: 'fase' | 'area' = 'fase') =>
  render(<StoreProvider initial={{ ...s, prefs: { ...s.prefs, mapa: visao } }}><MemoryRouter><Mapa /></MemoryRouter></StoreProvider>)
const salvo = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!)
const prefs = () => JSON.parse(localStorage.getItem(CHAVE_PREFS)!)
const legenda = () => screen.getByRole('list', { name: 'Legenda' })
const painel = () => screen.getByRole('region', { name: 'Detalhes da matéria' })
const cartao = (nome: string | RegExp) => screen.getByRole('button', { name: nome })
/** Chama o "Desfazer" do último toast. */
const desfazer = () => vi.mocked(toast).mock.lastCall![1]!.acao!.aoClicar()

beforeEach(() => vi.clearAllMocks())

describe('Mapa — visão por fase', () => {
  it('seleção inicial, relações no nome acessível, navegação pelo painel, marcar com Desfazer', async () => {
    renderMapa()
    for (const t of ['Cursei21', 'Cursando3', 'Pode cursar16', 'Ainda não pode14']) expect(legenda()).toHaveTextContent(t)

    expect(within(painel()).getByRole('heading', { level: 2 })).toHaveTextContent('TEG · Teoria dos Grafos')
    expect(painel()).toHaveTextContent('TEG0002 · 4ª fase · 4 créditos')
    expect(painel()).toHaveTextContent('3 matérias antes desta, todas cursadas.')
    expect(within(painel()).getByText('Pode cursar')).toBeInTheDocument()
    const teg = cartao('TEG · Teoria dos Grafos — Pode cursar')
    expect(teg).toHaveAttribute('aria-current', 'true')
    expect(teg.querySelector('svg')).toHaveAttribute('aria-hidden', 'true') // glifo em SVG
    // relação com a selecionada no nome acessível (C7) e no realce; indireta fica atenuada pela cor
    expect(cartao('EDA I · Estrutura de Dados I — Cursei, pré-requisito de TEG')).toHaveClass('mapa-rel-pre')
    expect(cartao('CAL · Complexidade de Algoritmos — Ainda não pode, liberada por TEG')).toHaveClass('mapa-rel-dep')
    expect(cartao('LPG · Linguagem de Programação — Cursei')).toHaveClass('mapa-rel-dim')

    await userEvent.click(cartao(/^TCC I · /))
    expect(painel()).toHaveTextContent('Falta: MEP · Precisa de 120 créditos (você tem 84)')
    await userEvent.click(within(painel()).getByRole('button', { name: /^MEP · / }))
    const titulo = within(painel()).getByRole('heading', { level: 2 })
    expect(titulo).toHaveTextContent('MEP · Metodologia da Pesquisa')
    expect(titulo).toHaveFocus()

    await userEvent.click(within(painel()).getByRole('button', { name: 'Cursei' }))
    expect(within(painel()).getByRole('button', { name: 'Cursei' })).toHaveAttribute('aria-pressed', 'true')
    expect(legenda()).toHaveTextContent('Cursei22')
    expect(salvo().status.MEP).toBe('done')
    expect(confirmar).not.toHaveBeenCalled() // pode cursar → cursei: sem pergunta
    expect(toast).toHaveBeenCalledWith('MEP marcada como Cursei', { acao: { rotulo: 'Desfazer', aoClicar: expect.any(Function) } })
    await userEvent.click(within(painel()).getByRole('button', { name: /^TCC I · / }))
    expect(painel()).toHaveTextContent('Precisa de 120 créditos (você tem 88)')

    desfazer()
    await waitFor(() => expect(salvo().status.MEP).toBe('none'))
    expect(legenda()).toHaveTextContent('Cursei21')
  })

  it('teclado: a grade é uma parada de Tab, setas andam, Enter seleciona, Tab seguinte já está no painel (C8)', async () => {
    renderMapa()
    const user = userEvent.setup()
    const grade = screen.getByRole('region', { name: 'Matérias por fase' })
    const tabulaveis = within(grade).getAllByRole('button').filter((b) => b.tabIndex === 0)
    expect(tabulaveis).toEqual([cartao(/^TEG · /)])

    cartao(/^TEG · /).focus()
    await user.keyboard('{ArrowLeft}')
    expect(cartao(/^POO · /)).toHaveFocus() // 3ª fase, mesma linha
    await user.keyboard('{ArrowUp}')
    expect(cartao(/^EST · /)).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(within(painel()).getByRole('heading', { level: 2 })).toHaveTextContent('EST · Probabilidade e Estatística')
    expect(cartao(/^EST · /)).toHaveAttribute('tabindex', '0')
    await user.tab()
    expect(within(painel()).getByRole('button', { name: 'Cursei' })).toHaveFocus()
  })

  it('mostra o histórico da matéria e o nome dado à optativa', async () => {
    const s = estadoComHistorico()
    s.status.OP1 = 'doing'
    renderMapa(s)
    await userEvent.click(cartao(/^LFA · /))
    expect(painel()).toHaveTextContent('Cursei em 2026/1 · 7,8 · aprovado')
    expect(painel()).toHaveTextContent('Antes: Cursei em 2025/2 · 4,2 · reprovado')

    await userEvent.click(cartao(/^OP I · /))
    expect(within(painel()).getByRole('link', { name: 'Dar nome a esta optativa' })).toHaveAttribute('href', '/disciplinas/OP1')
  })

  it('optativa com nome: aparece no título e no nome do cartão; o link de dar nome some', async () => {
    const s = criarEstadoExemplo()
    s.status.OP1 = 'doing'
    s.disciplinas.OP1 = { ...infoVazia(), nome: 'Computação Quântica' }
    renderMapa(s)
    await userEvent.click(cartao('OP I · Computação Quântica — Cursando'))
    expect(within(painel()).getByRole('heading', { level: 2 })).toHaveTextContent('OP I · Computação Quântica')
    expect(within(painel()).queryByRole('link', { name: 'Dar nome a esta optativa' })).toBeNull()
  })
})

describe('Mapa — marcar com consequência (M1–M3)', () => {
  it('tirar de "Cursando" com dados pede confirmação com contagem e sigla; recusar mantém; Desfazer volta', async () => {
    renderMapa()
    await userEvent.click(cartao(/^MFO · /))
    expect(within(painel()).getByRole('link', { name: 'encerre o semestre em Ajustes' })).toHaveAttribute('href', '/ajustes')
    vi.mocked(confirmar).mockResolvedValueOnce(false)
    await userEvent.click(within(painel()).getByRole('button', { name: 'Cursei' }))
    expect(confirmar).toHaveBeenCalledWith('Tirar MFO de "Cursando"?', expect.stringContaining('2 aulas, 2 entregas e 4 avaliações'), 'Marcar como Cursei')
    expect(salvo()).toBeNull()
    expect(toast).not.toHaveBeenCalled()

    await userEvent.click(within(painel()).getByRole('button', { name: 'Cursei' }))
    await waitFor(() => expect(salvo().status.MFO).toBe('done'))
    expect(toast).toHaveBeenCalledWith('MFO marcada como Cursei', expect.anything())
    desfazer()
    await waitFor(() => expect(salvo().status.MFO).toBe('doing'))
  })

  it('"Cursando" numa que ainda não pode: aviso brando e "Marcar mesmo assim"', async () => {
    renderMapa()
    await userEvent.click(cartao(/^TCC I · /))
    vi.mocked(confirmar).mockResolvedValueOnce(true)
    await userEvent.click(within(painel()).getByRole('button', { name: 'Cursando' }))
    expect(confirmar).toHaveBeenCalledWith('TCC I ainda não pode ser cursada', expect.stringContaining('Falta: MEP'), 'Marcar mesmo assim')
    await waitFor(() => expect(salvo().status.TCC1).toBe('doing'))
  })
})

describe('Mapa — simulação (M4)', () => {
  it('considera as cursando como concluídas sem alterar os dados e deixa claro que é simulação', async () => {
    const s = criarEstadoExemplo()
    s.status.EDA1 = 'doing'
    renderMapa(s)
    expect(cartao(/^TEG · .*Ainda não pode/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('switch', { name: 'Considerar as que estou cursando como concluídas' }))
    const aviso = screen.getByRole('status')
    expect(aviso).toHaveTextContent('Simulação.')
    expect(aviso).toHaveTextContent('contam como cursadas; seus dados não mudam.')
    expect(aviso).toHaveTextContent(/Passam a poder cursar: .*TEG/)
    expect(legenda()).toHaveTextContent('Cursando0')
    expect(cartao(/^TEG · .*Pode cursar/)).toBeInTheDocument()
    expect(within(painel()).getByText('Pode cursar (simulação)')).toBeInTheDocument()
    // marcar continua sobre o dado real
    expect(within(painel()).getByRole('button', { name: 'Não cursei' })).toHaveAttribute('aria-pressed', 'true')
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()

    await userEvent.click(screen.getByRole('switch'))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(cartao(/^TEG · .*Ainda não pode/)).toBeInTheDocument()
  })

  it('sem nada cursando, o alternador nem aparece', () => {
    const s = criarEstadoExemplo()
    for (const id of ['MFO', 'COM', 'EDA2']) s.status[id] = 'none'
    renderMapa(s)
    expect(screen.queryByRole('switch')).toBeNull()
  })
})

describe('Mapa — visão por área', () => {
  it('alterna e persiste a visão, mostra só a trilha, liga/desliga as outras ligações e compartilha a seleção', async () => {
    renderMapa()
    await userEvent.click(screen.getByRole('button', { name: 'Por área' }))
    expect(prefs().mapa).toBe('area')

    const area = screen.getByRole('region', { name: 'Matérias por área e fase' })
    expect(within(area).getAllByRole('button')).toHaveLength(CURRICULO.length)
    // área e fase no nome acessível do nó (os rótulos visuais ficam escondidos do leitor de tela)
    expect(within(area).getByRole('button', { name: 'AGT · Algoritmos — Cursei, pré-requisito de TEG (Programação e dados, 1ª fase)' })).toHaveClass('mapa-rel-pre')
    expect(painel()).toHaveTextContent('3 matérias antes desta, todas cursadas.')
    expect(within(painel()).getByText('Requer')).toBeInTheDocument()

    const svg = area.querySelector('svg')!
    expect(svg.querySelectorAll('.mapa-aresta--trilha')).toHaveLength(3)
    expect(svg.querySelectorAll('.mapa-aresta--libera')).toHaveLength(3)
    const bd2 = within(area).getByRole('button', { name: /^BAN II · / })
    expect(bd2).toHaveClass('mapa-rel-dim')
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar todas as ligações' }))
    expect(svg.querySelectorAll('g')).toHaveLength(CURRICULO.reduce((a, c) => a + c.preReqs.length, 0))
    expect(bd2).not.toHaveClass('mapa-rel-dim')
    await userEvent.click(screen.getByRole('button', { name: 'Esconder as outras ligações' }))
    expect(svg.querySelectorAll('g')).toHaveLength(6)

    await userEvent.click(within(area).getByRole('button', { name: /^CAL · / }))
    expect(painel()).toHaveTextContent('Ainda falta TEG (3 de 4 feitas).')
    await userEvent.click(within(painel()).getByRole('button', { name: 'TEG · Teoria dos Grafos — Pode cursar' }))
    expect(within(painel()).getByRole('heading', { level: 2 })).toHaveFocus()
    await userEvent.click(within(painel()).getByRole('button', { name: 'Cursando' }))
    expect(legenda()).toHaveTextContent('Cursando4')

    // setas também no diagrama
    const user = userEvent.setup()
    within(area).getByRole('button', { name: /^TEG · / }).focus()
    await user.keyboard('{ArrowRight}')
    expect(within(area).getByRole('button', { name: /^CAL · / })).toHaveFocus()

    await userEvent.click(screen.getByRole('button', { name: 'Por fase' }))
    expect(within(painel()).getByRole('heading', { level: 2 })).toHaveTextContent('TEG · Teoria dos Grafos')
  })
})

describe('Mapa — celular: detalhe em folha inferior', () => {
  const real = window.matchMedia
  beforeAll(() => {
    window.matchMedia = ((media: string) => ({ matches: media === '(max-width: 899px)', media, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
  })
  afterAll(() => { window.matchMedia = real })

  it('sem painel na página; tocar abre a folha com o detalhe e Marcar no rodapé; Fechar fecha', async () => {
    renderMapa(estadoComHistorico())
    expect(screen.queryByRole('region', { name: 'Detalhes da matéria' })).toBeNull()
    await userEvent.click(cartao(/^LFA · /))
    const folha = screen.getByRole('dialog', { name: 'LFA · Linguagens Formais e Autômatos' })
    expect(folha).toHaveTextContent('Cursei em 2026/1 · 7,8 · aprovado')
    await userEvent.click(within(folha).getByRole('button', { name: /^COM · / })) // navega dentro da folha
    expect(screen.getByRole('dialog', { name: 'COM · Compiladores' })).toBeInTheDocument()
    await userEvent.click(within(folha).getByRole('button', { name: 'Não cursei' }))
    await waitFor(() => expect(salvo().status.COM).toBe('none'))
    await userEvent.click(within(folha).getByRole('button', { name: 'Fechar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })
})
