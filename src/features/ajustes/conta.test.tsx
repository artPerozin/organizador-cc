import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { erro, sucesso } from '@/ui/feedback'
import { SecaoConta } from './Conta'

const auth = vi.hoisted(() => ({
  configurado: true, user: { id: 'u1', email: 'ana@exemplo.com' },
  recuperarSenha: vi.fn(), sair: vi.fn(), apagarMeusDados: vi.fn(),
}))
vi.mock('@/auth/AuthProvider', () => ({ useAuth: () => auth }))
vi.mock('@/auth/EstadoNuvem', () => ({ useSync: () => ({ status: 'pendente', aviso: 'Suas últimas alterações ainda não chegaram à nuvem.', tentarDeNovo: vi.fn() }) }))
vi.mock('@/ui/feedback', () => ({ toast: vi.fn(), confirmar: vi.fn(), confirmarExclusao: vi.fn(), sucesso: vi.fn(), aviso: vi.fn(), erro: vi.fn() }))

afterEach(() => vi.clearAllMocks())

describe('Ajustes · Conta (com login)', () => {
  it('mostra e-mail e sincronização; trocar senha, sair deste aparelho e apagar meus dados chamam a conta', async () => {
    const u = userEvent.setup()
    auth.recuperarSenha.mockResolvedValue({ ok: true, mensagem: 'Se houver uma conta com este e-mail, enviamos um link.' })
    auth.apagarMeusDados.mockResolvedValueOnce({ ok: false }).mockResolvedValueOnce({ ok: false, mensagem: 'Não consegui apagar agora.' })
    render(<SecaoConta />)
    expect(screen.getByText('ana@exemplo.com')).toBeInTheDocument()
    expect(screen.getByText('Alterações ainda não enviadas')).toHaveAttribute('data-status', 'pendente')

    await u.click(screen.getByRole('button', { name: 'Trocar senha' }))
    expect(auth.recuperarSenha).toHaveBeenCalledWith('ana@exemplo.com')
    await waitFor(() => expect(sucesso).toHaveBeenCalledWith('Se houver uma conta com este e-mail, enviamos um link.'))

    await u.click(screen.getByRole('button', { name: 'Sair deste aparelho' }))
    expect(auth.sair).toHaveBeenCalledTimes(1)

    await u.click(screen.getByRole('button', { name: 'Apagar meus dados' })) // desistiu na confirmação: nada a dizer
    await u.click(screen.getByRole('button', { name: 'Apagar meus dados' }))
    await waitFor(() => expect(erro).toHaveBeenCalledWith('Nada foi apagado', 'Não consegui apagar agora.'))
    expect(erro).toHaveBeenCalledTimes(1)
  })

  it('falha ao enviar o link de senha vira erro com o motivo', async () => {
    const u = userEvent.setup()
    auth.recuperarSenha.mockResolvedValue({ ok: false, mensagem: 'Muitas tentativas. Espere um pouco.' })
    render(<SecaoConta />)
    await u.click(screen.getByRole('button', { name: 'Trocar senha' }))
    await waitFor(() => expect(erro).toHaveBeenCalledWith('Não consegui enviar o link', 'Muitas tentativas. Espere um pouco.'))
  })
})
