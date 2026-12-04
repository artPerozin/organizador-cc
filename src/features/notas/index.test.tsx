import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { StoreProvider, STORAGE_KEY } from '@/store/store'
import { criarEstadoExemplo, criarEstadoVazio } from '@/data/seed'
import type { AppState } from '@/domain/types'
import { confirmarExclusao, toast } from '@/ui/feedback'
import Notas from '.'

vi.mock('@/ui/feedback', () => ({ confirmarExclusao: vi.fn(), confirmar: vi.fn(), toast: vi.fn(), sucesso: vi.fn(), aviso: vi.fn(), erro: vi.fn() }))

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 2, 10, 6)) })
afterEach(() => { vi.useRealTimers(); vi.clearAllMocks() })

function Onde() {
  const l = useLocation()
  return <p data-testid="url">{l.pathname + l.search}</p>
}
const montar = (url = '/notas', s: AppState = criarEstadoExemplo()) =>
  render(
    <StoreProvider initial={s}>
      <MemoryRouter initialEntries={[url]}>
        <Routes><Route path="/notas" element={<Notas />} /><Route path="*" element={<p>outra tela</p>} /></Routes>
        <Onde />
      </MemoryRouter>
    </StoreProvider>,
  )
const url = () => screen.getByTestId('url').textContent
const salvo = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!) as AppState
const av = (s: AppState, m: string, id: string) => s.notas[m].find((a) => a.id === id)!
const resumo = () => within(screen.getByRole('region', { name: 'Resumo' }))
const ultimoDesfazer = () => vi.mocked(toast).mock.calls.at(-1)![1]!.acao!.aoClicar

describe('Notas — visão geral', () => {
  it('uma linha por matéria, da mais arriscada para a mais tranquila, com o número-chave; Enter abre a matéria e há volta', async () => {
    const u = userEvent.setup()
    montar()
    expect(screen.getByText('3 matérias · 1 em atenção · 4 avaliações pendentes')).toBeInTheDocument()
    const linhas = within(screen.getByRole('list', { name: /mais arriscada/ })).getAllByRole('link')
    expect(linhas.map((l) => l.textContent!.split(' ')[0])).toEqual(['COM', 'EDA', 'MFO'])
    expect(linhas[0]).toHaveAccessibleName(/^COM Compiladores precisa de 6,4 Precisa de média 6,40 no que falta \(50% do peso\) Atenção$/)
    expect(within(linhas[2]).getByText('1,2')).toBeInTheDocument()
    expect(within(linhas[2]).getByText('Tranquilo')).toBeInTheDocument()

    linhas[0].focus()
    await u.keyboard('{Enter}')
    expect(url()).toBe('/notas?m=COM')
    expect(screen.getByRole('heading', { level: 1, name: 'COM · Compiladores' })).toBeInTheDocument()
    await u.click(screen.getByRole('link', { name: 'Todas as matérias' }))
    expect(url()).toBe('/notas')
  })

  it('vazio: "Escolher matérias" e sem "Lançar nota"; matéria fora do semestre tem volta', async () => {
    const u = userEvent.setup()
    const { unmount } = montar('/notas', criarEstadoVazio())
    expect(screen.getByText('Nenhuma matéria neste semestre')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Escolher matérias' })).toHaveAttribute('href', '/curso')
    expect(screen.queryByRole('button', { name: 'Lançar nota' })).toBeNull()
    unmount()

    montar('/notas?m=TEG')
    expect(screen.getByText('Essa matéria não está no semestre atual')).toBeInTheDocument()
    await u.click(screen.getByRole('link', { name: 'Ver todas as notas' }))
    expect(url()).toBe('/notas')
  })
})

describe('Notas — matéria', () => {
  it('resumo com o número-chave, simulador embutido, data e situação de cada avaliação e a regra com as faltas', async () => {
    const u = userEvent.setup()
    montar('/notas?m=COM')
    expect(resumo().getByText('precisa de')).toBeInTheDocument()
    expect(resumo().getByText('6,4')).toBeInTheDocument()
    expect(resumo().getByText('Atenção')).toBeInTheDocument()
    const slider = resumo().getByRole('slider', { name: 'E se eu tirar 6,5 no que falta (50%)?' }) // começa no necessário
    expect(resumo().getByRole('status')).toHaveTextContent('Média final 6,05passa')
    fireEvent.change(slider, { target: { value: '6' } })
    expect(resumo().getByRole('status')).toHaveTextContent('Média final 5,80não passa')
    fireEvent.change(slider, { target: { value: '7' } })
    expect(resumo().getByRole('status')).toHaveTextContent('Média final 6,30passa')

    const linha = (nome: string) => screen.getByRole('textbox', { name: `Nota de ${nome}` }).closest('tr')!
    expect(within(linha('Prova 1')).getByText('lançada')).toBeInTheDocument()
    expect(within(linha('Prova 1')).getByText('1,75')).toBeInTheDocument()
    expect(within(linha('Prova 2')).getByText('Seg 14/12')).toBeInTheDocument() // data da prova vinculada
    expect(within(linha('Prova 2')).getByText('em 12 dias')).toBeInTheDocument()

    expect(screen.getByText(/Aprovação: média ≥ 6,0 e presença ≥ 75%/)).toHaveTextContent('Você tem 0 faltas registradas em COM.')
    await u.click(screen.getByRole('link', { name: 'Ver faltas e disciplina' }))
    expect(url()).toBe('/disciplinas/COM')
  })

  it('tabela: valores viram campo; pesos ≠ 100 tiram o veredito e "Ajustar pesos" resolve; inválido fica "não salvo"', async () => {
    const u = userEvent.setup()
    montar('/notas?m=COM')
    const peso = screen.getByRole('textbox', { name: 'Peso de Prova 2 (%)' })
    await u.clear(peso)
    await u.type(peso, '25')
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull() // grava ao sair do campo, como numa planilha
    await u.keyboard('{Enter}')
    expect(av(salvo(), 'COM', 'com-p2').peso).toBe(25)
    expect(resumo().getByText('os pesos somam')).toBeInTheDocument()
    expect(resumo().getByText('90%')).toBeInTheDocument()
    expect(resumo().getByText('Sem conclusão')).toBeInTheDocument()
    expect(resumo().queryByText(/garantid/i)).toBeNull()
    expect(resumo().queryByRole('slider')).toBeNull()

    await u.click(resumo().getByRole('button', { name: 'Ajustar pesos' }))
    const dlg = within(screen.getByRole('dialog', { name: 'Ajustar pesos de COM' }))
    expect(dlg.getByRole('status')).toHaveTextContent('Soma: 90%. Faltam 10% para os pesos somarem 100%.')
    const p1 = dlg.getByRole('textbox', { name: 'Prova 1 (%)' })
    await u.clear(p1)
    await u.type(p1, '200')
    await u.click(dlg.getByRole('button', { name: 'Salvar pesos' }))
    expect(p1).toHaveAccessibleDescription('Digite um peso de 0 a 100.')
    await u.clear(p1)
    await u.type(p1, '45')
    expect(dlg.getByRole('status')).toHaveTextContent('Soma: 100%. Os pesos somam 100%.')
    await u.click(dlg.getByRole('button', { name: 'Salvar pesos' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(toast).toHaveBeenCalledWith('Pesos de COM salvos. Os pesos somam 100%.')
    expect(resumo().getByText('precisa de')).toBeInTheDocument()

    const nota = screen.getByRole('textbox', { name: 'Nota de Prova 2' })
    await u.type(nota, '11')
    await u.tab()
    expect(nota).toHaveValue('11')
    expect(nota).toHaveAttribute('aria-invalid', 'true')
    expect(nota).toHaveAccessibleDescription('Não salvo. Digite uma nota de 0 a 10 (ex.: 7,5).')
    expect(av(salvo(), 'COM', 'com-p2').nota).toBeNull()
    await u.click(nota)
    await u.keyboard('{Escape}')
    expect(nota).toHaveValue('')
    expect(nota).not.toHaveAttribute('aria-invalid')
    await u.type(nota, '7,')
    await u.tab()
    expect(nota).toHaveValue('7') // normalizado
    expect(av(salvo(), 'COM', 'com-p2').nota).toBe(7)
    await u.clear(nota)
    await u.type(nota, '7,5')
    await u.tab()
    expect(av(salvo(), 'COM', 'com-p2').nota).toBe(7.5)

    const nome = screen.getByRole('textbox', { name: 'Nome de Trabalho 2' })
    await u.clear(nome)
    await u.tab()
    expect(nome).toHaveAccessibleDescription('Não salvo. Digite o nome da avaliação.')
    await u.type(nome, 'Seminário ')
    await u.tab()
    expect(av(salvo(), 'COM', 'com-t2').nome).toBe('Seminário')
    expect(screen.getByRole('textbox', { name: 'Nota de Seminário' })).toBeInTheDocument()
  })

  it('"Adicionar avaliação" sugere o peso que falta; remover pede confirmação quando há nota e oferece Desfazer', async () => {
    const u = userEvent.setup()
    const s = criarEstadoExemplo()
    s.notas.COM = s.notas.COM.map((a) => (a.id === 'com-p2' ? { ...a, peso: 25 } : a))
    montar('/notas?m=COM', s)
    await u.click(screen.getByRole('button', { name: 'Adicionar avaliação' }))
    const dlg = within(screen.getByRole('dialog', { name: 'Adicionar avaliação em COM' }))
    expect(dlg.getByRole('textbox', { name: 'Peso (%)' })).toHaveValue('10')
    await u.click(dlg.getByRole('button', { name: 'Adicionar avaliação' }))
    expect(dlg.getByRole('textbox', { name: 'Nome' })).toHaveAccessibleDescription('Digite o nome da avaliação.')
    await u.type(dlg.getByRole('textbox', { name: 'Nome' }), 'Seminário')
    await u.click(dlg.getByRole('button', { name: 'Adicionar avaliação' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Nota de Seminário' })).toBeInTheDocument()
    expect(resumo().getByText('precisa de')).toBeInTheDocument() // somou 100%

    vi.mocked(confirmarExclusao).mockResolvedValueOnce(false)
    await u.click(screen.getByRole('button', { name: 'Remover Prova 1' }))
    expect(confirmarExclusao).toHaveBeenCalledWith('Remover “Prova 1”?', 'A nota 5 será perdida.')
    expect(screen.getByRole('textbox', { name: 'Nota de Prova 1' })).toBeInTheDocument()
    vi.mocked(confirmarExclusao).mockResolvedValueOnce(true)
    await u.click(screen.getByRole('button', { name: 'Remover Prova 1' }))
    expect(screen.queryByRole('textbox', { name: 'Nota de Prova 1' })).toBeNull()
    expect(toast).toHaveBeenLastCalledWith('“Prova 1” removida.', expect.anything())
    act(() => ultimoDesfazer()())
    expect(screen.getAllByRole('textbox', { name: /^Nota de / })[0]).toHaveAccessibleName('Nota de Prova 1') // volta no lugar

    await u.click(screen.getByRole('button', { name: 'Remover Seminário' })) // sem nota nem vínculo: sem pergunta
    expect(confirmarExclusao).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('textbox', { name: 'Nota de Seminário' })).toBeNull()
  })

  it('matéria sem avaliações: estado neutro com "Cadastrar avaliações" (peso sugerido 100)', async () => {
    const u = userEvent.setup()
    const s = criarEstadoExemplo()
    s.status.OP1 = 'doing'
    montar('/notas?m=OP1', s)
    expect(resumo().getByText('Nenhuma avaliação cadastrada ainda.')).toBeInTheDocument()
    expect(resumo().queryByText('Em risco')).toBeNull()
    await u.click(resumo().getByRole('button', { name: 'Cadastrar avaliações' }))
    expect(within(screen.getByRole('dialog', { name: 'Adicionar avaliação em OP I' })).getByRole('textbox', { name: 'Peso (%)' })).toHaveValue('100')
  })
})

describe('Notas — "+ Lançar nota"', () => {
  it('lista as pendentes (as que já aconteceram primeiro), aceita vírgula, avisa com toast, marca a prova como feita e desfaz', async () => {
    vi.setSystemTime(new Date(2026, 11, 8, 10, 0)) // MFO Prova 2 (04/12) e COM Trabalho 2 (07/12) já aconteceram
    const u = userEvent.setup()
    montar()
    await u.click(screen.getByRole('button', { name: 'Lançar nota' }))
    const dlg = within(screen.getByRole('dialog', { name: 'Lançar nota' }))
    const sel = dlg.getByRole('combobox', { name: 'Avaliação pendente' })
    expect(within(sel).getAllByRole('group').map((g) => g.getAttribute('label'))).toEqual(['Já aconteceram', 'Próximas'])
    expect(within(sel).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'MFO · Prova 2 (30%) — Sex 04/12', 'COM · Trabalho 2 (15%) — Seg 07/12', 'EDA II · Prova 2 (30%) — Qui 10/12', 'COM · Prova 2 (35%) — Seg 14/12',
    ])
    expect(sel).toHaveAccessibleDescription(/A prova será marcada como feita/)

    const nota = dlg.getByRole('textbox', { name: 'Nota (0 a 10)' })
    await u.click(dlg.getByRole('button', { name: 'Lançar nota' }))
    expect(nota).toHaveAccessibleDescription('Digite uma nota de 0 a 10 (ex.: 7,5).')
    expect(nota).toHaveFocus()
    await u.type(nota, '7,5{Enter}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(av(salvo(), 'MFO', 'mfo-p2').nota).toBe(7.5)
    expect(salvo().entregas.find((e) => e.id === 'e3')!.entregue).toBe(true)
    expect(toast).toHaveBeenCalledWith('Nota 7,5 lançada em MFO · Prova 2.', { acao: { rotulo: 'Desfazer', aoClicar: expect.any(Function) } })
    expect(screen.getByText('3 matérias · 1 em atenção · 3 avaliações pendentes')).toBeInTheDocument()

    act(() => ultimoDesfazer()())
    expect(av(salvo(), 'MFO', 'mfo-p2').nota).toBeNull()
    expect(salvo().entregas.find((e) => e.id === 'e3')!.entregue).toBe(false)
  })

  it('aberto numa matéria, já vem nela; sem pendentes, avisa', async () => {
    const u = userEvent.setup()
    const s = criarEstadoExemplo()
    montar('/notas?m=COM', s)
    await u.click(screen.getByRole('button', { name: 'Lançar nota' }))
    expect(screen.getByRole('combobox', { name: 'Avaliação pendente' })).toHaveDisplayValue('COM · Trabalho 2 (15%) — Seg 07/12')
  })

  it('sem avaliações pendentes: o diálogo avisa', async () => {
    const u = userEvent.setup()
    const s = criarEstadoExemplo()
    for (const m of ['MFO', 'COM', 'EDA2']) s.notas[m] = s.notas[m].map((a) => ({ ...a, nota: a.nota ?? 8 }))
    montar('/notas', s)
    await u.click(screen.getByRole('button', { name: 'Lançar nota' }))
    expect(within(screen.getByRole('dialog', { name: 'Lançar nota' })).getByText('Todas as avaliações já têm nota.')).toBeInTheDocument()
  })
})
