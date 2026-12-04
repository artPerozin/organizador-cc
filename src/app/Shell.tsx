import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { NavLink, useLocation } from 'react-router-dom'
import { useStore } from '@/store/store'
import { useAuth } from '@/auth/AuthProvider'
import { IndicadorSync } from '@/auth/IndicadorSync'
import { Dialog } from '@/ui/Dialog'
import { Icon, type NomeIcone } from '@/ui/Icon'

interface Destino { to: string; nome: string; icone: NomeIcone; extra?: boolean }
// extra = no mobile fica na folha "Mais" (a tab bar tem 5 itens: Hoje, Semana, Entregas, Notas, Mais)
const DESTINOS: Destino[] = [
  { to: '/hoje', nome: 'Hoje', icone: 'hoje' },
  { to: '/semana', nome: 'Semana', icone: 'semana' },
  { to: '/entregas', nome: 'Entregas', icone: 'entregas' },
  { to: '/notas', nome: 'Notas', icone: 'notas' },
  { to: '/disciplinas', nome: 'Disciplinas', icone: 'disciplinas', extra: true },
  { to: '/curso', nome: 'Curso', icone: 'curso', extra: true },
]
const AJUSTES: Destino = { to: '/ajustes', nome: 'Ajustes', icone: 'ajustes' }
const NA_FOLHA = [...DESTINOS.filter((d) => d.extra), AJUSTES]
const NOME_DA_ROTA = Object.fromEntries([...DESTINOS, AJUSTES].map((d) => [d.to.slice(1), d.nome]))

export function Shell({ children }: { children: ReactNode }) {
  const { state, update } = useStore()
  const { configurado, user, sair } = useAuth()
  const { pathname } = useLocation()
  const [mais, setMais] = useState(false)
  const aberta = state.prefs.navAberta
  const escuro = state.prefs.tema === 'escuro'
  const secao = pathname.split('/')[1]

  useLayoutEffect(() => { document.documentElement.dataset.theme = escuro ? 'dark' : 'light' }, [escuro])
  useEffect(() => {
    const nome = NOME_DA_ROTA[secao]
    document.title = nome ? `${nome} · Organizador CC` : 'Organizador CC'
  }, [secao])
  useEffect(() => { window.scrollTo(0, 0) }, [pathname]) // lista → detalhe não herda a rolagem da tela anterior

  const alternarTema = () => {
    const aplicar = () => flushSync(() => update((s) => ({ ...s, prefs: { ...s.prefs, tema: escuro ? 'claro' : 'escuro' } })))
    // cross-fade de cores (View Transitions) quando o navegador tem; senão troca direto
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(aplicar)
    else aplicar()
  }
  const tema = (className: string) => (
    <button type="button" className={className} aria-pressed={escuro} onClick={alternarTema}>
      <Icon nome="lua" /><span className="nav-rot">Tema escuro</span><span className="chave" aria-hidden="true" />
    </button>
  )
  const link = (d: Destino) => (
    <NavLink to={d.to} className="nav-link" title={aberta ? undefined : d.nome}>
      <Icon nome={d.icone} /><span className="nav-rot">{d.nome}</span>
    </NavLink>
  )

  return (
    <div className={aberta ? 'shell' : 'shell shell--recolhida'}>
      <a className="pular" href="#conteudo" onClick={(e) => { e.preventDefault(); document.getElementById('conteudo')?.focus() }}>
        Pular para o conteúdo
      </a>
      <nav className="nav" aria-label="Principal">
        <div className="nav-marca" aria-hidden="true">
          <span className="logo">cc</span><span className="nav-nome">Organizador</span>
        </div>
        <ul className="nav-lista">
          {DESTINOS.map((d) => <li key={d.to} className={d.extra ? 'nav-item nav-item--extra' : 'nav-item'}>{link(d)}</li>)}
          <li className="nav-item nav-item--mais">
            <button type="button" className="nav-link" aria-haspopup="dialog" aria-expanded={mais}
              data-ativo={NA_FOLHA.some((d) => d.to.slice(1) === secao) || undefined} onClick={() => setMais(true)}>
              <Icon nome="mais" /><span className="nav-rot">Mais</span>
            </button>
          </li>
        </ul>
        <div className="nav-rodape">
          <span className="t-eyebrow nav-semestre"><span className="sr-only">Semestre </span>{state.semestre.rotulo}</span>
          {configurado && user && <span className="nav-user" title={user.email}>{user.email}</span>}
          <IndicadorSync className="t-eyebrow nav-sync" />
          {link(AJUSTES)}
          {tema('nav-link')}
          {configurado && user && (
            <button type="button" className="nav-link" title={aberta ? undefined : 'Sair'} onClick={sair}>
              <Icon nome="sair" /><span className="nav-rot">Sair</span>
            </button>
          )}
          <button type="button" className="nav-link" title={aberta ? undefined : 'Expandir menu'}
            onClick={() => update((s) => ({ ...s, prefs: { ...s.prefs, navAberta: !aberta } }))}>
            <Icon nome={aberta ? 'seta-esq' : 'seta-dir'} /><span className="nav-rot">{aberta ? 'Recolher menu' : 'Expandir menu'}</span>
          </button>
        </div>
      </nav>
      <div className="shell-main" id="conteudo" tabIndex={-1}>{children}</div>
      {mais && (
        <Dialog titulo="Mais" onFechar={() => setMais(false)}>
          <ul className="mais-lista">
            {NA_FOLHA.map((d) => (
              <li key={d.to}>
                <NavLink to={d.to} className="mais-link" onClick={() => setMais(false)}><Icon nome={d.icone} />{d.nome}</NavLink>
              </li>
            ))}
            <li>{tema('mais-link')}</li>
            {configurado && user && (
              <li><button type="button" className="mais-link" onClick={sair}><Icon nome="sair" />Sair</button></li>
            )}
          </ul>
        </Dialog>
      )}
    </div>
  )
}
