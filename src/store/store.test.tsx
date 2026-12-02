import { render, screen, act } from '@testing-library/react'
import { StoreProvider, useStore, STORAGE_KEY, carregar, materiasCursando } from './store'

function Probe() {
  const { state, update } = useStore()
  return <button onClick={() => update((s) => ({ ...s, semestre: { ...s.semestre, rotulo: '2027/1' } }))}>{state.semestre.rotulo}</button>
}

describe('store', () => {
  it('começa no seed, atualiza e persiste', async () => {
    render(<StoreProvider><Probe /></StoreProvider>)
    expect(screen.getByRole('button')).toHaveTextContent('2026/2')
    await act(async () => screen.getByRole('button').click())
    expect(screen.getByRole('button')).toHaveTextContent('2027/1')
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).semestre.rotulo).toBe('2027/1')
  })
  it('seed: 3 matérias cursando e JSON corrompido não quebra', () => {
    localStorage.setItem(STORAGE_KEY, '{lixo')
    expect(materiasCursando(carregar()).sort()).toEqual(['COM', 'EDA2', 'MFO'])
  })
})
