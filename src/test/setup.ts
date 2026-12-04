import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

afterEach(() => { cleanup(); localStorage.clear() })

window.scrollTo = () => {} // jsdom não implementa; a casca volta ao topo ao trocar de rota
