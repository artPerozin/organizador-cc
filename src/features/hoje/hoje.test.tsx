import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { StoreProvider, STORAGE_KEY } from '@/store/store'
import { criarEstadoExemplo, criarEstadoVazio } from '@/data/seed'
import type { AppState } from '@/domain/types'
import { toast } from '@/ui/feedback'
import Hoje from '.'

vi.mock('@/ui/feedback', () => ({ toast: vi.fn(), confirmar: vi.fn(), confirmarExclusao: vi.fn(), sucesso: vi.fn(), aviso: vi.fn(), erro: vi.fn() }))

const montar = (s: AppState = criarEstadoExemplo()) =>
  render(
    <StoreProvider initial={s}>
      <MemoryRouter initialEntries={['/hoje']}>
        <Routes>
          <Route path="/hoje" element={<Hoje />} />
          <Route path="/notas" element={<h1>Tela de Notas</h1>} />
        </Routes>
      </MemoryRouter>
    </StoreProvider>,
  )
const salvo = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!) as AppState
const secao = (nome: string) => within(screen.getByRole('region', { name: new RegExp(`^${nome}`) }))
/** Clica no "Desfazer" do último toast. */
const desfazerUltimoToast = () => {
  const op = vi.mocked(toast).mock.lastCall?.[1]
  op?.acao?.aoClicar()
}

const agora = (d: Date) => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(d) }
afterEach(() => { vi.useRealTimers(); vi.mocked(toast).mockClear() })

describe('Hoje', () => {
  it('sexta 19:30: herói, atrasadas, agenda com "agora", próximos 7 dias e matérias por risco', () => {
    agora(new Date(2026, 11, 4, 19, 30))
    montar()
    expect(screen.getByRole('heading', { level: 1, name: 'Hoje' })).toBeInTheDocument()
    expect(screen.getByText('Sexta · 04 dez · 2026/2')).toBeInTheDocument()
    expect(screen.getByText('Agora: EDA II até 21:00')).toBeInTheDocument()

    const atrasadas = secao('Atrasadas').getAllByRole('listitem')
    expect(atrasadas).toHaveLength(2)
    expect(atrasadas[0]).toHaveTextContent('EDA II Lista 5atrasada há 4 diasparte de Listas (20%)')
    expect(atrasadas[1]).toHaveTextContent('EDA II Lista 6atrasada há 1 dia')

    const agenda = secao('Agenda de hoje')
    const itens = agenda.getAllByRole('listitem')
    expect(itens.map((li) => li.getAttribute('aria-label') ?? li.querySelector('.hoje-sigla')?.textContent))
      .toEqual(['MFO', 'EDA II', 'Agora, 19:30'])
    expect(itens[0]).toHaveTextContent('às 08:00 · precisa de 1,2')
    expect(itens[1]).toHaveTextContent('em andamento')

    const prox = secao('Próximos 7 dias')
    expect(prox.getAllByRole('listitem')).toHaveLength(2)
    expect(prox.getByText('precisa de 3,2')).toBeInTheDocument() // EDA II Prova 2 (qui 10/12)
    expect(prox.getAllByRole('button')).toHaveLength(1) // prova não se "entrega": sem concluir

    const mats = secao('Suas matérias').getAllByRole('link')
    expect(mats.map((a) => a.getAttribute('href'))).toEqual(['/disciplinas/COM', '/disciplinas/EDA2', '/disciplinas/MFO'])
    expect(mats[0]).toHaveAccessibleName('COM Compiladores precisa de 6,4 no que falta (50%) sem faltas')
    expect(screen.queryByRole('region', { name: /Aguardando nota/ })).not.toBeInTheDocument()
  })

  it('concluir atrasada: o check se desenha, a linha sai, toast com Desfazer devolve', async () => {
    agora(new Date(2026, 11, 4, 19, 30))
    const u = userEvent.setup()
    montar()
    await u.click(screen.getByRole('button', { name: 'Marcar como entregue: Lista 5 · EDA II, atrasada há 4 dias' }))
    expect(screen.getByRole('button', { name: /Lista 5 · EDA II/ }).closest('li')).toHaveClass('hoje-linha--saindo')
    await waitFor(() => expect(screen.queryByRole('button', { name: /Lista 5 · EDA II/ })).not.toBeInTheDocument())
    expect(salvo().entregas.find((e) => e.id === 'e1')!.entregue).toBe(true)
    expect(toast).toHaveBeenCalledWith('Lista 5 · EDA II entregue.', expect.objectContaining({ acao: expect.objectContaining({ rotulo: 'Desfazer' }) }))
    expect(screen.getByRole('button', { name: /Lista 6 · EDA II/ })).toHaveFocus() // o foco vai para a próxima linha

    desfazerUltimoToast()
    expect(await screen.findByRole('button', { name: /Lista 5 · EDA II/ })).toBeInTheDocument()
    expect(salvo().entregas.find((e) => e.id === 'e1')!.entregue).toBe(false)
  })

  it('Faltei registra a falta na disciplina; o mesmo botão desfaz', async () => {
    agora(new Date(2026, 11, 4, 19, 30))
    const u = userEvent.setup()
    montar({ ...criarEstadoExemplo(), semestre: { ...criarEstadoExemplo().semestre, inicio: '2026-08-03', fim: '2026-12-12' } })
    expect(secao('Agenda de hoje').getByText('0 de 9 faltas')).toBeInTheDocument()
    await u.click(screen.getByRole('button', { name: 'Faltei na aula de EDA II das 19:00' }))
    expect(salvo().disciplinas.EDA2.faltas).toBe(1)
    expect(toast).toHaveBeenCalledWith('Falta registrada em EDA II: 1 de 9 faltas.', expect.anything())
    expect(within(secao('Agenda de hoje').getAllByRole('listitem')[1]).getByText('1 de 9 faltas')).toBeInTheDocument()
    const desfazer = screen.getByRole('button', { name: 'Desfazer falta na aula de EDA II das 19:00' })
    expect(desfazer).toHaveAttribute('aria-pressed', 'true')
    await u.click(desfazer)
    expect(salvo().disciplinas.EDA2.faltas).toBe(0)
    expect(screen.getByRole('button', { name: 'Faltei na aula de EDA II das 19:00' })).toBeInTheDocument()
  })

  it('aguardando nota: lançar no diálogo valida, grava na avaliação e tira a prova da lista', async () => {
    agora(new Date(2026, 11, 5, 10, 0)) // sábado: a Prova 2 de MFO (sex) já passou
    const u = userEvent.setup()
    montar()
    expect(screen.getByText('Sem aulas hoje. Próxima entrega: Trabalho 2 · COM, seg 07/12 às 23:59.')).toBeInTheDocument()
    expect(secao('Agenda de hoje').getByText(/^Nada hoje\./)).toBeInTheDocument()
    await u.click(secao('Aguardando nota').getByRole('button', { name: 'Lançar nota de Prova 2 · MFO, prova de ontem' }))
    const dlg = within(screen.getByRole('dialog', { name: 'Lançar nota · Prova 2 · MFO' }))
    const campo = dlg.getByRole('textbox', { name: 'Nota (0 a 10)' })
    expect(campo).toHaveFocus()
    await u.type(campo, '11')
    await u.tab()
    expect(dlg.getByText('Digite uma nota de 0 a 10 (ex.: 7,5).')).toBeInTheDocument()
    expect(campo).toHaveAttribute('aria-invalid', 'true')
    await u.clear(campo)
    expect(dlg.queryByText(/Digite uma nota/)).not.toBeInTheDocument() // limpa ao digitar
    await u.type(campo, '7,5')
    await u.click(dlg.getByRole('button', { name: 'Salvar nota' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(salvo().notas.MFO.find((a) => a.id === 'mfo-p2')!.nota).toBe(7.5)
    expect(salvo().entregas.find((e) => e.id === 'e3')!.entregue).toBe(true)
    expect(screen.queryByRole('region', { name: /Aguardando nota/ })).not.toBeInTheDocument()
    expect(toast).toHaveBeenCalledWith('Nota 7,5 lançada em Prova 2 · MFO.', expect.anything())
    desfazerUltimoToast()
    expect(await screen.findByRole('region', { name: /Aguardando nota/ })).toBeInTheDocument()
    expect(salvo().notas.MFO.find((a) => a.id === 'mfo-p2')!.nota).toBeNull()
  })

  it('prova sem avaliação vinculada: o atalho marca como feita e leva a Notas', async () => {
    agora(new Date(2026, 11, 5, 10, 0))
    const u = userEvent.setup()
    const s = criarEstadoExemplo()
    s.entregas = s.entregas.map((e) => (e.id === 'e3' ? { ...e, valeNota: false, avaliacaoId: null } : e))
    montar(s)
    await u.click(screen.getByRole('button', { name: /^Lançar nota de Prova 2 · MFO/ }))
    expect(screen.getByRole('heading', { name: 'Tela de Notas' })).toBeInTheDocument()
    expect(salvo().entregas.find((e) => e.id === 'e3')!.entregue).toBe(true)
  })

  it('semestre vazio: convite para escolher matérias', () => {
    agora(new Date(2026, 11, 2, 10, 6))
    montar(criarEstadoVazio())
    expect(screen.getByText('Seu semestre ainda está vazio')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Escolher matérias' })).toHaveAttribute('href', '/curso')
    expect(screen.queryByRole('region', { name: /Agenda/ })).not.toBeInTheDocument()
  })
})
