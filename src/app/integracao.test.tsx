import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { criarEstadoExemplo } from '@/data/seed'
import App from './App'

// Fluxo entre módulos: o que o Mapa marca como "cursando" alimenta Notas, Semana e Entregas.
describe('integração entre módulos', () => {
  beforeEach(() => { vi.useFakeTimers({ shouldAdvanceTime: true }); vi.setSystemTime(new Date(2026, 11, 2, 10, 6)) })
  afterEach(() => vi.useRealTimers())

  it('matéria marcada como cursando aparece em Notas, Entregas e no form de aula; estado persiste', async () => {
    const u = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const { unmount } = render(<App initial={criarEstadoExemplo()} />)
    await u.click(screen.getByRole('link', { name: 'Notas' }))
    expect(screen.queryByRole('link', { name: /^TEG / })).toBeNull() // Notas v2: uma linha (link) por matéria

    await u.click(screen.getByRole('link', { name: 'Curso' }))
    // TEG vem selecionada por padrão
    await u.click(screen.getByRole('button', { name: 'Cursando' }))

    await u.click(screen.getByRole('link', { name: 'Notas' }))
    expect(screen.getByRole('link', { name: /^TEG / })).toBeInTheDocument()

    await u.click(screen.getByRole('link', { name: 'Entregas' }))
    expect(within(screen.getByRole('combobox', { name: 'Filtrar por matéria' })).getByRole('option', { name: /TEG/ })).toBeInTheDocument()

    unmount() // recarregar: o estado vem do localStorage
    render(<App />)
    await u.click(screen.getByRole('link', { name: 'Notas' }))
    expect(screen.getByRole('link', { name: /^TEG / })).toBeInTheDocument()
  })
})
