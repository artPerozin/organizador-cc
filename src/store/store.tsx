import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { AppState } from '@/domain/types'
import { criarEstadoInicial } from '@/data/seed'
import { materia } from '@/domain/selectors'

export const STORAGE_KEY = 'organizador-cc:v1'

/** Aceita só estado com o formato esperado (vale para localStorage e para dados vindos da nuvem). null = inválido. */
export function validar(s: unknown): AppState | null {
  const x = s as AppState | null
  if (x?.v === 1 && Array.isArray(x.aulas) && Array.isArray(x.entregas) && x.status && x.notas && x.semestre) {
    const base = criarEstadoInicial()
    const prefs = { ...base.prefs, ...x.prefs } // tolera campos novos
    if ((prefs.entregas as string) === 'lista') prefs.entregas = 'quadro' // visão removida no redesign
    return { ...base, ...x, prefs }
  }
  return null
}

export function carregar(chave: string = STORAGE_KEY): AppState {
  try {
    const raw = localStorage.getItem(chave)
    if (raw) return validar(JSON.parse(raw)) ?? criarEstadoInicial()
  } catch { /* storage indisponível ou JSON corrompido: cai no estado inicial */ }
  return criarEstadoInicial()
}

type Update = (fn: (s: AppState) => AppState) => void
const Ctx = createContext<{ state: AppState; update: Update } | null>(null)

/** `initial` existe para testes. Em produção carrega do localStorage. */
export function StoreProvider({ children, initial, chave = STORAGE_KEY, onSave }:
  { children: ReactNode; initial?: AppState; chave?: string; onSave?: (s: AppState) => void }) {
  const [state, setState] = useState<AppState>(() => initial ?? carregar(chave))
  const update = useCallback<Update>((fn) => setState(fn), [])
  useEffect(() => {
    try { localStorage.setItem(chave, JSON.stringify(state)) } catch { /* ignora quota/privado */ }
    onSave?.(state)
  }, [state, chave, onSave])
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
