import { useEffect, useState } from 'react'
import { hoje } from './datas'

/** "Hoje" reativo: re-renderiza na virada do dia sem exigir interação (confere a cada minuto). */
export function useHoje(): string {
  const [d, setD] = useState(hoje)
  useEffect(() => {
    const t = setInterval(() => setD((atual) => { const n = hoje(); return n === atual ? atual : n }), 60_000)
    return () => clearInterval(t)
  }, [])
  return d
}
