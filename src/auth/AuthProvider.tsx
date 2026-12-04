import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { estadoEmMemoria } from '@/store/store'
import { baixar, exportarBackup } from '@/lib/backup'
import { confirmar } from '@/ui/feedback'
import { supabase } from './supabase'
import { mensagemDeErro } from './erros'
import { lerMarca, limparDadosDaConta } from './sync'

export interface Resultado { ok: boolean; mensagem?: string }
/** Antes de sair: envia o que falta; resolve true se não sobrou nada pendente. */
type AntesDeSair = () => Promise<boolean>

interface Auth {
  configurado: boolean
  carregando: boolean
  user: User | null
  /** Abriu o link de "esqueci minha senha": mostrar o formulário de nova senha antes do app. */
  recuperandoSenha: boolean
  entrar: (email: string, senha: string) => Promise<Resultado>
  criarConta: (email: string, senha: string) => Promise<Resultado>
  /** Envia o pendente; se ainda sobrar algo, pergunta. Sai só deste aparelho e apaga a cópia local da conta.
   *  Resolve false se o usuário desistiu. */
  sair: () => Promise<boolean>
  recuperarSenha: (email: string) => Promise<Resultado>
  definirNovaSenha: (senha: string) => Promise<Resultado>
  reenviarConfirmacao: (email: string) => Promise<Resultado>
  /** Para a tela Ajustes: confirmação nomeada, baixa a cópia da nuvem (e a deste aparelho, se tiver algo não enviado),
   *  apaga a conta e os dados (ou só os dados, se o banco não tiver `apagar_minha_conta`) e sai. */
  apagarMeusDados: () => Promise<Resultado>
  /** Uso interno do EstadoNuvem. Devolve a função que desfaz o registro. */
  registrarAntesDeSair: (fn: AntesDeSair) => () => void
}

const Ctx = createContext<Auth | null>(null)
const TABELA = 'estado_usuario'
const SEM_LOGIN: Resultado = { ok: false, mensagem: 'Login não configurado.' }
const enderecoDoApp = () => `${location.origin}${location.pathname}` // links de e-mail voltam para cá
const hojeISO = () => new Date().toISOString().slice(0, 10)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [carregando, setCarregando] = useState(!!supabase)
  const [recuperandoSenha, setRecuperandoSenha] = useState(false)
  const antesDeSair = useRef<AntesDeSair | null>(null)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession()
      .then(({ data }) => setUser(data.session?.user ?? null))
      .catch(() => setUser(null)) // sem sessão legível: mostra o login em vez de "Carregando…" para sempre
      .finally(() => setCarregando(false))
    const { data } = supabase.auth.onAuthStateChange((evento, s) => {
      setUser(s?.user ?? null)
      if (evento === 'PASSWORD_RECOVERY') setRecuperandoSenha(true)
      if (evento === 'SIGNED_OUT') setRecuperandoSenha(false)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const entrar = useCallback<Auth['entrar']>(async (email, senha) => {
    if (!supabase) return SEM_LOGIN
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
    return error ? { ok: false, mensagem: mensagemDeErro(error.message) } : { ok: true }
  }, [])

  const criarConta = useCallback<Auth['criarConta']>(async (email, senha) => {
    if (!supabase) return SEM_LOGIN
    const { data, error } = await supabase.auth.signUp({ email, password: senha, options: { emailRedirectTo: enderecoDoApp() } })
    if (error) return { ok: false, mensagem: mensagemDeErro(error.message) }
    return data.session ? { ok: true } : { ok: true, mensagem: 'Enviamos um link de confirmação para o seu e-mail. Abra-o e depois volte para entrar.' }
  }, [])

  const recuperarSenha = useCallback<Auth['recuperarSenha']>(async (email) => {
    if (!supabase) return SEM_LOGIN
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: enderecoDoApp() })
    return error ? { ok: false, mensagem: mensagemDeErro(error.message) }
      : { ok: true, mensagem: 'Se houver uma conta com este e-mail, enviamos um link para criar uma senha nova. Abra-o neste aparelho ou em outro.' }
  }, [])

  const definirNovaSenha = useCallback<Auth['definirNovaSenha']>(async (senha) => {
    if (!supabase) return SEM_LOGIN
    const { error } = await supabase.auth.updateUser({ password: senha })
    if (error) return { ok: false, mensagem: mensagemDeErro(error.message) }
    setRecuperandoSenha(false)
    return { ok: true, mensagem: 'Senha alterada.' }
  }, [])

  const reenviarConfirmacao = useCallback<Auth['reenviarConfirmacao']>(async (email) => {
    if (!supabase) return SEM_LOGIN
    const { error } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: enderecoDoApp() } })
    return error ? { ok: false, mensagem: mensagemDeErro(error.message) } : { ok: true, mensagem: 'Enviamos o link de confirmação de novo. Confira também a caixa de spam.' }
  }, [])

  const registrarAntesDeSair = useCallback<Auth['registrarAntesDeSair']>((fn) => {
    antesDeSair.current = fn
    return () => { if (antesDeSair.current === fn) antesDeSair.current = null }
  }, [])

  const sair = useCallback<Auth['sair']>(async () => {
    if (!supabase) return true
    const uid = user?.id
    const tudoEnviado = antesDeSair.current ? await antesDeSair.current() : !(uid && lerMarca(uid)?.pendente)
    if (!tudoEnviado && !(await confirmar('Há alterações que não chegaram à nuvem',
      'Não consegui enviar suas últimas alterações. Se sair agora, elas ficam guardadas só neste navegador e serão enviadas quando você entrar de novo por aqui.',
      'Sair mesmo assim'))) return false
    await supabase.auth.signOut({ scope: 'local' }) // só este aparelho; a sessão local sai mesmo sem rede
    if (uid && tudoEnviado) limparDadosDaConta(uid) // com pendência, a cópia fica: é o único lugar onde ela existe
    return true
  }, [user])

  const apagarMeusDados = useCallback<Auth['apagarMeusDados']>(async () => {
    if (!supabase || !user) return SEM_LOGIN
    if (!(await confirmar('Apagar sua conta e todos os seus dados?',
      `Isto apaga definitivamente a conta ${user.email ?? ''} e tudo o que ela guardou (matérias, aulas, entregas, notas e histórico), na nuvem e neste navegador. Antes, vamos baixar uma cópia em JSON. Não dá para desfazer.`,
      'Apagar meus dados'))) return { ok: false }
    await antesDeSair.current?.() // nada fica na fila para recriar a linha depois de apagada; a cópia abaixo sai completa
    const lido = await supabase.from(TABELA).select('estado').eq('user_id', user.id).maybeSingle()
    if (lido.error) return { ok: false, mensagem: 'Não consegui ler seus dados para fazer a cópia de segurança. Nada foi apagado; tente de novo.' }
    if (lido.data) baixar(`organizador-cc-nuvem-${hojeISO()}.json`, JSON.stringify(lido.data.estado, null, 2))
    const memoria = estadoEmMemoria()
    if (memoria && lerMarca(user.id)?.pendente) baixar(`organizador-cc-este-aparelho-${hojeISO()}.json`, exportarBackup(memoria))
    const conta = await supabase.rpc('apagar_minha_conta')
    if (conta.error) { // banco sem a função (migração 003): apaga só a linha de dados
      const { error } = await supabase.from(TABELA).delete().eq('user_id', user.id)
      if (error) return { ok: false, mensagem: 'Não consegui apagar agora. Nada foi apagado; tente de novo.' }
    }
    await supabase.auth.signOut({ scope: 'local' })
    limparDadosDaConta(user.id)
    return { ok: true, mensagem: conta.error ? 'Seus dados foram apagados. O acesso (e-mail e senha) continua existindo.' : 'Sua conta e seus dados foram apagados.' }
  }, [user])

  const valor = useMemo(() => ({
    configurado: !!supabase, carregando, user, recuperandoSenha, entrar, criarConta, sair,
    recuperarSenha, definirNovaSenha, reenviarConfirmacao, apagarMeusDados, registrarAntesDeSair,
  }), [carregando, user, recuperandoSenha, entrar, criarConta, sair, recuperarSenha, definirNovaSenha, reenviarConfirmacao, apagarMeusDados, registrarAntesDeSair])
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

export function useAuth() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAuth fora do AuthProvider')
  return c
}
