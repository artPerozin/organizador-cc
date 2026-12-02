import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// A chave "anon" é pública por design: quem protege os dados é o RLS do banco (docs/LOGIN.md).
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const chave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** null = login não configurado → o app roda em modo local (sem contas). */
export const supabase: SupabaseClient | null = url && chave ? createClient(url, chave) : null
