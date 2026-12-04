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

describe('store: formato inválido', () => {
  it('JSON válido porém malformado cai no estado inicial; prefs parcial é completada', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, entregas: null }))
    expect(carregar().entregas).toHaveLength(7)
    const base = carregar()
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...base, prefs: { mapa: 'area' } }))
    expect(carregar().prefs).toMatchObject({ mapa: 'area', semana: 'grade', navAberta: true })
  })

  it('preferência antiga entregas="lista" vira "quadro"', () => {
    const base = carregar()
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...base, prefs: { ...base.prefs, entregas: 'lista' } }))
    expect(carregar().prefs.entregas).toBe('quadro')
  })
})
