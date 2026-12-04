import { memo } from 'react'
import { render, screen, act } from '@testing-library/react'
import { criarEstadoExemplo } from '@/data/seed'
import type { AppState } from '@/domain/types'
import { CHAVE_PREFS, STORAGE_KEY, StoreProvider, carregar, chaveDados, materiasCursando, semPrefs, useStore } from './store'

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 2, 10, 6)) })
afterEach(() => vi.useRealTimers())

function Probe() {
  const { state, update } = useStore()
  return (
    <>
      <button onClick={() => update((s) => ({ ...s, semestre: { ...s.semestre, rotulo: '2027/1' } }))}>{state.semestre.rotulo}</button>
      <button onClick={() => update((s) => ({ ...s, prefs: { ...s.prefs, tema: 'escuro' } }))}>tema {state.prefs.tema}</button>
      <span data-testid="n">{materiasCursando(state).length}</span>
    </>
  )
}
const salvo = (k = STORAGE_KEY) => JSON.parse(localStorage.getItem(k) ?? 'null')
const v1 = () => ({ ...semPrefs(criarEstadoExemplo()), v: 1, semestre: { rotulo: '2026/2', inicio: '', fim: '' }, prefs: { mapa: 'area', entregas: 'lista' } })

describe('store: carga', () => {
  it('navegador novo começa vazio (sem exemplo), com o semestre da data atual', () => {
    render(<StoreProvider><Probe /></StoreProvider>)
    expect(screen.getByRole('button', { name: '2026/2' })).toBeInTheDocument()
    expect(screen.getByTestId('n')).toHaveTextContent('0')
  })

  it('lê a chave antiga v1 (migrando) sem apagá-la; grava só na chave nova', async () => {
    localStorage.setItem('organizador-cc:v1', JSON.stringify(v1()))
    render(<StoreProvider><Probe /></StoreProvider>)
    expect(screen.getByTestId('n')).toHaveTextContent('3')
    await act(async () => screen.getByRole('button', { name: '2026/2' }).click())
    expect(salvo()).toMatchObject({ v: 2, semestre: { id: 'sem-2026-2', rotulo: '2027/1' } })
    expect(salvo().prefs).toBeUndefined()
    expect(salvo('organizador-cc:v1').v).toBe(1) // a antiga fica
  })

  it('com `chave` (conta), usa organizador-cc:<uid> e lê organizador-cc:v1:<uid>', () => {
    localStorage.setItem('organizador-cc:v1:u1', JSON.stringify(v1()))
    expect(chaveDados('u1')).toBe('organizador-cc:u1')
    expect(materiasCursando(carregar('u1')).sort()).toEqual(['COM', 'EDA2', 'MFO'])
    expect(carregar('outra').entregas).toEqual([])
  })

  it('JSON corrompido abre vazio e o original é guardado antes da 1ª gravação', async () => {
    localStorage.setItem(STORAGE_KEY, '{lixo')
    render(<StoreProvider><Probe /></StoreProvider>)
    expect(screen.getByTestId('n')).toHaveTextContent('0')
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{lixo') // montagem não grava
    await act(async () => screen.getByRole('button', { name: '2026/2' }).click())
    expect(localStorage.getItem(`${STORAGE_KEY}:ilegivel`)).toBe('{lixo')
    expect(salvo().semestre.rotulo).toBe('2027/1')
  })

  it('dados de versão futura não são sobrescritos (somente leitura, com aviso)', async () => {
    const futuro = JSON.stringify({ v: 99, coisa: 1 })
    localStorage.setItem(STORAGE_KEY, futuro)
    render(<StoreProvider><Probe /></StoreProvider>)
    expect(screen.getByRole('alert')).toHaveTextContent('versão mais nova')
    await act(async () => screen.getByRole('button', { name: '2026/2' }).click())
    expect(localStorage.getItem(STORAGE_KEY)).toBe(futuro)
  })

  it('preferências: chave própria vence; parcial é completada; "lista" vira "quadro"', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(semPrefs(criarEstadoExemplo())))
    localStorage.setItem(CHAVE_PREFS, JSON.stringify({ mapa: 'area', entregas: 'lista' }))
    expect(carregar().prefs).toMatchObject({ mapa: 'area', semana: 'grade', navAberta: true, entregas: 'quadro' })
  })
})

describe('store: gravação', () => {
  it('montagem não grava nem chama onSave; mudança de dados grava e chama onSave (sem prefs)', async () => {
    const onSave = vi.fn()
    render(<StoreProvider initial={criarEstadoExemplo()} chave="u1" onSave={onSave}><Probe /></StoreProvider>)
    expect(onSave).not.toHaveBeenCalled()
    expect(localStorage.length).toBe(0)
    await act(async () => screen.getByRole('button', { name: '2026/2' }).click())
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave.mock.calls[0][0]).not.toHaveProperty('prefs')
    expect(onSave.mock.calls[0][0].semestre.rotulo).toBe('2027/1')
    expect(salvo('organizador-cc:u1').semestre.rotulo).toBe('2027/1')
  })

  it('somenteLeitura: mudança fica só na memória (sem cópia local, sem onSave)', async () => {
    const onSave = vi.fn()
    render(<StoreProvider initial={criarEstadoExemplo()} chave="u1" onSave={onSave} somenteLeitura><Probe /></StoreProvider>)
    await act(async () => screen.getByRole('button', { name: '2026/2' }).click())
    expect(screen.getByRole('button', { name: '2027/1' })).toBeInTheDocument()
    expect(onSave).not.toHaveBeenCalled()
    expect(localStorage.getItem('organizador-cc:u1')).toBeNull()
  })

  it('trocar preferência grava só a chave de prefs e não chama onSave', async () => {
    const onSave = vi.fn()
    render(<StoreProvider initial={criarEstadoExemplo()} onSave={onSave}><Probe /></StoreProvider>)
    await act(async () => screen.getByRole('button', { name: /^tema/ }).click())
    expect(screen.getByRole('button', { name: 'tema escuro' })).toBeInTheDocument()
    expect(onSave).not.toHaveBeenCalled()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
    expect(salvo(CHAVE_PREFS).tema).toBe('escuro')
  })

  it('evento storage (outra aba) reflete dados e prefs no modo local, sem regravar', async () => {
    render(<StoreProvider initial={criarEstadoExemplo()}><Probe /></StoreProvider>)
    const outra: AppState = { ...criarEstadoExemplo(), semestre: { id: 'x', rotulo: '2030/1', inicio: '', fim: '' } }
    const texto = JSON.stringify(semPrefs(outra))
    localStorage.setItem(STORAGE_KEY, texto)
    const set = vi.spyOn(Storage.prototype, 'setItem')
    await act(async () => { window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: texto })) })
    expect(screen.getByRole('button', { name: '2030/1' })).toBeInTheDocument()
    await act(async () => { window.dispatchEvent(new StorageEvent('storage', { key: CHAVE_PREFS, newValue: JSON.stringify({ tema: 'escuro' }) })) })
    expect(screen.getByRole('button', { name: 'tema escuro' })).toBeInTheDocument()
    expect(set.mock.calls.filter(([k]) => k === STORAGE_KEY)).toHaveLength(0)
    set.mockRestore()
  })

  it('value do Context é estável: re-render do pai sem mudança não re-renderiza consumidores', async () => {
    let renders = 0
    const Consumidor = memo(function Consumidor() { useStore(); renders++; return null })
    const { rerender } = render(<StoreProvider initial={criarEstadoExemplo()}><Consumidor /></StoreProvider>)
    rerender(<StoreProvider initial={criarEstadoExemplo()}><Consumidor /></StoreProvider>)
    expect(renders).toBe(1)
  })
})
