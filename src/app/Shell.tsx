import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { useStore } from '@/store/store'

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
  const aberta = state.prefs.navAberta
  return (
    <div className={aberta ? 'shell shell--wide' : 'shell'}>
      <nav className="nav" aria-label="Principal">
        {ITENS.map((i) => (
          <NavLink key={i.to} to={i.to} aria-label={i.nome} title={i.nome}>{i.icone}{aberta && <span>{i.nome}</span>}</NavLink>
        ))}
        <hr />
        <button type="button" className="nav-toggle" aria-label={aberta ? 'Recolher menu' : 'Expandir menu'} title={aberta ? 'Recolher menu' : 'Expandir menu'}
          onClick={() => update((s) => ({ ...s, prefs: { ...s.prefs, navAberta: !aberta } }))}>
          {ic(<path d={aberta ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} />)}{aberta && <span>Recolher</span>}
        </button>
      </nav>
      <header className="topbar">Organizador CC</header>
      {children}
    </div>
  )
}
