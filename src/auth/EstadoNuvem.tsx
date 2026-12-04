import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import type { AppState, Documento } from '@/domain/types'
import { StoreProvider, carregar } from '@/store/store'
import { carregarDoc } from '@/store/migracao'
import { supabase } from './supabase'

const TABELA = 'estado_usuario'

/** Carrega o estado da conta antes de montar o app e o salva (com debounce) a cada mudança. Cache local por usuário. */
export function EstadoNuvem({ user, children }: { user: User; children: ReactNode }) {
  const chave = user.id // StoreProvider: cópia local em organizador-cc:<uid> (lê a antiga organizador-cc:v1:<uid>)
  const [inicial, setInicial] = useState<AppState | null>(null)
  const [falha, setFalha] = useState('')
  const [salvoOk, setSalvoOk] = useState(true)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    let vivo = true
    ;(async () => {
      const { data, error } = await supabase!.from(TABELA).select('estado').eq('user_id', user.id).maybeSingle()
      if (!vivo) return
      if (error) { setFalha('Não foi possível carregar seus dados da nuvem. Mostrando a cópia deste aparelho.'); setInicial(carregar(chave)); return }
      const c = carregarDoc(data?.estado)
      const remoto = c.ok ? c.estado : null
      setInicial(remoto ?? carregar(chave)) // conta nova: começa vazia (ou com a cópia local) e salva na primeira edição
    })()
    return () => { vivo = false }
  }, [user.id, chave])

  const salvar = useCallback((s: Documento) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      const { error } = await supabase!.from(TABELA).upsert({ user_id: user.id, estado: s, atualizado_em: new Date().toISOString() })
      setSalvoOk(!error)
    }, 800)
  }, [user.id])
  useEffect(() => () => clearTimeout(timer.current), [])

  if (!inicial) return <p role="status" className="login-carregando">Carregando seus dados…</p>
  return (
    <StoreProvider initial={inicial} chave={chave} onSave={salvar}>
      {(falha || !salvoOk) && (
        <p role="alert" className="aviso-nuvem">{falha || 'Não foi possível salvar na nuvem agora. Suas alterações estão neste aparelho e serão enviadas na próxima edição.'}</p>
      )}
      {children}
    </StoreProvider>
  )
}
