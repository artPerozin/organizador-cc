import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ErrorBoundary } from './ErrorBoundary'

function Bomba(): never { throw new Error('quebrou') }

describe('ErrorBoundary', () => {
  it('mostra o que fazer e baixa os dados em JSON', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {}) // React registra o erro capturado
    localStorage.setItem('organizador-cc', JSON.stringify({ v: 2 }))
    const criar = vi.fn((b: Blob) => { void b; return 'blob:x' })
    Object.assign(URL, { createObjectURL: criar, revokeObjectURL: vi.fn() })
    const clique = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    render(<ErrorBoundary><Bomba /></ErrorBoundary>)
    expect(screen.getByRole('heading', { name: 'Algo deu errado nesta tela' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Recarregar' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Baixar meus dados (JSON)' }))
    expect(clique).toHaveBeenCalled()
    const texto = await criar.mock.calls[0][0].text()
    expect(texto).toContain('organizador-cc')
    vi.restoreAllMocks()
  })
})
