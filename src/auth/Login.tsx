import { useState, type FormEvent } from 'react'
import { Icon } from '@/ui/Icon'
import { sucesso } from '@/ui/feedback'
import { useAuth } from './AuthProvider'
import { NAO_CONFIRMADO } from './erros'

const EMAIL = /^\S+@\S+\.\S+$/
const TITULO = { entrar: 'Entrar no Organizador CC', criar: 'Criar sua conta', recuperar: 'Recuperar a senha' }
const BOTAO = { entrar: 'Entrar', criar: 'Criar conta', recuperar: 'Enviar link' }

/** Tela de entrada: Entrar / Criar conta / Recuperar senha. Validação ao sair do campo, rótulos visíveis, erro ligado ao campo. */
export function Login() {
  const { entrar, criarConta, recuperarSenha, reenviarConfirmacao } = useAuth()
  const [modo, setModo] = useState<'entrar' | 'criar' | 'recuperar'>('entrar')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [tocado, setTocado] = useState({ email: false, senha: false })
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [reenviar, setReenviar] = useState(false) // conta criada ou e-mail ainda não confirmado

  const comSenha = modo !== 'recuperar'
  const erroEmail = tocado.email && !EMAIL.test(email) ? 'Digite um e-mail válido, como nome@exemplo.com.' : ''
  const erroSenha = comSenha && tocado.senha && senha.length < 6 ? 'Use pelo menos 6 caracteres.' : ''

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setTocado({ email: true, senha: true }); setErro(''); setAviso('')
    if (!EMAIL.test(email) || (comSenha && senha.length < 6)) return
    setEnviando(true)
    const r = modo === 'recuperar' ? await recuperarSenha(email.trim()) : await (modo === 'entrar' ? entrar : criarConta)(email.trim(), senha)
    setEnviando(false)
    setReenviar((modo === 'criar' && r.ok && !!r.mensagem) || r.mensagem === NAO_CONFIRMADO)
    if (!r.ok) setErro(r.mensagem ?? '')
    else if (r.mensagem) setAviso(r.mensagem)
  }

  async function reenviarLink() {
    setErro(''); setAviso('')
    const r = await reenviarConfirmacao(email.trim())
    if (r.ok) setAviso(r.mensagem ?? ''); else setErro(r.mensagem ?? '')
  }

  const trocar = (m: typeof modo) => { setModo(m); setErro(''); setAviso(''); setReenviar(false) }

  return (
    <main className="login">
      <div className="login-marca heroi">
        <div className="login-marca-topo"><span className="logo" aria-hidden="true">cc</span>Organizador CC</div>
        <div>
          <p className="t-eyebrow login-olho">Semestre em ordem</p>
          <p className="login-frase">Aulas, prazos e notas num lugar só.</p>
        </div>
        <ul>
          <li><Icon nome="check" tamanho={18} />Grade da semana e entregas com prazo</li>
          <li><Icon nome="check" tamanho={18} />Notas com simulação da média final</li>
          <li><Icon nome="check" tamanho={18} />Mapa do curso com pré-requisitos</li>
        </ul>
      </div>
      <div className="login-lado">
      <form className="login-card" onSubmit={enviar} noValidate aria-labelledby="login-titulo">
        <h1 id="login-titulo">{TITULO[modo]}</h1>
        <p className="login-sub">{modo === 'recuperar' ? 'Digite o e-mail da conta: enviamos um link para você criar uma senha nova.' : 'Seus dados ficam salvos na sua conta e acompanham você em qualquer aparelho.'}</p>
        <div className="login-grupo">
        <label className="field">E-mail
          <input className="input" type="email" autoComplete="email" value={email} aria-invalid={!!erroEmail}
            aria-describedby={erroEmail ? 'login-e-email' : undefined}
            onChange={(e) => setEmail(e.target.value)} onBlur={() => setTocado((t) => ({ ...t, email: true }))} />
        </label>
          {erroEmail && <span id="login-e-email" className="login-erro">{erroEmail}</span>}
        </div>
        {comSenha && (
        <div className="login-grupo">
        <label className="field">Senha
          <input className="input" type="password" autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} value={senha}
            aria-invalid={!!erroSenha} aria-describedby={erroSenha ? 'login-e-senha' : undefined}
            onChange={(e) => setSenha(e.target.value)} onBlur={() => setTocado((t) => ({ ...t, senha: true }))} />
        </label>
          {erroSenha && <span id="login-e-senha" className="login-erro">{erroSenha}</span>}
        </div>
        )}
        {erro && <p role="alert" className="login-erro login-erro--geral">{erro}</p>}
        {aviso && <p role="status" className="login-aviso">{aviso}</p>}
        <button type="submit" className="btn btn--primary" disabled={enviando}>{enviando ? 'Aguarde…' : BOTAO[modo]}</button>
        {reenviar && <button type="button" className="login-troca" onClick={reenviarLink}>Reenviar e-mail de confirmação</button>}
        {modo === 'entrar' && <button type="button" className="login-troca" onClick={() => trocar('recuperar')}>Esqueci minha senha</button>}
        <button type="button" className="login-troca" onClick={() => trocar(modo === 'entrar' ? 'criar' : 'entrar')}>
          {modo === 'entrar' ? 'Ainda não tenho conta' : 'Já tenho conta'}
        </button>
      </form>
      </div>
    </main>
  )
}

/** Depois de abrir o link de recuperação (evento PASSWORD_RECOVERY): define a senha nova antes de entrar no app. */
export function NovaSenha() {
  const { definirNovaSenha } = useAuth()
  const [senha, setSenha] = useState('')
  const [tocado, setTocado] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const erroSenha = tocado && senha.length < 6 ? 'Use pelo menos 6 caracteres.' : ''

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setTocado(true); setErro('')
    if (senha.length < 6) return
    setEnviando(true)
    const r = await definirNovaSenha(senha)
    setEnviando(false)
    if (r.ok) sucesso(r.mensagem ?? 'Senha alterada.')
    else setErro(r.mensagem ?? '')
  }

  return (
    <main className="login">
      <form className="card login-card" onSubmit={enviar} noValidate aria-labelledby="nova-senha-titulo">
        <h1 id="nova-senha-titulo">Criar uma senha nova</h1>
        <p className="login-sub">Você abriu o link de recuperação. Escolha a senha que vai usar daqui em diante.</p>
        <div className="login-grupo">
        <label className="field">Nova senha
          <input className="input" type="password" autoComplete="new-password" value={senha} aria-invalid={!!erroSenha}
            aria-describedby={erroSenha ? 'nova-e-senha' : undefined}
            onChange={(e) => setSenha(e.target.value)} onBlur={() => setTocado(true)} />
        </label>
          {erroSenha && <span id="nova-e-senha" className="login-erro">{erroSenha}</span>}
        </div>
        {erro && <p role="alert" className="login-erro login-erro--geral">{erro}</p>}
        <button type="submit" className="btn btn--primary" disabled={enviando}>{enviando ? 'Aguarde…' : 'Salvar senha nova'}</button>
      </form>
    </main>
  )
}
