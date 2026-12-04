import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { CHAVE_PREFS, StoreProvider, STORAGE_KEY } from '@/store/store'
import { criarEstadoExemplo } from '@/data/seed'
import type { AppState } from '@/domain/types'
import { confirmarExclusao } from '@/ui/feedback'
import Page from '.'

vi.mock('@/ui/feedback', () => ({ confirmarExclusao: vi.fn(), confirmar: vi.fn(), sucesso: vi.fn(), aviso: vi.fn(), erro: vi.fn() }))

const montar = (s: AppState = criarEstadoExemplo()) =>
  render(<StoreProvider initial={s}><MemoryRouter><Page /></MemoryRouter></StoreProvider>)
const resumo = () => within(screen.getByRole('complementary', { name: 'Resumo' }))
const salvo = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!) as AppState
const prefs = () => JSON.parse(localStorage.getItem(CHAVE_PREFS)!)

describe('Notas — visão tabela (A)', () => {
  it('abas, resumo do seed, editar nota/peso, remover e adicionar atualizam o resumo', async () => {
    const u = userEvent.setup()
    montar()
    const abas = screen.getAllByRole('tab')
    expect(abas.map((t) => t.textContent)).toEqual(['MFO', 'COM', 'EDA II']) // fases mais avançadas primeiro, como no artefato
    await u.click(screen.getByRole('tab', { name: 'MFO' }))
    expect(screen.getByRole('heading', { name: 'MFO · Métodos Formais' })).toBeInTheDocument()
    expect(resumo().getByText('Tranquilo')).toBeInTheDocument()
    expect(resumo().getByText('8,07')).toBeInTheDocument()
    expect(resumo().getByText('5,65')).toBeInTheDocument()
    expect(resumo().getByText('em 70% do peso')).toBeInTheDocument()
    expect(resumo().getByText('de 10')).toBeInTheDocument()
    expect(screen.getAllByRole('columnheader').map((th) => th.textContent))
      .toEqual(['Avaliação', 'Peso (%)', 'Nota (0–10)', 'Pontos na média', 'Situação', 'Remover'])
    expect(resumo().getByText('Precisa de média 1,17 no que falta (30% do peso)')).toBeInTheDocument()
    expect(screen.getByText('Média ≥ 6,0 e frequência ≥ 75%.')).toBeInTheDocument()
    const linha = (nome: string) => screen.getByRole('textbox', { name: `Nota de ${nome}` }).closest('tr')!
    expect(within(linha('Prova 1')).getByText('2,25')).toBeInTheDocument()
    expect(within(linha('Prova 1')).getByText('lançada')).toBeInTheDocument()
    expect(within(linha('Prova 2')).getByText('pendente')).toBeInTheDocument()

    // nota com vírgula
    await u.type(screen.getByRole('textbox', { name: 'Nota de Prova 2' }), '6,5')
    expect(resumo().getByText('Média final 7,60, passou')).toBeInTheDocument()
    expect(within(linha('Prova 2')).getByText('1,95')).toBeInTheDocument()
    expect(salvo().notas.MFO.find((a) => a.nome === 'Prova 2')!.nota).toBe(6.5)

    // peso ≠ 100 → aviso
    const peso = screen.getByRole('textbox', { name: 'Peso de Prova 2' })
    await u.clear(peso)
    await u.type(peso, '40')
    expect(screen.getByText('Os pesos somam 110% — ajuste para 100%.')).toBeInTheDocument()

    // remover
    const conf = vi.mocked(confirmarExclusao).mockResolvedValueOnce(false)
    await u.click(screen.getByRole('button', { name: 'Remover Trabalho 1' }))
    expect(conf).toHaveBeenCalledTimes(1) // tem nota lançada: pede confirmação
    expect(screen.getByRole('button', { name: 'Remover Trabalho 1' })).toBeInTheDocument() // cancelou: nada removido
    conf.mockResolvedValueOnce(true)
    await u.click(screen.getByRole('button', { name: 'Remover Trabalho 1' }))
    expect(screen.queryByRole('textbox', { name: 'Nota de Trabalho 1' })).not.toBeInTheDocument()
    expect(screen.getByText('Os pesos somam 90% — ajuste para 100%.')).toBeInTheDocument()

    // adicionar (nome obrigatório; peso validado)
    await u.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Digite o nome da avaliação.')
    await u.type(screen.getByRole('textbox', { name: 'Nova avaliação' }), 'Seminário')
    await u.type(screen.getByRole('textbox', { name: 'Peso (%)' }), '150{Enter}')
    expect(screen.getByRole('alert')).toHaveTextContent('Digite um peso de 0 a 100.')
    await u.clear(screen.getByRole('textbox', { name: 'Peso (%)' }))
    await u.type(screen.getByRole('textbox', { name: 'Peso (%)' }), '10')
    await u.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(within(linha('Seminário')).getByText('pendente')).toBeInTheDocument()
    expect(screen.queryByText(/Os pesos somam/)).not.toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Nova avaliação' })).toHaveValue('')
  })

  it('COM: Atenção; setas do teclado trocam de aba', async () => {
    const u = userEvent.setup()
    montar()
    screen.getByRole('tab', { name: 'MFO' }).focus()
    await u.keyboard('{ArrowRight}')
    const com = screen.getByRole('tab', { name: 'COM' })
    expect(com).toHaveAttribute('aria-selected', 'true')
    expect(com).toHaveFocus()
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('COM')
    expect(resumo().getByText('Atenção')).toBeInTheDocument()
    expect(resumo().getByText('2,80')).toBeInTheDocument()
    expect(resumo().getByText('5,60')).toBeInTheDocument()
    expect(resumo().getByText('Precisa de média 6,40 no que falta (50% do peso)')).toBeInTheDocument()
  })

  it('nota fora de 0–10 é rejeitada com mensagem acessível e não é gravada', async () => {
    const u = userEvent.setup()
    montar()
    await u.click(screen.getByRole('tab', { name: 'EDA II' }))
    const nota = screen.getByRole('textbox', { name: 'Nota de Prova 2' })
    await u.type(nota, '10,5')
    expect(nota).toHaveAttribute('aria-invalid', 'true')
    expect(nota).toHaveAccessibleDescription('Digite uma nota de 0 a 10 (ex.: 7,5).')
    expect(salvo().notas.EDA2.find((a) => a.id === 'eda2-p2')!.nota).toBe(10) // último valor válido digitado ("10,")
    await u.clear(nota)
    expect(nota).not.toHaveAttribute('aria-invalid')
    expect(salvo().notas.EDA2.find((a) => a.id === 'eda2-p2')!.nota).toBeNull() // vazio = pendente
    await u.type(nota, 'abc')
    expect(screen.getByText('Digite uma nota de 0 a 10 (ex.: 7,5).')).toBeInTheDocument()
    expect(salvo().notas.EDA2.find((a) => a.id === 'eda2-p2')!.nota).toBeNull()
  })
})

describe('Notas — visão simulador (B)', () => {
  it('alterna e persiste a visão; slider altera "Média final · passa/não passa"', async () => {
    const u = userEvent.setup()
    montar()
    await u.click(screen.getByRole('button', { name: 'Simulador' }))
    expect(screen.getByRole('button', { name: 'Simulador' })).toHaveAttribute('aria-pressed', 'true')
    expect(prefs().notas).toBe('simulador')
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()

    const com = within(screen.getByRole('region', { name: 'COM' }))
    expect(com.getByText('Compiladores')).toBeInTheDocument()
    expect(com.getByText('Atenção')).toBeInTheDocument()
    expect(com.getByText('2,80')).toBeInTheDocument()
    expect(com.getByText('5,60')).toBeInTheDocument()
    expect(com.getByText('Precisa de média 6,40 no que falta (50% do peso)')).toBeInTheDocument()
    const slider = com.getByRole('slider', { name: 'E se eu tirar 7,00 no que falta (50%)?' })
    expect(com.getByRole('status')).toHaveTextContent('Média final: 6,30 · passa')
    fireEvent.change(slider, { target: { value: '5' } })
    expect(com.getByRole('status')).toHaveTextContent('Média final: 5,30 · não passa')
    expect(com.getByRole('slider', { name: 'E se eu tirar 5,00 no que falta (50%)?' })).toHaveAttribute('aria-valuetext', '5,00')

    const mfo = within(screen.getByRole('region', { name: 'MFO' }))
    expect(mfo.getByText('5,65')).toBeInTheDocument()
    expect(mfo.getByText('Tranquilo')).toBeInTheDocument()
    expect(mfo.getAllByRole('listitem').map((li) => li.textContent))
      .toEqual(['Prova 1 · 30%7,5', 'Prova 2 · 30%—', 'Trabalho 1 · 20%8', 'Listas · 20%9'])
    expect(mfo.getByRole('status')).toHaveTextContent('Média final: 7,75 · passa') // slider de MFO segue em 7
    const eda = within(screen.getByRole('region', { name: 'EDA II' }))
    expect(eda.getByText('Precisa de média 3,17 no que falta (30% do peso)')).toBeInTheDocument()
  })
})

describe('Notas — "+ Lançar nota"', () => {
  it('lança nota numa avaliação pendente, valida e mostra a matéria na tabela', async () => {
    const u = userEvent.setup()
    montar()
    const botao = screen.getByRole('button', { name: '+ Lançar nota' })
    await u.click(botao)
    expect(botao).toHaveAttribute('aria-expanded', 'true')
    const form = within(screen.getByRole('form', { name: 'Lançar nota' }))
    const select = form.getByRole('combobox', { name: 'Avaliação pendente' })
    expect(select).toHaveFocus()
    expect(select).toHaveDisplayValue('MFO · Prova 2 (30%)') // pendente da aba atual
    expect(form.getAllByRole('option').map((o) => o.textContent))
      .toEqual(['MFO · Prova 2 (30%)', 'COM · Trabalho 2 (15%)', 'COM · Prova 2 (35%)', 'EDA II · Prova 2 (30%)'])
    await u.selectOptions(select, 'COM · Trabalho 2 (15%)')
    await u.click(form.getByRole('button', { name: 'Lançar' }))
    expect(form.getByRole('alert')).toHaveTextContent('Digite uma nota de 0 a 10 (ex.: 7,5).')
    await u.type(form.getByRole('textbox', { name: 'Nota (0–10)' }), '8,5{Enter}')

    expect(screen.queryByRole('form', { name: 'Lançar nota' })).not.toBeInTheDocument()
    expect(botao).toHaveFocus()
    expect(screen.getByText('Nota 8,5 lançada em COM · Trabalho 2.')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'COM' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('textbox', { name: 'Nota de Trabalho 2' })).toHaveValue('8,5')
    expect(salvo().notas.COM.find((a) => a.id === 'com-t2')!.nota).toBe(8.5)
  })

  it('Esc fecha; sem pendentes mostra aviso', async () => {
    const u = userEvent.setup()
    const s = criarEstadoExemplo()
    for (const id of Object.keys(s.notas)) s.notas[id] = s.notas[id].map((a) => ({ ...a, nota: a.nota ?? 5 }))
    montar(s)
    await u.click(screen.getByRole('button', { name: '+ Lançar nota' }))
    expect(screen.getByText('Todas as avaliações já têm nota.')).toBeInTheDocument()
    await u.keyboard('{Escape}')
    expect(screen.queryByRole('form', { name: 'Lançar nota' })).not.toBeInTheDocument()
  })
})

describe('Notas — estados vazios', () => {
  it('matéria sem avaliações: estado vazio nas duas visões, ação leva ao formulário', async () => {
    const u = userEvent.setup()
    const s = criarEstadoExemplo()
    s.notas.EDA2 = []
    s.prefs.notas = 'simulador'
    montar(s)
    const eda = within(screen.getByRole('region', { name: 'EDA II' }))
    expect(eda.getByText('Nenhuma avaliação cadastrada.')).toBeInTheDocument()
    expect(eda.queryByRole('slider')).not.toBeInTheDocument()
    await u.click(eda.getByRole('button', { name: 'Adicionar avaliações' }))
    expect(screen.getByRole('tab', { name: 'EDA II' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('Nenhuma avaliação em EDA II ainda. Adicione a primeira abaixo.')).toBeInTheDocument()
    expect(screen.getByText('Adicione avaliações para ver o resumo.')).toBeInTheDocument()
    expect(screen.queryByText(/Os pesos somam/)).not.toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Nova avaliação' })).toHaveFocus()
  })

  it('avaliação com peso 0 (criada por Entregas) aparece e dispara aviso se soma ≠ 100', async () => {
    const s = criarEstadoExemplo()
    s.notas.EDA2 = [{ id: 'nova', nome: 'Lista 7', peso: 0, nota: null }]
    montar(s)
    await userEvent.click(screen.getByRole('tab', { name: 'EDA II' }))
    expect(screen.getByRole('textbox', { name: 'Peso de Lista 7' })).toHaveValue('0')
    expect(screen.getByText('Os pesos somam 0% — ajuste para 100%.')).toBeInTheDocument()
    expect(screen.getByText('Nenhuma avaliação com peso ainda.')).toBeInTheDocument() // e não "Média final 0,00 · Em risco"
    expect(screen.queryByText('Em risco')).toBeNull()
  })

  it('nenhuma matéria cursando: orienta ir ao Mapa', () => {
    const s = criarEstadoExemplo()
    for (const id of Object.keys(s.status)) if (s.status[id] === 'doing') s.status[id] = 'none'
    montar(s)
    expect(screen.getByRole('link', { name: 'Mapa de matérias' })).toHaveAttribute('href', '/mapa')
    expect(screen.queryByRole('button', { name: '+ Lançar nota' })).not.toBeInTheDocument()
  })
})
