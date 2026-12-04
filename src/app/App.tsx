import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { StoreProvider } from '@/store/store'
import type { AppState } from '@/domain/types'
import { AuthProvider, useAuth } from '@/auth/AuthProvider'
import { EstadoNuvem } from '@/auth/EstadoNuvem'
import { Login, NovaSenha } from '@/auth/Login'
import { Shell } from './Shell'
import { ErrorBoundary } from './ErrorBoundary'
import Hoje from '@/features/hoje'
import Curso from '@/features/curso'
import Semana from '@/features/semana'
import Entregas from '@/features/entregas'
import Notas from '@/features/notas'
import Disciplinas from '@/features/disciplinas'
import Ajustes from '@/features/ajustes'

function Rotas() {
  return (
    <HashRouter>
      <Shell>
        <Routes>
          <Route path="/hoje" element={<Hoje />} />
          <Route path="/semana" element={<Semana />} />
          <Route path="/entregas" element={<Entregas />} />
          <Route path="/notas" element={<Notas />} />
          <Route path="/disciplinas" element={<Disciplinas />} />
          <Route path="/disciplinas/:id" element={<Disciplinas />} />
          <Route path="/curso" element={<Curso />} />
          <Route path="/ajustes" element={<Ajustes />} />
          <Route path="/mapa" element={<Navigate to="/curso" replace />} />
          <Route path="*" element={<Navigate to="/hoje" replace />} />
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
