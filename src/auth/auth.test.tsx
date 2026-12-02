import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { criarEstadoInicial } from '@/data/seed'
import App from '@/app/App'

const h = vi.hoisted(() => {
  const user = { id: 'u1', email: 'ana@exemplo.com' }
  const state = { sessao: null as null | { user: typeof user }, remoto: null as unknown, upserts: [] as unknown[] }
  const fake = {
    auth: {
      getSession: vi.fn(async () => ({ data: { session: state.sessao } })),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
      signOut: vi.fn(async () => {}),
    },
    from: vi.fn(() => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: state.remoto ? { estado: state.remoto } : null, error: null }) }) }),
      upsert: async (row: unknown) => { state.upserts.push(row); return { error: null } },
    })),
  }
  return { user, state, fake }
})
vi.mock('./supabase', () => ({ supabase: h.fake }))

beforeEach(() => { h.state.sessao = null; h.state.remoto = null; h.state.upserts = []; vi.clearAllMocks() })

describe('login', () => {
  it('sem sessão mostra o login, valida ao sair do campo e traduz erro de credencial', async () => {
    const u = userEvent.setup()
    h.fake.auth.signInWithPassword.mockResolvedValueOnce({ error: { message: 'Invalid login credentials' } })
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Entrar no Organizador CC' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Principal' })).toBeNull() // app protegido

    await u.type(screen.getByLabelText('E-mail'), 'errado'); await u.tab()
    expect(screen.getByText('Digite um e-mail válido, como nome@exemplo.com.')).toBeInTheDocument()
    await u.clear(screen.getByLabelText('E-mail')); await u.type(screen.getByLabelText('E-mail'), 'ana@exemplo.com')
    await u.type(screen.getByLabelText('Senha'), 'segredo1')
    await u.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(h.fake.auth.signInWithPassword).toHaveBeenCalledWith({ email: 'ana@exemplo.com', password: 'segredo1' })
    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos')
  })

  it('criar conta sem sessão imediata pede confirmação por e-mail', async () => {
    const u = userEvent.setup()
    h.fake.auth.signUp.mockResolvedValueOnce({ data: { session: null }, error: null })
    render(<App />)
    await u.click(await screen.findByRole('button', { name: 'Ainda não tenho conta' }))
    await u.type(screen.getByLabelText('E-mail'), 'novo@exemplo.com'); await u.type(screen.getByLabelText('Senha'), 'abc123')
    await u.click(screen.getByRole('button', { name: 'Criar conta' }))
    expect(await screen.findByRole('status')).toHaveTextContent('link de confirmação')
  })
})

describe('conta na nuvem', () => {
  it('carrega o estado da conta, salva alterações e permite sair', async () => {
    const u = userEvent.setup()
    h.state.sessao = { user: h.user }
    const remoto = criarEstadoInicial(); remoto.prefs.tema = 'escuro'; remoto.semestre.rotulo = '2099/9'
    h.state.remoto = remoto
    render(<App />)
    expect(await screen.findByRole('navigation', { name: 'Principal' })).toBeInTheDocument()
    expect(document.documentElement.dataset.theme).toBe('dark') // veio da conta
    expect(screen.getByText('ana@exemplo.com')).toBeInTheDocument()

    await u.click(screen.getByRole('button', { name: 'Ativar modo claro' }))
    await waitFor(() => expect(h.state.upserts.length).toBeGreaterThan(0), { timeout: 3000 })
    const row = h.state.upserts.at(-1) as { user_id: string; estado: { prefs: { tema: string }; semestre: { rotulo: string } } }
    expect(row.user_id).toBe('u1')
    expect(row.estado.prefs.tema).toBe('claro')
    expect(row.estado.semestre.rotulo).toBe('2099/9')

    await u.click(screen.getByRole('button', { name: 'Sair' }))
    expect(h.fake.auth.signOut).toHaveBeenCalled()
  })

  it('estado inválido na nuvem não derruba o app (cai no exemplo)', async () => {
    h.state.sessao = { user: h.user }
    h.state.remoto = { v: 1, entregas: null }
    render(<App />)
    expect(await screen.findByRole('navigation', { name: 'Principal' })).toBeInTheDocument()
  })
})
