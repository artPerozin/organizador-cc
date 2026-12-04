import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { StoreProvider, STORAGE_KEY } from '@/store/store'
import { criarEstadoExemplo, criarEstadoVazio } from '@/data/seed'
import { atualizarDisciplina } from '@/domain/disciplinas'
import { infoDisciplina } from '@/domain/selectors'
import type { AppState } from '@/domain/types'
import { toast } from '@/ui/feedback'
import { ERRO_EMAIL, ERRO_URL } from './domain'
import Disciplinas from '.'

vi.mock('@/ui/feedback', () => ({ confirmarExclusao: vi.fn(), confirmar: vi.fn(), toast: vi.fn(), sucesso: vi.fn(), aviso: vi.fn(), erro: vi.fn() }))

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 2, 10, 6)) })
afterEach(() => { vi.useRealTimers(); vi.clearAllMocks() })

function Onde() {
  const l = useLocation()
  return <p data-testid="url">{l.pathname}</p>
}
const montar = (url = '/disciplinas', s: AppState = criarEstadoExemplo()) =>
  render(
    <StoreProvider initial={s}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/disciplinas" element={<Disciplinas />} />
          <Route path="/disciplinas/:id" element={<Disciplinas />} />
          <Route path="*" element={<p>outra tela</p>} />
        </Routes>
        <Onde />
      </MemoryRouter>
    </StoreProvider>,
  )
const url = () => screen.getByTestId('url').textContent
const salvo = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!) as AppState
const ultimoDesfazer = () => vi.mocked(toast).mock.calls.at(-1)![1]!.acao!.aoClicar
const secao = (nome: string) => within(screen.getByRole('region', { name: nome }))
const comOptativa = (): AppState => { const s = criarEstadoExemplo(); return { ...s, status: { ...s.status, OP1: 'doing' } } }

describe('Disciplinas — lista do semestre', () => {
  it('uma linha por matéria com professor, sala, faltas e links; clicar abre o detalhe', async () => {
    const u = userEvent.setup()
    montar('/disciplinas', atualizarDisciplina('COM', { professor: 'Ricardo', sala: 'F-102', faltas: 8, aulasPrevistas: 36 })(criarEstadoExemplo()))
    expect(screen.getByText('3 matérias · 1 com faltas perto do limite')).toBeInTheDocument()
    const linhas = within(screen.getByRole('list', { name: 'Matérias do semestre' })).getAllByRole('link')
    expect(linhas).toHaveLength(3)
    expect(linhas[1]).toHaveAccessibleName('COM Compiladores Professor Ricardo Sala F-102 Faltas 8 de 9 · pode faltar mais 1 0 links')
    expect(linhas[0]).toHaveAccessibleName(/^MFO Métodos Formais Professor não informado Sala não informada Faltas 0 /)
    await u.click(linhas[1])
    expect(url()).toBe('/disciplinas/COM')
    expect(screen.getByRole('heading', { level: 1, name: 'COM · Compiladores' })).toBeInTheDocument()
    await u.click(screen.getByRole('link', { name: 'Disciplinas' }))
    expect(url()).toBe('/disciplinas')
  })

  it('vazio leva a "Escolher matérias"; id inválido ou fora do semestre tem estado claro e volta', () => {
    const { unmount } = montar('/disciplinas', criarEstadoVazio())
    expect(screen.getByRole('link', { name: 'Escolher matérias' })).toHaveAttribute('href', '/curso')
    unmount()
    for (const id of ['XYZ', 'TEG']) {
      const r = montar(`/disciplinas/${id}`)
      expect(screen.getByText('Essa matéria não está no semestre atual')).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Ver disciplinas do semestre' })).toHaveAttribute('href', '/disciplinas')
      r.unmount()
    }
  })
})

describe('Disciplinas — detalhe', () => {
  it('nomear a optativa: o nome aparece no título e na lista; vazio volta à sigla', async () => {
    const u = userEvent.setup()
    montar('/disciplinas/OP1', comOptativa())
    expect(screen.getByRole('heading', { level: 1, name: 'OP I · Optativa I' })).toBeInTheDocument()
    const campo = screen.getByRole('textbox', { name: 'Qual optativa é esta?' })
    await u.type(campo, 'Computação Gráfica')
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull() // só salva ao sair do campo
    await u.tab()
    expect(salvo().disciplinas.OP1.nome).toBe('Computação Gráfica')
    expect(screen.getByRole('heading', { level: 1, name: 'Computação Gráfica · Optativa I' })).toBeInTheDocument()
    expect(secao('Ficha').getByText('Salvo')).toBeInTheDocument()

    await u.click(screen.getByRole('link', { name: 'Disciplinas' }))
    expect(screen.getByRole('link', { name: /^Computação Gráfica Optativa I / })).toBeInTheDocument()
    await u.click(screen.getByRole('link', { name: /^Computação Gráfica / }))
    await u.clear(screen.getByRole('textbox', { name: 'Qual optativa é esta?' }))
    await u.tab()
    expect(screen.getByRole('heading', { level: 1, name: 'OP I · Optativa I' })).toBeInTheDocument()
  })

  it('matéria obrigatória não tem o campo de nome; e-mail inválido não salva, válido vira mailto', async () => {
    const u = userEvent.setup()
    montar('/disciplinas/MFO')
    expect(screen.queryByRole('textbox', { name: 'Qual optativa é esta?' })).toBeNull()
    const email = screen.getByRole('textbox', { name: 'E-mail' })
    await u.type(email, 'karina@udesc')
    await u.tab()
    expect(screen.getByText(ERRO_EMAIL)).toBeInTheDocument()
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
    await u.type(email, '.br')
    expect(screen.queryByText(ERRO_EMAIL)).toBeNull() // some ao digitar
    await u.tab()
    expect(salvo().disciplinas.MFO.email).toBe('karina@udesc.br')
    expect(screen.getByRole('link', { name: 'Escrever para karina@udesc.br' })).toHaveAttribute('href', 'mailto:karina@udesc.br')
  })

  it('faltas contra o limite: digitar o total, − / +, "no limite", "passou do limite" e Desfazer', async () => {
    const u = userEvent.setup()
    montar('/disciplinas/MFO', atualizarDisciplina('MFO', { faltas: 8 })(criarEstadoExemplo()))
    const freq = secao('Frequência')
    expect(freq.getByText('Sem o total de aulas não dá para saber o limite de 25%.')).toBeInTheDocument()
    expect(freq.getByText(/Sem o período do semestre/)).toBeInTheDocument()

    await u.type(freq.getByRole('textbox', { name: 'Aulas previstas no semestre' }), '36')
    await u.tab()
    expect(salvo().disciplinas.MFO.aulasPrevistas).toBe(36)
    expect(freq.getByText('faltas de 9 permitidas')).toBeInTheDocument()
    expect(freq.getByText('pode faltar mais 1')).toBeInTheDocument()

    await u.click(freq.getByRole('button', { name: 'Registrar uma falta' }))
    expect(freq.getByText('no limite')).toBeInTheDocument()
    await u.click(screen.getByRole('button', { name: 'Registrar falta' })) // ação principal do cabeçalho
    expect(freq.getByText('passou do limite (1 a mais)')).toBeInTheDocument()
    expect(toast).toHaveBeenLastCalledWith('Falta registrada em MFO.', expect.anything())
    act(() => ultimoDesfazer()())
    expect(freq.getByText('no limite')).toBeInTheDocument()
    await u.click(freq.getByRole('button', { name: 'Tirar uma falta' }))
    expect(salvo().disciplinas.MFO.faltas).toBe(8)

    await u.clear(freq.getByRole('textbox', { name: 'Aulas previstas no semestre' }))
    await u.type(freq.getByRole('textbox', { name: 'Aulas previstas no semestre' }), '12,5')
    await u.tab()
    expect(freq.getByText(/Digite um número inteiro de aulas/)).toBeInTheDocument()
    expect(salvo().disciplinas.MFO.aulasPrevistas).toBe(36)
  })

  it('"Tirar uma falta" desabilitado em zero', () => {
    montar('/disciplinas/EDA2')
    expect(screen.getByRole('button', { name: 'Tirar uma falta' })).toBeDisabled()
  })

  it('links: só http(s), "moodle.udesc.br/…" vira https, nome sugerido; abre em nova aba; remover com Desfazer', async () => {
    const u = userEvent.setup()
    montar('/disciplinas/MFO')
    const links = secao('Links')
    expect(links.getByText(/Guarde aqui o Moodle/)).toBeInTheDocument()
    await u.click(links.getByRole('button', { name: 'Adicionar link' }))
    const dlg = within(screen.getByRole('dialog', { name: 'Adicionar link' }))
    const end = dlg.getByRole('textbox', { name: 'Endereço' })
    await u.type(end, 'javascript:alert(1)')
    await u.tab()
    expect(dlg.getByText(ERRO_URL)).toBeInTheDocument()
    await u.click(dlg.getByRole('button', { name: 'Salvar link' }))
    expect(screen.getByRole('dialog', { name: 'Adicionar link' })).toBeInTheDocument() // não salvou
    expect(end).toHaveFocus()

    await u.clear(end)
    expect(dlg.queryByText(ERRO_URL)).toBeNull()
    await u.type(end, 'moodle.udesc.br/course/view.php?id=12')
    expect(dlg.getByText('Vazio fica “Moodle”.')).toBeInTheDocument()
    await u.click(dlg.getByRole('button', { name: 'Salvar link' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(toast).toHaveBeenLastCalledWith('Link “Moodle” adicionado.')
    const a = links.getByRole('link', { name: /^Moodle moodle\.udesc\.br \(abre em nova aba\)$/ })
    expect(a).toHaveAttribute('href', 'https://moodle.udesc.br/course/view.php?id=12')
    expect(a).toHaveAttribute('target', '_blank')
    expect(a).toHaveAttribute('rel', 'noopener noreferrer')

    await u.click(links.getByRole('button', { name: 'Editar link Moodle' }))
    const ed = within(screen.getByRole('dialog', { name: 'Editar link' }))
    await u.click(ed.getByRole('button', { name: 'Plano de ensino' }))
    await u.click(ed.getByRole('button', { name: 'Salvar link' }))
    expect(salvo().disciplinas.MFO.links.map((l) => l.rotulo)).toEqual(['Plano de ensino'])

    await u.click(links.getByRole('button', { name: 'Remover link Plano de ensino' }))
    expect(links.queryByRole('link')).toBeNull()
    expect(salvo().disciplinas.MFO.links).toEqual([])
    act(() => ultimoDesfazer()())
    expect(links.getByRole('link', { name: /^Plano de ensino / })).toBeInTheDocument()
  })

  it('link salvo com esquema perigoso (backup/nuvem) não vira href', () => {
    montar('/disciplinas/MFO', atualizarDisciplina('MFO', { links: [{ id: 'x', rotulo: 'Estranho', url: 'javascript:alert(1)' }] })(criarEstadoExemplo()))
    expect(secao('Links').getByText('Estranho').closest('a')).not.toHaveAttribute('href')
  })

  it('anotações salvam ao sair do campo, com contador; "Neste semestre" leva a Notas e Entregas', async () => {
    const u = userEvent.setup()
    montar('/disciplinas/MFO')
    const anot = secao('Anotações')
    const campo = anot.getByRole('textbox', { name: 'Anotações' })
    await u.type(campo, 'Prova 2 cobre lógica temporal.')
    expect(anot.getByText('30 caracteres · salvando…')).toBeInTheDocument()
    await u.tab()
    expect(salvo().disciplinas.MFO.anotacoes).toBe('Prova 2 cobre lógica temporal.')
    expect(anot.getByText('30 caracteres · salvo')).toBeInTheDocument()

    const lado = within(screen.getByRole('complementary', { name: 'MFO neste semestre e antes' }))
    expect(lado.getByRole('link', { name: /^Notas precisa de 1,2/ })).toHaveAttribute('href', '/notas?m=MFO')
    expect(lado.getByRole('link', { name: /^Entregas 1 pendente/ })).toHaveAttribute('href', '/entregas')
    expect(lado.getByRole('link', { name: /^Aulas Seg 08:00–10:00/ })).toHaveAttribute('href', '/semana')
    expect(lado.queryByRole('heading', { name: 'Tentativas anteriores' })).toBeNull()
  })

  it('tentativas anteriores aparecem quando a matéria já foi cursada', () => {
    const s = criarEstadoExemplo()
    const cursada = { materiaId: 'COM', resultado: 'reprovado' as const, notaFinal: 4.5, avaliacoes: [], info: infoDisciplina(s, 'COM') }
    montar('/disciplinas/COM', { ...s, historico: [{ id: 's1', rotulo: '2025/2', inicio: '', fim: '', encerradoEm: '2026-02-01T00:00:00Z',
      arquivado: false, cursadas: [cursada], aulas: [], entregas: [] }] })
    const t = secao('Tentativas anteriores')
    expect(t.getByText('2025/2')).toBeInTheDocument()
    expect(t.getByText('Reprovado')).toBeInTheDocument()
    expect(t.getByText('nota 4,50')).toBeInTheDocument()
  })
})
