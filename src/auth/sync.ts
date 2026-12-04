// Sincronização com a nuvem: decisões puras (testáveis sem DOM) e o que fica guardado por conta neste navegador.
import type { AppState, Documento } from '@/domain/types'
import { carregarDoc, type Carga } from '@/store/migracao'
import { chaveDados, semPrefs } from '@/store/store'

export type StatusSync = 'salvo' | 'salvando' | 'pendente' | 'somente-leitura' | 'conflito'
/** Por que o app não pode gravar: a origem dos dados não é confiável. */
export type MotivoLeitura = 'erro' | 'sem-migracao' | 'invalido' | 'futuro'
/** Erro do Supabase/PostgREST, pelo código: conflito de `rev` (trigger 40001, ou linha criada por outro: 23505),
 *  versão antiga recusada pelo trigger (22023), banco sem as migrações (coluna/tabela inexistente) ou falha qualquer. */
export type TipoErro = 'conflito' | 'versao' | 'sem-migracao' | 'falha'

export function classificarErro(e: { code?: string } | null | undefined): TipoErro {
  const c = e?.code ?? ''
  if (c === '40001' || c === '23505') return 'conflito'
  if (c === '22023') return 'versao'
  if (['42703', '42P01', 'PGRST204', 'PGRST205'].includes(c)) return 'sem-migracao'
  return 'falha'
}

/** Resultado da leitura de `estado, rev`: erro (inclui demora), zero linhas (conta sem dados) ou a linha. */
export type Remoto = { tipo: 'erro'; erro: TipoErro } | { tipo: 'vazio' } | { tipo: 'linha'; carga: Carga; rev: number }
/** Marca persistida: rev em que a cópia local se baseia (null = sem linha na nuvem) e se há alteração não enviada. */
export interface Marca { revBase: number | null; pendente: boolean }

export type Abertura =
  | { tipo: 'remoto'; estado: AppState; rev: number }
  | { tipo: 'local'; estado: AppState; rev: number | null }
  | { tipo: 'conflito'; local: AppState; remoto: AppState | null; rev: number | null }
  | { tipo: 'criar' }
  | { tipo: 'somente-leitura'; motivo: MotivoLeitura }

/** Ao abrir: origem não confiável ⇒ somente leitura; sem pendência ⇒ nuvem vence (ou conta nova ⇒ criar);
 *  pendência baseada na mesma rev ⇒ a cópia local vence; rev diferente ⇒ conflito (a menos que os dados sejam iguais). */
export function decidirAbertura({ remoto, local, marca }: { remoto: Remoto; local: Carga | null; marca: Marca | null }): Abertura {
  if (remoto.tipo === 'erro') return { tipo: 'somente-leitura', motivo: remoto.erro === 'sem-migracao' ? 'sem-migracao' : 'erro' }
  if (remoto.tipo === 'linha' && !remoto.carga.ok) return { tipo: 'somente-leitura', motivo: remoto.carga.motivo }
  const rem = remoto.tipo === 'linha' && remoto.carga.ok ? { estado: remoto.carga.estado, rev: remoto.rev } : null
  if (!marca?.pendente || !local) return rem ? { tipo: 'remoto', ...rem } : { tipo: 'criar' }
  if (!local.ok) {
    if (local.motivo === 'futuro') return { tipo: 'somente-leitura', motivo: 'futuro' } // pendência de um app mais novo
    return rem ? { tipo: 'remoto', ...rem } : { tipo: 'criar' } // cópia local corrompida: não há o que preservar
  }
  if (rem && mesmosDados(rem.estado, local.estado)) return { tipo: 'remoto', ...rem } // o envio chegou; só a resposta se perdeu
  if ((rem?.rev ?? null) === marca.revBase) return { tipo: 'local', estado: local.estado, rev: rem?.rev ?? null }
  return { tipo: 'conflito', local: local.estado, remoto: rem?.estado ?? null, rev: rem?.rev ?? null }
}

// jsonb reordena as chaves: compara com chaves ordenadas e sem `prefs` (que não é sincronizado).
const ordenado = (k: string, v: unknown) => {
  if (k === 'prefs') return undefined
  if (!v || typeof v !== 'object' || Array.isArray(v)) return v
  return Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
}
export const mesmosDados = (a: Documento, b: Documento) => JSON.stringify(a, ordenado) === JSON.stringify(b, ordenado)

// ---- guardado neste navegador, por conta ----
const ler = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const gravar = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* quota/modo privado */ } }
const chaveSync = (uid: string) => `${chaveDados(uid)}:sync`
const carga = (t: string | null): Carga | null => {
  if (t === null) return null
  try { return carregarDoc(JSON.parse(t)) } catch { return { ok: false, motivo: 'invalido' } }
}

export function lerMarca(uid: string): Marca | null {
  try {
    const m: unknown = JSON.parse(ler(chaveSync(uid)) ?? 'null')
    if (typeof m !== 'object' || m === null) return null
    const { revBase, pendente } = m as Record<string, unknown>
    return typeof pendente === 'boolean' && (revBase === null || typeof revBase === 'number') ? { revBase, pendente } : null
  } catch { return null }
}
export const gravarMarca = (uid: string, m: Marca) => gravar(chaveSync(uid), JSON.stringify(m))

/** Cópia local da conta (`organizador-cc:<uid>`), como carga (pode ser inválida ou de versão futura). */
export const lerLocalConta = (uid: string) => carga(ler(chaveDados(uid)))
export const gravarCopiaLocal = (uid: string, s: AppState) => gravar(chaveDados(uid), JSON.stringify(semPrefs(s)))

/** Depois de sair: tira deste navegador os dados da conta (não as preferências de interface). */
export function limparDadosDaConta(uid: string) {
  for (const k of [chaveDados(uid), chaveSync(uid), `${chaveDados(uid)}:ilegivel`, `organizador-cc:v1:${uid}`]) {
    try { localStorage.removeItem(k) } catch { /* storage indisponível */ }
  }
}

/** Dados do modo sem login neste navegador (chave nova, senão a v1), se legíveis. */
export function dadosDoModoLocal(): AppState | null {
  for (const k of [chaveDados(), 'organizador-cc:v1']) {
    const c = carga(ler(k))
    if (c) return c.ok ? c.estado : null
  }
  return null
}
