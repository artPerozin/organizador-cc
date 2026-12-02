import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { AppState } from '@/domain/types'
import { criarEstadoInicial } from '@/data/seed'
import { materia } from '@/domain/selectors'

export const STORAGE_KEY = 'organizador-cc:v1'

export function carregar(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const s = JSON.parse(raw) as AppState
      if (s?.v === 1 && Array.isArray(s.aulas) && Array.isArray(s.entregas) && s.status && s.notas && s.semestre) {
        const base = criarEstadoInicial()
        return { ...base, ...s, prefs: { ...base.prefs, ...s.prefs } } // tolera campos novos
      }
    }
  } catch { /* storage indisponível ou JSON corrompido: cai no estado inicial */ }
  return criarEstadoInicial()
}

type Update = (fn: (s: AppState) => AppState) => void
const Ctx = createContext<{ state: AppState; update: Update } | null>(null)

/** `initial` existe para testes. Em produção carrega do localStorage. */
export function StoreProvider({ children, initial }: { children: ReactNode; initial?: AppState }) {
  const [state, setState] = useState<AppState>(() => initial ?? carregar())
  const update = useCallback<Update>((fn) => setState(fn), [])
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)) } catch { /* ignora quota/privado */ }
  }, [state])
  return <Ctx.Provider value={{ state, update }}>{children}</Ctx.Provider>
}

/** `update` recebe uma função pura (estado) => novo estado. Cada frente escreve as suas em features/<f>/actions.ts. */
export function useStore() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useStore fora do StoreProvider')
  return c
}

// Ordem estável: fases mais avançadas primeiro (MFO, COM, EDA II no seed — como nos wireframes).
export const materiasCursando = (s: AppState) =>
  Object.keys(s.status).filter((id) => s.status[id] === 'doing')
    .sort((a, b) => (materia(b)?.fase ?? 0) - (materia(a)?.fase ?? 0) || a.localeCompare(b))
