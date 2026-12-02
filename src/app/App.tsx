import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { StoreProvider } from '@/store/store'
import type { AppState } from '@/domain/types'
import { Shell } from './Shell'
import Mapa from '@/features/mapa'
import Semana from '@/features/semana'
import Entregas from '@/features/entregas'
import Notas from '@/features/notas'

export default function App({ initial }: { initial?: AppState }) {
  return (
    <StoreProvider initial={initial}>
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
    </StoreProvider>
  )
}
