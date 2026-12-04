import { useLayoutEffect, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { useStore } from '@/store/store'
import { useAuth } from '@/auth/AuthProvider'

const ic = (d: ReactNode) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
)
const ITENS = [
  { to: '/mapa', nome: 'Mapa de matérias', icone: ic(<><rect x="3" y="3" width="7" height="5" rx="1" /><rect x="14" y="16" width="7" height="5" rx="1" /><path d="M6.5 8v4h11v4" /></>) },
  { to: '/semana', nome: 'Grade da semana', icone: ic(<><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" /></>) },
  { to: '/entregas', nome: 'Entregas e provas', icone: ic(<><path d="M10 6h10M10 12h10M10 18h10" /><path d="M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17" /></>) },
  { to: '/notas', nome: 'Notas', icone: ic(<path d="M5 20V11M11 20V5M17 20v-6M3 20h18" />) },
]

export function Shell({ children }: { children: ReactNode }) {
  const { state, update } = useStore()
  const { configurado, user, sair } = useAuth()
  const aberta = state.prefs.navAberta
  const escuro = state.prefs.tema === 'escuro'
  useLayoutEffect(() => { document.documentElement.dataset.theme = escuro ? 'dark' : 'light' }, [escuro])
  const alternarTema = () => {
    const h = document.documentElement
    h.classList.add('tema-anim'); setTimeout(() => h.classList.remove('tema-anim'), 420)
    update((s) => ({ ...s, prefs: { ...s.prefs, tema: escuro ? 'claro' : 'escuro' } }))
  }
  return (
    <div className={aberta ? 'shell shell--wide' : 'shell'}>
      <nav className="nav" aria-label="Principal">
        <div className="nav-marca" aria-hidden="true">
          <span className="nav-logo">{ic(<><path d="M5 12l4 4 10-10" /></>)}</span>
          {aberta && <span className="nav-nome">Organizador CC</span>}
        </div>
        {ITENS.map((i) => (
          <NavLink key={i.to} to={i.to} aria-label={i.nome} title={i.nome}>{i.icone}{aberta && <span>{i.nome}</span>}</NavLink>
        ))}
        <div className="nav-rodape">
          {configurado && user && aberta && <span className="nav-user" title={user.email}>{user.email}</span>}
          <button type="button" className="theme-btn" onClick={alternarTema} aria-pressed={escuro}
            aria-label={escuro ? 'Ativar modo claro' : 'Ativar modo escuro'} title={escuro ? 'Modo claro' : 'Modo escuro'}>
            {ic(escuro ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></> : <path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" />)}
            {aberta && <span>{escuro ? 'Modo claro' : 'Modo escuro'}</span>}
          </button>
          {configurado && user && (
            <button type="button" onClick={sair} aria-label="Sair" title="Sair">
              {ic(<path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9" />)}{aberta && <span>Sair</span>}
            </button>
          )}
          <button type="button" className="nav-toggle" aria-label={aberta ? 'Recolher menu' : 'Expandir menu'} title={aberta ? 'Recolher menu' : 'Expandir menu'}
            onClick={() => update((s) => ({ ...s, prefs: { ...s.prefs, navAberta: !aberta } }))}>
            {ic(<path d={aberta ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} />)}{aberta && <span>Recolher</span>}
          </button>
        </div>
      </nav>
      <div className="shell-main">{children}</div>
    </div>
  )
}
