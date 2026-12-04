import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { StoreProvider } from '@/store/store'
import type { AppState } from '@/domain/types'
import { AuthProvider, useAuth } from '@/auth/AuthProvider'
import { EstadoNuvem } from '@/auth/EstadoNuvem'
import { Login, NovaSenha } from '@/auth/Login'
import { Shell } from './Shell'
import { ErrorBoundary } from './ErrorBoundary'
import Mapa from '@/features/mapa'
import Semana from '@/features/semana'
import Entregas from '@/features/entregas'
import Notas from '@/features/notas'

function Rotas() {
  return (
    <HashRouter>
      <Shell>
        <Routes>
          <Route path="/mapa" element={<Mapa />} />
          <Route path="/semana" element={<Semana />} />
          <Route path="/entregas" element={<Entregas />} />
          <Route path="/notas" element={<Notas />} />
          <Route path="*" element={<Navigate to="/mapa" replace />} />
        </Routes>
      </Shell>
    </HashRouter>
  )
}

/** Sem Supabase configurado: modo local (como antes). Configurado: exige login e guarda os dados por conta. */
function Porteiro({ initial }: { initial?: AppState }) {
  const { configurado, carregando, user, recuperandoSenha } = useAuth()
  if (!configurado) return <StoreProvider initial={initial}><Rotas /></StoreProvider>
  if (carregando) return <p role="status" className="login-carregando">Carregando…</p>
  if (!user) return <Login />
  if (recuperandoSenha) return <NovaSenha />
  return <EstadoNuvem key={user.id} user={user}><Rotas /></EstadoNuvem>
}

export default function App({ initial }: { initial?: AppState }) {
  return <ErrorBoundary><AuthProvider><Porteiro initial={initial} /></AuthProvider></ErrorBoundary>
}
