import { useState, type FormEvent } from 'react'
import { Icon } from '@/ui/Icon'
import { useAuth } from './AuthProvider'

/** Tela de entrada: Entrar / Criar conta. Validação ao sair do campo, rótulos visíveis, erro ligado ao campo. */
export function Login() {
  const { entrar, criarConta } = useAuth()
  const [modo, setModo] = useState<'entrar' | 'criar'>('entrar')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [tocado, setTocado] = useState({ email: false, senha: false })
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')

  const erroEmail = tocado.email && !/^\S+@\S+\.\S+$/.test(email) ? 'Digite um e-mail válido, como nome@exemplo.com.' : ''
  const erroSenha = tocado.senha && senha.length < 6 ? 'Use pelo menos 6 caracteres.' : ''

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setTocado({ email: true, senha: true }); setErro(''); setAviso('')
    if (!/^\S+@\S+\.\S+$/.test(email) || senha.length < 6) return
    setEnviando(true)
    const r = await (modo === 'entrar' ? entrar : criarConta)(email.trim(), senha)
    setEnviando(false)
    if (!r.ok) setErro(r.mensagem ?? '')
    else if (r.mensagem) setAviso(r.mensagem)
  }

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
        <h1 id="login-titulo">{modo === 'entrar' ? 'Entrar no Organizador CC' : 'Criar sua conta'}</h1>
        <p className="login-sub">Seus dados ficam salvos na sua conta e acompanham você em qualquer aparelho.</p>
        <div className="login-grupo">
        <label className="field">E-mail
          <input className="input" type="email" autoComplete="email" value={email} aria-invalid={!!erroEmail}
            aria-describedby={erroEmail ? 'login-e-email' : undefined}
            onChange={(e) => setEmail(e.target.value)} onBlur={() => setTocado((t) => ({ ...t, email: true }))} />
        </label>
          {erroEmail && <span id="login-e-email" className="login-erro">{erroEmail}</span>}
        </div>
        <div className="login-grupo">
        <label className="field">Senha
          <input className="input" type="password" autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} value={senha}
            aria-invalid={!!erroSenha} aria-describedby={erroSenha ? 'login-e-senha' : undefined}
            onChange={(e) => setSenha(e.target.value)} onBlur={() => setTocado((t) => ({ ...t, senha: true }))} />
        </label>
          {erroSenha && <span id="login-e-senha" className="login-erro">{erroSenha}</span>}
        </div>
        {erro && <p role="alert" className="login-erro login-erro--geral">{erro}</p>}
        {aviso && <p role="status" className="login-aviso">{aviso}</p>}
        <button type="submit" className="btn btn--primary" disabled={enviando}>
          {enviando ? 'Aguarde…' : modo === 'entrar' ? 'Entrar' : 'Criar conta'}
        </button>
        <button type="button" className="login-troca" onClick={() => { setModo(modo === 'entrar' ? 'criar' : 'entrar'); setErro(''); setAviso('') }}>
          {modo === 'entrar' ? 'Ainda não tenho conta' : 'Já tenho conta'}
        </button>
      </form>
      </div>
    </main>
  )
}
