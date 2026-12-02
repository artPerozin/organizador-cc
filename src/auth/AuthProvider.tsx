import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { mensagemDeErro } from './erros'

export interface Resultado { ok: boolean; mensagem?: string }
interface Auth {
  configurado: boolean
  carregando: boolean
  user: User | null
  entrar: (email: string, senha: string) => Promise<Resultado>
  criarConta: (email: string, senha: string) => Promise<Resultado>
  sair: () => Promise<void>
}

const Ctx = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [carregando, setCarregando] = useState(!!supabase)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); setCarregando(false) })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null))
    return () => data.subscription.unsubscribe()
  }, [])

  const entrar = useCallback<Auth['entrar']>(async (email, senha) => {
    if (!supabase) return { ok: false, mensagem: 'Login não configurado.' }
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
    return error ? { ok: false, mensagem: mensagemDeErro(error.message) } : { ok: true }
  }, [])

  const criarConta = useCallback<Auth['criarConta']>(async (email, senha) => {
    if (!supabase) return { ok: false, mensagem: 'Login não configurado.' }
    const { data, error } = await supabase.auth.signUp({ email, password: senha, options: { emailRedirectTo: window.location.href.split('#')[0] } })
    if (error) return { ok: false, mensagem: mensagemDeErro(error.message) }
    return data.session ? { ok: true } : { ok: true, mensagem: 'Enviamos um link de confirmação para o seu e-mail. Abra-o e depois volte para entrar.' }
  }, [])

  const sair = useCallback(async () => { await supabase?.auth.signOut() }, [])

  const valor = useMemo(() => ({ configurado: !!supabase, carregando, user, entrar, criarConta, sair }), [carregando, user, entrar, criarConta, sair])
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

export function useAuth() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAuth fora do AuthProvider')
  return c
}
