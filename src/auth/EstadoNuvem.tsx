import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import type { AppState, Documento } from '@/domain/types'
import { criarEstadoVazio } from '@/data/seed'
import { StoreProvider, estadoEmMemoria, semPrefs } from '@/store/store'
import { carregarDoc } from '@/store/migracao'
import { baixar, exportarBackup } from '@/lib/backup'
import { supabase } from './supabase'
import { useAuth } from './AuthProvider'
import {
  classificarErro, dadosDoModoLocal, decidirAbertura, gravarCopiaLocal, gravarMarca, lerLocalConta, lerMarca, mesmosDados,
  type MotivoLeitura, type Remoto, type StatusSync, type TipoErro,
} from './sync'

const TABELA = 'estado_usuario'
const ESPERA_MS = 800 // junta alterações seguidas (digitação) em um envio
const PRAZO_MS = 10_000 // leitura ou envio mais demorado que isso conta como falha

function comPrazo<T>(p: PromiseLike<T>): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined
  const prazo = new Promise<never>((_, falhar) => { t = setTimeout(() => falhar(new Error('prazo')), PRAZO_MS) })
  return Promise.race([Promise.resolve(p), prazo]).finally(() => clearTimeout(t))
}

async function lerRemoto(uid: string): Promise<Remoto> {
  if (!supabase) return { tipo: 'erro', erro: 'falha' }
  try {
    const { data, error } = await comPrazo(supabase.from(TABELA).select('estado, rev').eq('user_id', uid).maybeSingle())
    if (error) return { tipo: 'erro', erro: classificarErro(error) }
    return data ? { tipo: 'linha', carga: carregarDoc(data.estado), rev: Number(data.rev) } : { tipo: 'vazio' }
  } catch { return { tipo: 'erro', erro: 'falha' } }
}

type Envio = { ok: true; rev: number } | { ok: false; erro: TipoErro }
/** Concorrência otimista: cria com rev 1 (recusado se a linha já existir) ou atualiza só se a rev ainda for `base`. */
async function gravarRemoto(uid: string, doc: Documento, base: number | null): Promise<Envio> {
  if (!supabase) return { ok: false, erro: 'falha' }
  const linha = { estado: doc, rev: (base ?? 0) + 1, atualizado_em: new Date().toISOString() }
  try {
    if (base === null) {
      const { error } = await comPrazo(supabase.from(TABELA).insert({ user_id: uid, ...linha }))
      return error ? { ok: false, erro: classificarErro(error) } : { ok: true, rev: linha.rev }
    }
    const { data, error } = await comPrazo(supabase.from(TABELA).update(linha).eq('user_id', uid).eq('rev', base).select('rev'))
    if (error) return { ok: false, erro: classificarErro(error) }
    return data.length ? { ok: true, rev: linha.rev } : { ok: false, erro: 'conflito' } // outra gravação mudou a rev
  } catch { return { ok: false, erro: 'falha' } }
}

const nomeCopia = (lado: string) => `organizador-cc-${lado}-${new Date().toISOString().slice(0, 10)}.json`

interface Conflito { remoto: AppState | null; rev: number | null }
interface Tela {
  status: (s: StatusSync) => void
  leitura: (m: MotivoLeitura) => void
  mostrar: (estado: AppState) => void
  oferta: (estado: AppState | null) => void
  conflito: (c: Conflito | null) => void
}

/** Estado da sincronização de uma conta, fora do React: só envia de origem confiável, um envio em voo por vez. */
function criarMotor(uid: string, tela: Tela) {
  let base: number | null = null // rev confirmada da linha (null = conta sem linha)
  let fila: Documento | null = null // último documento ainda não enviado
  let voo: Promise<void> | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let st: StatusSync = 'salvo'
  let conflito: Conflito | null = null
  let ativo = true
  let aberturas = 0

  const definir = (s: StatusSync) => { st = s; tela.status(s) }
  const travado = () => st === 'somente-leitura' || st === 'conflito'
  const somenteLeitura = (m: MotivoLeitura) => { tela.leitura(m); definir('somente-leitura') }
  const marcar = (pendente: boolean) => gravarMarca(uid, { revBase: base, pendente })
  const mostrarConflito = (c: Conflito | null) => { conflito = c; tela.conflito(c) }

  function adotar(estado: AppState, rev: number | null) {
    base = rev; fila = null
    gravarCopiaLocal(uid, estado); marcar(false)
    tela.mostrar(estado); definir('salvo')
  }

  async function enviarFila(): Promise<TipoErro | null> {
    while (fila && ativo && !travado()) {
      const doc = fila
      fila = null
      definir('salvando')
      const r = await gravarRemoto(uid, doc, base)
      if (!r.ok) { fila ??= doc; return r.erro }
      base = r.rev
      marcar(fila !== null)
      if (!fila) definir('salvo')
    }
    return null
  }

  function bombear(): Promise<void> {
    voo ??= enviarFila().then(async (erro) => {
      voo = null
      if (!ativo) return
      if (erro === 'conflito') await resolverConflito()
      else if (erro === 'versao') somenteLeitura('futuro')
      else if (erro === 'sem-migracao') somenteLeitura('sem-migracao')
      else if (erro) definir('pendente')
      else if (fila && !travado()) await bombear() // chegou alteração no fim do envio
    })
    return voo
  }

  /** A nuvem recusou por `rev`: relê. Sem nada local a perder, fica com a nuvem; senão, o usuário escolhe. */
  async function resolverConflito() {
    definir('conflito') // nada sai enquanto relê
    const r = await lerRemoto(uid)
    if (!ativo) return
    if (r.tipo === 'erro') { definir('pendente'); return }
    if (r.tipo === 'linha' && !r.carga.ok) { somenteLeitura(r.carga.motivo); return }
    const remoto = r.tipo === 'linha' && r.carga.ok ? r.carga.estado : null
    const rev = r.tipo === 'linha' ? r.rev : null
    if (!fila) { adotar(remoto ?? criarEstadoVazio(), rev); return }
    if (remoto && mesmosDados(remoto, fila)) { base = rev; fila = null; marcar(false); definir('salvo'); return } // o envio tinha chegado
    mostrarConflito({ remoto, rev })
  }

  function enviarAgora() { clearTimeout(timer); return bombear() }

  return {
    iniciar() { ativo = true },
    parar() { ativo = false; clearTimeout(timer) },

    async abrir() {
      const minha = ++aberturas
      const remoto = await lerRemoto(uid)
      if (!ativo || minha !== aberturas) return
      const d = decidirAbertura({ remoto, local: lerLocalConta(uid), marca: lerMarca(uid) })
      mostrarConflito(null); tela.oferta(null); fila = null; base = null
      switch (d.tipo) {
        case 'remoto': adotar(d.estado, d.rev); break
        case 'local': base = d.rev; fila = semPrefs(d.estado); tela.mostrar(d.estado); definir('salvando'); void bombear(); break
        case 'conflito': fila = semPrefs(d.local); tela.mostrar(d.local); definir('conflito'); mostrarConflito({ remoto: d.remoto, rev: d.rev }); break
        case 'criar': { definir('salvo'); const m = dadosDoModoLocal(); if (m) tela.oferta(m); else tela.mostrar(criarEstadoVazio()); break }
        case 'somente-leitura': { const l = lerLocalConta(uid); tela.mostrar(l?.ok ? l.estado : criarEstadoVazio()); somenteLeitura(d.motivo); break }
      }
    },

    /** onSave do StoreProvider: a cópia local já foi gravada; marca a pendência antes de qualquer envio. */
    aoMudar(doc: Documento) {
      fila = doc
      if (st === 'conflito') return // a marca já diz "pendente"; espera a escolha
      marcar(true)
      clearTimeout(timer)
      definir('salvando')
      timer = setTimeout(() => void bombear(), ESPERA_MS)
    },

    enviarAgora,

    /** Aba visível de novo: reenvia o pendente; sem pendência, adota a nuvem se outro aparelho gravou depois. */
    async aoVoltar() {
      if (fila) { void enviarAgora(); return }
      if (st !== 'salvo' || voo) return
      const r = await lerRemoto(uid)
      if (!ativo || fila || voo || st !== 'salvo' || r.tipo !== 'linha' || (base !== null && r.rev <= base)) return
      if (r.carga.ok) adotar(r.carga.estado, r.rev)
      else somenteLeitura(r.carga.motivo)
    },

    async antesDeSair() {
      if (!travado()) await enviarAgora()
      return !lerMarca(uid)?.pendente
    },

    manterNuvem() {
      if (!conflito) return
      const atual = estadoEmMemoria()
      if (atual) baixar(nomeCopia('este-aparelho'), exportarBackup(atual)) // o lado descartado vira arquivo antes
      const { remoto, rev } = conflito
      mostrarConflito(null)
      adotar(remoto ?? criarEstadoVazio(), rev)
    },

    manterAparelho() {
      if (!conflito) return
      if (conflito.remoto) baixar(nomeCopia('nuvem'), exportarBackup(conflito.remoto))
      base = conflito.rev
      const atual = estadoEmMemoria()
      if (atual) fila = semPrefs(atual)
      mostrarConflito(null)
      marcar(true); definir('salvando'); void bombear()
    },

    /** Conta nova + dados do modo sem login: cria a linha com eles. */
    trazer(estado: AppState) {
      tela.oferta(null); tela.mostrar(estado)
      gravarCopiaLocal(uid, estado)
      fila = semPrefs(estado); marcar(true)
      definir('salvando'); void bombear()
    },
    recusarOferta() { tela.oferta(null); tela.mostrar(criarEstadoVazio()) },
  }
}

const LEITURA: Record<MotivoLeitura, string> = {
  erro: 'Não consegui ler seus dados da nuvem. Você está vendo a cópia guardada neste aparelho (se houver), só para consulta: nada do que mudar agora será salvo.',
  'sem-migracao': 'O banco de dados na nuvem ainda não tem a atualização que este app usa (supabase/migrations, ver docs/LOGIN.md). Seus dados lá não foram tocados; até a atualização, nada do que mudar aqui será salvo.',
  invalido: 'Os dados da sua conta na nuvem estão num formato que este app não reconhece. Para não estragá-los, nada do que mudar agora será salvo.',
  futuro: 'Seus dados foram salvos por uma versão mais nova do app. Recarregue a página para usá-la; até lá, nada do que mudar aqui será salvo.',
}
const AVISO: Record<Exclude<StatusSync, 'somente-leitura'>, string> = {
  salvo: 'Tudo salvo na nuvem.',
  salvando: 'Enviando suas alterações para a nuvem…',
  pendente: 'Suas últimas alterações ainda não chegaram à nuvem. Estão guardadas neste navegador; o envio é tentado de novo quando a conexão voltar, quando você volta a esta aba e a cada alteração.',
  conflito: 'Seus dados mudaram em outro aparelho enquanto este tinha alterações não enviadas. Escolha qual versão fica: a outra é baixada como arquivo JSON antes de ser descartada.',
}

export interface Sync {
  status: StatusSync
  /** Frase que explica o estado (para title/aria do indicador). */
  aviso: string
  /** Somente leitura: relê a nuvem. Pendente: tenta enviar agora. */
  tentarDeNovo: () => void
}
const SyncCtx = createContext<Sync | null>(null)
/** Estado da sincronização para a casca; null no modo local (sem conta). */
export const useSync = () => useContext(SyncCtx)

/** Carrega a conta antes de montar o app e sincroniza com a nuvem (ver docs/ARQUITETURA.md, "Sincronização"). */
export function EstadoNuvem({ user, children }: { user: User; children: ReactNode }) {
  const { registrarAntesDeSair } = useAuth()
  const [sessao, setSessao] = useState<{ estado: AppState; n: number } | null>(null)
  const [oferta, setOferta] = useState<AppState | null>(null)
  const [status, setStatus] = useState<StatusSync>('salvo')
  const [leitura, setLeitura] = useState<MotivoLeitura>('erro')
  const [conflito, setConflito] = useState<Conflito | null>(null)
  const [motor] = useState(() => criarMotor(user.id, {
    status: setStatus, leitura: setLeitura, oferta: setOferta, conflito: setConflito,
    mostrar: (estado) => setSessao((s) => ({ estado, n: (s?.n ?? 0) + 1 })), // n novo = StoreProvider novo
  }))

  useEffect(() => { motor.iniciar(); void motor.abrir(); return () => motor.parar() }, [motor])
  useEffect(() => registrarAntesDeSair(() => motor.antesDeSair()), [registrarAntesDeSair, motor])
  useEffect(() => {
    const visibilidade = () => void (document.visibilityState === 'hidden' ? motor.enviarAgora() : motor.aoVoltar())
    const agora = () => void motor.enviarAgora()
    document.addEventListener('visibilitychange', visibilidade)
    window.addEventListener('pagehide', agora)
    window.addEventListener('online', agora)
    return () => {
      document.removeEventListener('visibilitychange', visibilidade)
      window.removeEventListener('pagehide', agora)
      window.removeEventListener('online', agora)
    }
  }, [motor])

  const tentarDeNovo = useCallback(() => {
    if (status !== 'somente-leitura') { void motor.enviarAgora(); return }
    setSessao(null)
    void motor.abrir()
  }, [status, motor])
  const sync = useMemo<Sync>(() => ({ status, aviso: status === 'somente-leitura' ? LEITURA[leitura] : AVISO[status], tentarDeNovo }), [status, leitura, tentarDeNovo])

  if (oferta) {
    return (
      <main className="login">
        <section className="card login-card" aria-labelledby="oferta-titulo">
          <h1 id="oferta-titulo">Trazer seus dados para a conta?</h1>
          <p className="login-sub">Este navegador tem dados do Organizador usados antes do login. Sua conta ainda está vazia.</p>
          <button type="button" className="btn btn--primary" onClick={() => motor.trazer(oferta)}>Trazer os dados deste navegador para a conta</button>
          <button type="button" className="btn" onClick={() => motor.recusarOferta()}>Começar com a conta vazia</button>
        </section>
      </main>
    )
  }
  if (!sessao) return <p role="status" className="login-carregando">Carregando seus dados…</p>
  const somente = status === 'somente-leitura'
  return (
    <SyncCtx.Provider value={sync}>
      <StoreProvider key={sessao.n} initial={sessao.estado} chave={user.id} onSave={somente ? undefined : motor.aoMudar} somenteLeitura={somente}>
        {somente && (
          <div role="alert" className="aviso-nuvem">
            {LEITURA[leitura]}{' '}
            <button type="button" className="btn" onClick={tentarDeNovo}>Tentar de novo</button>
            {leitura === 'futuro' && <button type="button" className="btn" onClick={() => location.reload()}>Recarregar</button>}
          </div>
        )}
        {status === 'pendente' && (
          <div role="status" className="aviso-nuvem">
            {AVISO.pendente}{' '}<button type="button" className="btn" onClick={tentarDeNovo}>Tentar agora</button>
          </div>
        )}
        {conflito && (
          <div role="alert" className="aviso-nuvem" aria-labelledby="conflito-titulo">
            <strong id="conflito-titulo">Seus dados mudaram em outro aparelho.</strong> {AVISO.conflito}{' '}
            <button type="button" className="btn" onClick={() => motor.manterNuvem()}>Manter o que está na nuvem</button>
            <button type="button" className="btn btn--primary" onClick={() => motor.manterAparelho()}>Manter o deste aparelho</button>
          </div>
        )}
        {children}
      </StoreProvider>
    </SyncCtx.Provider>
  )
}
