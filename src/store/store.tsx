import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { AppState, Documento } from '@/domain/types'
import { criarEstadoVazio } from '@/data/seed'
import { carregarDoc, lerPrefs } from './migracao'

export { materiasCursando } from '@/domain/selectors'

// Chaves sem versão no nome (a versão mora no documento). `conta` = id do usuário no modo nuvem.
const BASE = 'organizador-cc'
export const chaveDados = (conta?: string) => (conta ? `${BASE}:${conta}` : BASE)
const chaveV1 = (conta?: string) => (conta ? `${BASE}:v1:${conta}` : `${BASE}:v1`) // lida (nunca apagada) até a 1ª gravação
export const STORAGE_KEY = chaveDados()
/** Preferências de interface: por aparelho, fora do documento (trocar tema não grava dados nem vai para a nuvem). */
export const CHAVE_PREFS = `${BASE}:prefs`

const ler = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const gravar = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* quota/modo privado */ } }
const parse = (t: string): unknown => { try { return JSON.parse(t) } catch { return undefined } }

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const semPrefs = ({ prefs, ...doc }: AppState): Documento => doc

const comPrefsLocais = (s: AppState): AppState => {
  const p = ler(CHAVE_PREFS)
  return p === null ? s : { ...s, prefs: lerPrefs(parse(p)) }
}

interface Leitura { estado: AppState; futuro: boolean; ilegivel: string | null }
/** Dados deste navegador (chave nova; senão a v1). Ilegível ou de versão futura: estado vazio, sem perder o original. */
function lerLocal(conta?: string): Leitura {
  const novo = ler(chaveDados(conta))
  const bruto = novo ?? ler(chaveV1(conta))
  const c = bruto === null ? null : carregarDoc(parse(bruto))
  if (!c || c.ok) return { estado: comPrefsLocais(c?.estado ?? criarEstadoVazio()), futuro: false, ilegivel: null }
  // Só o que está na chave nova corre risco de ser sobrescrito.
  return { estado: comPrefsLocais(criarEstadoVazio()), futuro: novo !== null && c.motivo === 'futuro', ilegivel: novo !== null && c.motivo === 'invalido' ? novo : null }
}

/** Estado salvo neste navegador (ou vazio). Usado como reserva pelo modo nuvem. */
export const carregar = (conta?: string): AppState => lerLocal(conta).estado

// Último estado em memória: o ErrorBoundary oferece baixá-lo se a tela quebrar.
let emMemoria: AppState | null = null
export const estadoEmMemoria = () => emMemoria

const mudouDados = (a: AppState, b: AppState) => {
  const ks = new Set([...Object.keys(a), ...Object.keys(b)])
  ks.delete('prefs')
  return [...ks].some((k) => Reflect.get(a, k) !== Reflect.get(b, k))
}

type Update = (fn: (s: AppState) => AppState) => void
const Ctx = createContext<{ state: AppState; update: Update } | null>(null)

/** `initial` (testes e nuvem) ou, sem ele, o que estiver neste navegador.
 *  `chave` = id da conta (separa os dados por usuário). `onSave` recebe o documento (sem prefs) a cada mudança real de dados:
 *  nunca na montagem, nunca por troca de preferência. `somenteLeitura`: origem não confiável (nuvem ilegível),
 *  então mudanças ficam só na memória — nem cópia local nem `onSave`. */
export function StoreProvider({ children, initial, chave, onSave, somenteLeitura }:
  { children: ReactNode; initial?: AppState; chave?: string; onSave?: (doc: Documento) => void; somenteLeitura?: boolean }) {
  const [inicio] = useState<Leitura>(() => (initial ? { estado: comPrefsLocais(initial), futuro: false, ilegivel: null } : lerLocal(chave)))
  const [state, setState] = useState(inicio.estado)
  const [futuro, setFuturo] = useState(inicio.futuro) // dados de versão mais nova: não sobrescrever
  const anterior = useRef(state)
  const ilegivel = useRef(inicio.ilegivel)
  const externo = useRef<AppState | null>(null) // último estado vindo de outra aba (já gravado lá)
  const update = useCallback<Update>((fn) => setState(fn), [])

  useEffect(() => {
    emMemoria = state
    const antes = anterior.current
    anterior.current = state
    if (antes === state) return // montagem: nada mudou, nada a gravar
    if (state.prefs !== antes.prefs) gravar(CHAVE_PREFS, JSON.stringify(state.prefs))
    if (futuro || somenteLeitura || !mudouDados(antes, state) || (externo.current && !mudouDados(externo.current, state))) return
    const k = chaveDados(chave)
    const doc = semPrefs(state)
    if (ilegivel.current !== null) { gravar(`${k}:ilegivel`, ilegivel.current); ilegivel.current = null } // guarda o original antes de sobrescrever
    gravar(k, JSON.stringify(doc))
    onSave?.(doc)
  }, [state, chave, onSave, futuro, somenteLeitura])

  // Outra aba gravou: reflete aqui (dados só no modo local; no modo nuvem quem sincroniza é a nuvem).
  useEffect(() => {
    const ouvir = (e: StorageEvent) => {
      if (e.newValue === null) return
      if (e.key === CHAVE_PREFS) {
        const prefs = lerPrefs(parse(e.newValue))
        setState((s) => ({ ...s, prefs }))
      } else if (!onSave && e.key === chaveDados(chave)) {
        const c = carregarDoc(parse(e.newValue))
        if (c.ok) { externo.current = c.estado; setState((s) => ({ ...c.estado, prefs: s.prefs })) }
        else if (c.motivo === 'futuro') setFuturo(true)
      }
    }
    window.addEventListener('storage', ouvir)
    return () => window.removeEventListener('storage', ouvir)
  }, [chave, onSave])

  const valor = useMemo(() => ({ state, update }), [state, update])
  return (
    <Ctx.Provider value={valor}>
      {futuro && <p role="alert" className="aviso-nuvem">Estes dados foram salvos por uma versão mais nova do app. Recarregue a página: nada do que você mudar aqui será gravado.</p>}
      {children}
    </Ctx.Provider>
  )
}

/** `update` recebe uma função pura (estado) => novo estado. Cada frente escreve as suas em features/<f>/actions.ts. */
export function useStore() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useStore fora do StoreProvider')
  return c
}
