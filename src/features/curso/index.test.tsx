import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { criarEstadoExemplo } from '@/data/seed'
import type { AppState } from '@/domain/types'
import { StoreProvider, STORAGE_KEY } from '@/store/store'
import { toast } from '@/ui/feedback'
import { estadoComHistorico } from './exemploHistorico'
import Curso from '.'

vi.mock('@/ui/feedback', () => ({ confirmar: vi.fn(async () => true), confirmarExclusao: vi.fn(), toast: vi.fn(), sucesso: vi.fn(), aviso: vi.fn(), erro: vi.fn() }))

function Onde() {
  const l = useLocation()
  return <output data-testid="onde">{l.pathname + l.search}</output>
}
const renderCurso = (s: AppState = criarEstadoExemplo(), url = '/curso') =>
  render(<StoreProvider initial={s}><MemoryRouter initialEntries={[url]}><Curso /><Onde /></MemoryRouter></StoreProvider>)
const salvo = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!)

beforeEach(() => vi.clearAllMocks())

describe('Curso — cabeçalho e abas', () => {
  it('Mapa por padrão; Histórico vai para ?aba=historico; setas trocam de aba', async () => {
    renderCurso()
    expect(screen.getByRole('heading', { level: 1, name: 'Mapa de matérias' })).toBeInTheDocument()
    expect(screen.getByText('84 de 214 créditos · 21 cursadas · 3 cursando')).toBeInTheDocument()
    const mapa = screen.getByRole('tab', { name: 'Mapa' }), hist = screen.getByRole('tab', { name: 'Histórico' })
    expect(mapa).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', mapa.id)

    await userEvent.click(hist)
    expect(screen.getByTestId('onde')).toHaveTextContent('/curso?aba=historico')
    expect(screen.getByRole('heading', { level: 1, name: 'Histórico' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Histórico' })).toHaveAttribute('aria-selected', 'true')

    const user = userEvent.setup()
    screen.getByRole('tab', { name: 'Histórico' }).focus()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('tab', { name: 'Mapa' })).toHaveFocus()
    expect(screen.getByTestId('onde')).toHaveTextContent(/^\/curso$/)
  })

  it('?aba=historico abre direto no Histórico (sobrevive a recarregar)', () => {
    renderCurso(estadoComHistorico(), '/curso?aba=historico')
    expect(screen.getByRole('tab', { name: 'Histórico' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('heading', { level: 2, name: '2026/1 · 12 de 12 créditos aprovados' })).toBeInTheDocument()
  })
})

describe('Curso — Histórico', () => {
  it('números do topo, média com/sem reprovações, tabela por semestre, detalhe da matéria, arquivar com Desfazer', async () => {
    renderCurso(estadoComHistorico(), '/curso?aba=historico')
    const painel = screen.getByRole('tabpanel')
    expect(painel).toHaveTextContent('84 de 214créditos concluídos')
    expect(painel).toHaveTextContent('7,80média ponderada por créditos')
    expect(painel).toHaveTextContent('2semestres cursados')
    await userEvent.click(screen.getByRole('switch', { name: 'Incluir reprovações' }))
    expect(painel).toHaveTextContent('7,08média ponderada por créditos')

    const sem = screen.getByRole('region', { name: '2026/1 · 12 de 12 créditos aprovados' })
    const linhas = within(sem).getAllByRole('row').slice(1)
    expect(linhas.map((r) => [...r.querySelectorAll('th, td')].map((c) => c.textContent?.trim()))).toEqual([
      ['BAN I Banco de Dados I · 4 créditos', '4', '8,5', 'Aprovado'],
      ['LFA Linguagens Formais e Autômatos · 4 créditos', '4', '7,8', 'Aprovado'],
      ['SOP Sistemas Operacionais · 4 créditos', '4', '6,9', 'Aprovado'],
    ])

    const lfa = within(sem).getByRole('button', { name: /^LFA/ })
    expect(lfa).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(lfa)
    expect(lfa).toHaveAttribute('aria-expanded', 'true')
    const det = document.getElementById(lfa.getAttribute('aria-controls')!)!
    expect(det).toHaveTextContent('Prova 140%7,5')
    expect(det).toHaveTextContent('Karina Girardi')
    expect(within(det).getByRole('link', { name: 'Moodle' })).toHaveAttribute('href', 'https://moodle.udesc.br/course/view.php?id=1')
    expect(within(det).getByRole('link', { name: 'karina@udesc.br' })).toHaveAttribute('href', 'mailto:karina@udesc.br')

    // arquivado começa recolhido, com a reprovação dentro
    const arquivados = screen.getByText('Semestres arquivados (1)').closest('details')!
    expect(arquivados).not.toHaveAttribute('open')
    expect(within(arquivados).getByText('Reprovado')).toBeInTheDocument()

    await userEvent.click(within(sem).getByRole('button', { name: 'Arquivar 2026/1' }))
    expect(salvo().historico.find((h: { rotulo: string }) => h.rotulo === '2026/1').arquivado).toBe(true)
    expect(screen.getByText('Semestres arquivados (2)')).toBeInTheDocument()
    expect(toast).toHaveBeenCalledWith('2026/1 arquivado', { acao: { rotulo: 'Desfazer', aoClicar: expect.any(Function) } })
    vi.mocked(toast).mock.lastCall![1]!.acao!.aoClicar()
    await waitFor(() => expect(screen.getByText('Semestres arquivados (1)')).toBeInTheDocument())

    await userEvent.click(screen.getByRole('button', { name: 'Desarquivar 2025/2' }))
    expect(screen.queryByText(/Semestres arquivados/)).toBeNull()
    const secoes = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(secoes).toEqual(['2026/1 · 12 de 12 créditos aprovados', '2025/2 · 4 de 8 créditos aprovados']) // mais recente primeiro

    expect(screen.getByText('Cursadas antes de usar o histórico (17) · 68 créditos')).toBeInTheDocument()
  })

  it('sem semestre encerrado: estado vazio com o caminho para Ajustes e as cursadas de antes', () => {
    renderCurso(criarEstadoExemplo(), '/curso?aba=historico')
    expect(screen.getByText('Seu histórico começa quando você encerrar o primeiro semestre.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Encerrar semestre em Ajustes' })).toHaveAttribute('href', '/ajustes')
    expect(screen.getByText('Cursadas antes de usar o histórico (21) · 84 créditos')).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
  })
})
