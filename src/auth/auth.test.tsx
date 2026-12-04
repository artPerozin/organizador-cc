import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { criarEstadoExemplo } from '@/data/seed'
import { semPrefs } from '@/store/store'
import { baixar } from '@/lib/backup'
import { confirmar } from '@/ui/feedback'
import App from '@/app/App'
import { AuthProvider, useAuth, type Resultado } from './AuthProvider'

type Doc = Record<string, unknown> & { semestre?: { rotulo?: string }; status?: Record<string, string> }
type Envio = { op: 'insert' | 'update'; estado: Doc; rev: number; base?: number }

// Supabase de mentira: uma linha (estado, rev) com as regras do banco — `update ... where rev = base`,
// índice único no insert (23505), trigger da migração 003 (40001 rev fora de ordem, 22023 versão antiga).
const h = vi.hoisted(() => {
  const user = { id: 'u1', email: 'ana@exemplo.com' }
  const copia = <T,>(x: T): T => JSON.parse(JSON.stringify(x))
  const db = {
    sessao: null as null | { user: typeof user },
    linha: null as null | { estado: Doc; rev: number },
    erroLeitura: null as null | { code: string; message: string },
    pendurarLeitura: false,
    falharEnvios: 0,
    recusarVersao: false,
    portao: null as null | Promise<void>,
    envios: [] as Envio[],
    emVoo: 0,
    maxEmVoo: 0,
  }
  const ctl = { ouvinte: null as null | ((evento: string, s: unknown) => void) }
  async function escrever(op: Envio['op'], row: { estado: Doc; rev: number }, base?: number) {
    db.emVoo++; db.maxEmVoo = Math.max(db.maxEmVoo, db.emVoo)
    try {
      if (db.portao) await db.portao
      db.envios.push({ op, estado: copia(row.estado), rev: row.rev, base })
      if (db.falharEnvios > 0) { db.falharEnvios--; return { data: null, error: { code: '', message: 'TypeError: fetch failed' } } }
      if (db.recusarVersao) return { data: null, error: { code: '22023', message: 'versao_antiga' } }
      if (op === 'insert') {
        if (db.linha) return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } }
        db.linha = { estado: copia(row.estado), rev: row.rev }
        return { data: null, error: null }
      }
      if (!db.linha || db.linha.rev !== base) return { data: [], error: null } // o where rev = base não casou
      if (row.rev !== db.linha.rev + 1) return { data: null, error: { code: '40001', message: 'conflito' } }
      db.linha = { estado: copia(row.estado), rev: row.rev }
      return { data: [{ rev: row.rev }], error: null }
    } finally { db.emVoo-- }
  }
  const ler = () => (db.pendurarLeitura ? new Promise(() => {})
    : Promise.resolve(db.erroLeitura ? { data: null, error: db.erroLeitura } : { data: db.linha && copia(db.linha), error: null }))
  const fake = {
    auth: {
      getSession: vi.fn(async () => ({ data: { session: db.sessao }, error: null })),
      onAuthStateChange: vi.fn((cb: (e: string, s: unknown) => void) => { ctl.ouvinte = cb; return { data: { subscription: { unsubscribe: vi.fn() } } } }),
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
      signOut: vi.fn(async () => { db.sessao = null; ctl.ouvinte?.('SIGNED_OUT', null); return { error: null } }),
      resetPasswordForEmail: vi.fn(async () => ({ data: {}, error: null })),
      updateUser: vi.fn(async () => ({ data: {}, error: null })),
      resend: vi.fn(async () => ({ data: {}, error: null })),
    },
    from: vi.fn(() => ({
      select: () => ({ eq: () => ({ maybeSingle: ler }) }),
      insert: (row: { estado: Doc; rev: number }) => escrever('insert', row),
      update: (row: { estado: Doc; rev: number }) => ({ eq: () => ({ eq: (_c: string, base: number) => ({ select: () => escrever('update', row, base) }) }) }),
      delete: () => ({ eq: async () => { db.linha = null; return { error: null } } }),
    })),
    rpc: vi.fn(async () => ({ data: null, error: { code: 'PGRST202', message: 'Could not find the function' } })),
  }
  return { user, db, ctl, fake }
})
vi.mock('./supabase', () => ({ supabase: h.fake }))
vi.mock('@/ui/feedback', () => ({ confirmar: vi.fn(async () => true), confirmarExclusao: vi.fn(async () => true), sucesso: vi.fn(), aviso: vi.fn(), erro: vi.fn(), toast: vi.fn() }))
vi.mock('@/lib/backup', async (original) => ({ ...(await original<typeof import('@/lib/backup')>()), baixar: vi.fn() }))

beforeEach(() => {
  Object.assign(h.db, { sessao: null, linha: null, erroLeitura: null, pendurarLeitura: false, falharEnvios: 0, recusarVersao: false, portao: null, envios: [], emVoo: 0, maxEmVoo: 0 })
  vi.clearAllMocks()
  vi.useFakeTimers({ shouldAdvanceTime: true })
})
afterEach(() => vi.useRealTimers())

const usuario = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
const passar = (ms = 900) => act(() => vi.advanceTimersByTimeAsync(ms))
const doc = (rotulo: string): Doc => { const e = criarEstadoExemplo(); return semPrefs({ ...e, semestre: { ...e.semestre, rotulo } }) as unknown as Doc }
const lerJSON = (k: string) => JSON.parse(localStorage.getItem(k) ?? 'null')
const marca = () => lerJSON('organizador-cc:u1:sync')
const logado = (linha: { estado: Doc; rev: number } | null) => { h.db.sessao = { user: h.user }; h.db.linha = linha }
async function abrirApp() {
  window.location.hash = '#/curso' // o Mapa (onde `editar` clica) fica em Curso; o app abre em Hoje
  const r = render(<App />)
  await screen.findByRole('navigation', { name: 'Principal' })
  return r
}
/** Uma alteração de dados de verdade: alterna TEG entre Cursando e Cursei no Mapa. */
async function editar(u: ReturnType<typeof usuario>) {
  const grupo = screen.getByRole('group', { name: 'Marcar como' })
  const cursando = within(grupo).getByRole('button', { name: 'Cursando' })
  await u.click(cursando.getAttribute('aria-pressed') === 'true' ? within(grupo).getByRole('button', { name: 'Cursei' }) : cursando)
}

describe('login', () => {
  it('sem sessão mostra o login, valida ao sair do campo e traduz erro de credencial', async () => {
    const u = usuario()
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

  it('criar conta sem sessão imediata pede confirmação e permite reenviar o e-mail', async () => {
    const u = usuario()
    h.fake.auth.signUp.mockResolvedValueOnce({ data: { session: null }, error: null })
    render(<App />)
    await u.click(await screen.findByRole('button', { name: 'Ainda não tenho conta' }))
    await u.type(screen.getByLabelText('E-mail'), 'novo@exemplo.com'); await u.type(screen.getByLabelText('Senha'), 'abc123')
    await u.click(screen.getByRole('button', { name: 'Criar conta' }))
    expect(await screen.findByRole('status')).toHaveTextContent('link de confirmação')
    await u.click(screen.getByRole('button', { name: 'Reenviar e-mail de confirmação' }))
    expect(h.fake.auth.resend).toHaveBeenCalledWith(expect.objectContaining({ type: 'signup', email: 'novo@exemplo.com' }))
    expect(await screen.findByRole('status')).toHaveTextContent('de novo')
  })

  it('esqueci a senha: envia o link; ao abrir o link (PASSWORD_RECOVERY) pede a senha nova antes do app', async () => {
    const u = usuario()
    render(<App />)
    await u.click(await screen.findByRole('button', { name: 'Esqueci minha senha' }))
    expect(screen.queryByLabelText('Senha')).toBeNull()
    await u.type(screen.getByLabelText('E-mail'), 'ana@exemplo.com')
    await u.click(screen.getByRole('button', { name: 'Enviar link' }))
    expect(h.fake.auth.resetPasswordForEmail).toHaveBeenCalledWith('ana@exemplo.com', { redirectTo: expect.stringMatching(/^http/) })
    expect(await screen.findByRole('status')).toHaveTextContent('Se houver uma conta')

    act(() => h.ctl.ouvinte?.('PASSWORD_RECOVERY', { user: h.user }))
    expect(await screen.findByRole('heading', { name: 'Criar uma senha nova' })).toBeInTheDocument()
    await u.type(screen.getByLabelText('Nova senha'), 'nova-senha')
    await u.click(screen.getByRole('button', { name: 'Salvar senha nova' }))
    expect(h.fake.auth.updateUser).toHaveBeenCalledWith({ password: 'nova-senha' })
    expect(await screen.findByRole('navigation', { name: 'Principal' })).toBeInTheDocument()
  })
})

describe('nuvem: origem confiável', () => {
  it('abre a conta (v1 migra para v2) sem enviar nada; preferência não envia; edição envia rev+1, sem prefs', async () => {
    const u = usuario()
    const ex = criarEstadoExemplo()
    logado({ estado: { ...semPrefs(ex), v: 1, prefs: { ...ex.prefs, tema: 'escuro' }, semestre: { rotulo: '2099/9', inicio: '', fim: '' } } as unknown as Doc, rev: 3 })
    await abrirApp()
    expect(document.documentElement.dataset.theme).toBe('dark') // veio da conta
    expect(screen.getByText('ana@exemplo.com')).toBeInTheDocument()

    await u.click(screen.getByRole('button', { name: 'Recolher menu' }))
    await passar()
    expect(h.db.envios).toHaveLength(0) // montagem e preferência não gravam na nuvem
    await editar(u)
    await passar()
    await waitFor(() => expect(h.db.envios).toHaveLength(1))
    expect(h.db.envios[0]).toMatchObject({ op: 'update', base: 3, rev: 4, estado: { v: 2, semestre: { id: 'sem-2099-9', rotulo: '2099/9' } } })
    expect(h.db.envios[0].estado.status?.TEG).toBe('doing')
    expect(h.db.envios[0].estado.prefs).toBeUndefined()
    await waitFor(() => expect(marca()).toEqual({ revBase: 4, pendente: false }))
  })

  it('conta sem linha: abre vazia sem gravar; a 1ª edição cria a linha (rev 1) e a 2ª atualiza (rev 2)', async () => {
    const u = usuario()
    logado(null)
    await abrirApp()
    await passar()
    expect(h.db.envios).toHaveLength(0)
    await editar(u); await passar()
    await waitFor(() => expect(h.db.linha?.rev).toBe(1))
    expect(h.db.envios[0]).toMatchObject({ op: 'insert', rev: 1 })
    await editar(u); await passar()
    await waitFor(() => expect(h.db.linha?.rev).toBe(2))
    expect(h.db.envios[1]).toMatchObject({ op: 'update', base: 1, rev: 2 })
  })

  it('edições rápidas: um envio por vez, rev crescente, e o segundo leva o estado mais recente', async () => {
    const u = usuario()
    logado({ estado: doc('2026/2'), rev: 1 })
    await abrirApp()
    let abrir = () => {}
    h.db.portao = new Promise<void>((r) => { abrir = r })
    await editar(u); await passar() // TEG cursando → 1º envio fica preso no portão
    expect(h.db.emVoo).toBe(1)
    await editar(u); await editar(u); await passar() // cursei → cursando, enquanto o 1º está em voo
    expect(h.db.emVoo).toBe(1)
    h.db.portao = null; abrir()
    await waitFor(() => expect(h.db.envios).toHaveLength(2))
    expect(h.db.maxEmVoo).toBe(1)
    expect(h.db.envios.map((e) => [e.base, e.rev])).toEqual([[1, 2], [2, 3]])
    expect(h.db.envios[1].estado.status?.TEG).toBe('doing')
    await waitFor(() => expect(marca()).toEqual({ revBase: 3, pendente: false }))
  })

  it('fechar a aba (pagehide) com alteração esperando o envio manda na hora', async () => {
    const u = usuario()
    logado({ estado: doc('2026/2'), rev: 1 })
    await abrirApp()
    await editar(u)
    expect(h.db.envios).toHaveLength(0) // ainda no intervalo de espera
    act(() => { window.dispatchEvent(new Event('pagehide')) })
    await waitFor(() => expect(h.db.envios).toHaveLength(1), { timeout: 300 }) // antes dos 800 ms de espera
  })

  it('falha no envio: pendência fica guardada, aviso honesto, e é reenviada ao reabrir', async () => {
    const u = usuario()
    logado({ estado: doc('2026/2'), rev: 1 })
    h.db.falharEnvios = 1
    const { unmount } = await abrirApp()
    await editar(u); await passar()
    expect(await screen.findByText(/ainda não chegaram à nuvem/)).toBeInTheDocument()
    expect(marca()).toEqual({ revBase: 1, pendente: true })
    expect(h.db.linha?.rev).toBe(1)
    unmount()

    await abrirApp() // reabrir: nuvem ainda na rev 1 ⇒ a cópia deste aparelho vence e sobe
    await waitFor(() => expect(h.db.linha?.rev).toBe(2))
    expect(h.db.linha?.estado.status?.TEG).toBe('doing')
    expect(marca()).toEqual({ revBase: 2, pendente: false })
  })

  it('voltar à aba sem pendência adota a nuvem se outro aparelho gravou depois', async () => {
    logado({ estado: doc('2026/2'), rev: 1 })
    await abrirApp()
    h.db.linha = { estado: doc('DO-CELULAR'), rev: 2 }
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    await waitFor(() => expect(lerJSON('organizador-cc:u1').semestre.rotulo).toBe('DO-CELULAR'))
    expect(marca()).toEqual({ revBase: 2, pendente: false })
    expect(h.db.envios).toHaveLength(0)
  })

  it('conta nova com dados do modo sem login: oferece trazer; aceitar cria a linha com eles', async () => {
    const u = usuario()
    logado(null)
    localStorage.setItem('organizador-cc:v1', JSON.stringify({ ...doc('MODO-LOCAL'), v: 1 }))
    render(<App />)
    await u.click(await screen.findByRole('button', { name: 'Trazer os dados deste navegador para a conta' }))
    await screen.findByRole('navigation', { name: 'Principal' })
    await waitFor(() => expect(h.db.linha?.rev).toBe(1))
    expect(h.db.envios[0]).toMatchObject({ op: 'insert', rev: 1, estado: { v: 2, semestre: { rotulo: 'MODO-LOCAL' } } })
    expect(localStorage.getItem('organizador-cc:v1')).not.toBeNull() // o original do modo local fica
  })

  it('conta nova: recusar a oferta começa vazia e não envia nada', async () => {
    const u = usuario()
    logado(null)
    localStorage.setItem('organizador-cc', JSON.stringify(doc('MODO-LOCAL')))
    render(<App />)
    await u.click(await screen.findByRole('button', { name: 'Começar com a conta vazia' }))
    await screen.findByRole('navigation', { name: 'Principal' })
    await passar()
    expect(h.db.envios).toHaveLength(0)
  })
})

describe('nuvem: origem não confiável ⇒ somente leitura (nada é enviado)', () => {
  it('erro ao ler: mostra a cópia local sem gravar nada, mesmo editando; "Tentar de novo" relê', async () => {
    const u = usuario()
    logado(null)
    h.db.erroLeitura = { code: '', message: 'TypeError: fetch failed' }
    const copia = JSON.stringify(doc('COPIA-LOCAL'))
    localStorage.setItem('organizador-cc:u1', copia)
    await abrirApp()
    expect(screen.getByRole('alert')).toHaveTextContent('Não consegui ler seus dados da nuvem')
    await editar(u); await passar()
    expect(h.db.envios).toHaveLength(0)
    expect(localStorage.getItem('organizador-cc:u1')).toBe(copia)
    expect(marca()).toBeNull()

    h.db.erroLeitura = null; h.db.linha = { estado: doc('NUVEM'), rev: 7 }
    await u.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    expect(lerJSON('organizador-cc:u1').semestre.rotulo).toBe('NUVEM')
    expect(h.db.envios).toHaveLength(0)
  })

  it('leitura sem resposta: em 10 s vira somente leitura em vez de "Carregando…" para sempre', async () => {
    logado({ estado: doc('2026/2'), rev: 1 })
    h.db.pendurarLeitura = true
    render(<App />)
    expect(await screen.findByText('Carregando seus dados…')).toBeInTheDocument()
    await passar(10_000)
    expect(await screen.findByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument()
  })

  it('remoto de versão futura: somente leitura com "Recarregar"', async () => {
    const u = usuario()
    logado({ estado: { ...doc('FUTURO'), v: 3 }, rev: 5 })
    await abrirApp()
    expect(screen.getByRole('alert')).toHaveTextContent('versão mais nova do app')
    expect(screen.getByRole('button', { name: 'Recarregar' })).toBeInTheDocument()
    await editar(u); await passar()
    expect(h.db.envios).toHaveLength(0)
    expect(h.db.linha?.estado.v).toBe(3)
  })

  it('remoto inválido não é sobrescrito (antes: subia o estado local por cima)', async () => {
    const u = usuario()
    logado({ estado: { formato: 'desconhecido' }, rev: 2 })
    await abrirApp()
    expect(screen.getByRole('alert')).toHaveTextContent('formato que este app não reconhece')
    await editar(u); await passar()
    expect(h.db.envios).toHaveLength(0)
  })

  it('banco sem a migração 002 (coluna rev): instrução clara, nada enviado', async () => {
    logado(null)
    h.db.erroLeitura = { code: '42703', message: 'column estado_usuario.rev does not exist' }
    await abrirApp()
    expect(screen.getByRole('alert')).toHaveTextContent('supabase/migrations')
  })

  it('o banco recusa versão antiga (22023): somente leitura com "Recarregar"', async () => {
    const u = usuario()
    logado({ estado: doc('2026/2'), rev: 1 })
    h.db.recusarVersao = true
    await abrirApp()
    await editar(u); await passar()
    expect(await screen.findByRole('button', { name: 'Recarregar' })).toBeInTheDocument()
    expect(marca()).toEqual({ revBase: 1, pendente: true }) // a alteração continua guardada aqui
  })
})

describe('nuvem: conflito sem perda', () => {
  function pendenciaAntiga() {
    localStorage.setItem('organizador-cc:u1', JSON.stringify(doc('DESTE-APARELHO')))
    localStorage.setItem('organizador-cc:u1:sync', JSON.stringify({ revBase: 1, pendente: true }))
    logado({ estado: doc('DA-NUVEM'), rev: 2 })
  }

  it('ao abrir (pendência + nuvem avançou): "Manter o deste aparelho" baixa a cópia da nuvem e envia sobre a rev atual', async () => {
    const u = usuario()
    pendenciaAntiga()
    await abrirApp()
    expect(screen.getByRole('alert')).toHaveTextContent('Seus dados mudaram em outro aparelho')
    await passar()
    expect(h.db.envios).toHaveLength(0) // nada sai antes da escolha
    await u.click(screen.getByRole('button', { name: 'Manter o deste aparelho' }))
    expect(baixar).toHaveBeenCalledWith(expect.stringContaining('nuvem'), expect.stringContaining('DA-NUVEM'))
    await waitFor(() => expect(h.db.linha?.rev).toBe(3))
    expect(h.db.envios[0]).toMatchObject({ op: 'update', base: 2, rev: 3, estado: { semestre: { rotulo: 'DESTE-APARELHO' } } })
  })

  it('na sessão (o banco recusa pela rev): "Manter o que está na nuvem" baixa a cópia deste aparelho e adota a nuvem', async () => {
    const u = usuario()
    logado({ estado: doc('2026/2'), rev: 1 })
    await abrirApp()
    h.db.linha = { estado: doc('OUTRO-APARELHO'), rev: 2 } // outro aparelho gravou
    await editar(u); await passar()
    expect(await screen.findByRole('button', { name: 'Manter o que está na nuvem' })).toBeInTheDocument()
    expect(h.db.envios).toHaveLength(1) // a tentativa recusada; nada foi sobrescrito
    expect(h.db.linha?.estado.semestre?.rotulo).toBe('OUTRO-APARELHO')

    await u.click(screen.getByRole('button', { name: 'Manter o que está na nuvem' }))
    const [nome, texto] = vi.mocked(baixar).mock.calls[0]
    expect(nome).toContain('este-aparelho')
    expect(JSON.parse(texto).status.TEG).toBe('doing') // a alteração descartada está no arquivo
    expect(screen.queryByRole('alert')).toBeNull()
    expect(lerJSON('organizador-cc:u1').semestre.rotulo).toBe('OUTRO-APARELHO')
    expect(marca()).toEqual({ revBase: 2, pendente: false })
    await passar()
    expect(h.db.envios).toHaveLength(1)
  })

  it('a resposta do último envio se perdeu (nuvem já tem os mesmos dados): resolve sem perguntar', async () => {
    localStorage.setItem('organizador-cc:u1', JSON.stringify(doc('IGUAL')))
    localStorage.setItem('organizador-cc:u1:sync', JSON.stringify({ revBase: 1, pendente: true }))
    logado({ estado: doc('IGUAL'), rev: 2 })
    await abrirApp()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(marca()).toEqual({ revBase: 2, pendente: false })
  })
})

describe('conta', () => {
  it('sair com tudo enviado: só este aparelho e tira a cópia local da conta (as preferências ficam)', async () => {
    const u = usuario()
    logado({ estado: doc('2026/2'), rev: 1 })
    await abrirApp()
    await u.click(screen.getByRole('button', { name: 'Recolher menu' }))
    await editar(u)
    await u.click(screen.getByRole('button', { name: 'Sair' })) // envia o que falta antes de sair
    await screen.findByRole('heading', { name: 'Entrar no Organizador CC' })
    expect(h.db.linha?.rev).toBe(2)
    expect(h.fake.auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
    expect(confirmar).not.toHaveBeenCalled()
    expect(localStorage.getItem('organizador-cc:u1')).toBeNull()
    expect(localStorage.getItem('organizador-cc:u1:sync')).toBeNull()
    expect(localStorage.getItem('organizador-cc:prefs')).not.toBeNull()
  })

  it('sair com alteração não enviada pergunta; desistir fica; confirmar sai e guarda a cópia', async () => {
    const u = usuario()
    logado({ estado: doc('2026/2'), rev: 1 })
    h.db.falharEnvios = 99
    await abrirApp()
    await editar(u); await passar()
    vi.mocked(confirmar).mockResolvedValueOnce(false)
    await u.click(screen.getByRole('button', { name: 'Sair' }))
    expect(confirmar).toHaveBeenCalledWith('Há alterações que não chegaram à nuvem', expect.stringContaining('guardadas só neste navegador'), 'Sair mesmo assim')
    expect(h.fake.auth.signOut).not.toHaveBeenCalled()

    await u.click(screen.getByRole('button', { name: 'Sair' }))
    await screen.findByRole('heading', { name: 'Entrar no Organizador CC' })
    expect(h.fake.auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
    expect(lerJSON('organizador-cc:u1').status.TEG).toBe('doing')
    expect(marca()).toEqual({ revBase: 1, pendente: true })
  })

  it('apagar meus dados: confirmação nomeada, baixa a cópia da nuvem, apaga, limpa e sai', async () => {
    const u = usuario()
    logado({ estado: doc('A-APAGAR'), rev: 4 })
    localStorage.setItem('organizador-cc:u1', JSON.stringify(doc('A-APAGAR')))
    let resultado: Resultado | null = null
    function Ajustes() {
      const { user, apagarMeusDados } = useAuth()
      return <button disabled={!user} onClick={async () => { resultado = await apagarMeusDados() }}>Apagar meus dados</button>
    }
    render(<AuthProvider><Ajustes /></AuthProvider>)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Apagar meus dados' })).toBeEnabled())
    await u.click(screen.getByRole('button', { name: 'Apagar meus dados' }))
    await waitFor(() => expect(resultado).not.toBeNull())
    expect(confirmar).toHaveBeenCalledWith(expect.stringContaining('Apagar'), expect.stringContaining('ana@exemplo.com'), 'Apagar meus dados')
    expect(baixar).toHaveBeenCalledWith(expect.stringContaining('nuvem'), expect.stringContaining('A-APAGAR'))
    expect(h.fake.rpc).toHaveBeenCalledWith('apagar_minha_conta')
    expect(h.db.linha).toBeNull() // sem a função no banco, apagou a linha pela policy
    expect(resultado).toMatchObject({ ok: true, mensagem: expect.stringContaining('acesso') })
    expect(localStorage.getItem('organizador-cc:u1')).toBeNull()
    expect(h.fake.auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
  })
})
