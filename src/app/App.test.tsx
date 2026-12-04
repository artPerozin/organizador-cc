import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { criarEstadoExemplo } from '@/data/seed'
import { CHAVE_PREFS, STORAGE_KEY } from '@/store/store'
import App from './App'

describe('App shell', () => {
  it('navega entre os 4 módulos e alterna o menu', async () => {
    render(<App initial={criarEstadoExemplo()} />)
    const nav = screen.getByRole('navigation', { name: 'Principal' })
    for (const nome of ['Grade da semana', 'Entregas e provas', 'Notas', 'Mapa de matérias']) {
      await userEvent.click(screen.getByRole('link', { name: nome }))
      expect(screen.getByRole('link', { name: nome })).toHaveAttribute('aria-current', 'page')
    }
    expect(nav).toHaveTextContent('Mapa de matérias') // aberto por padrão
    await userEvent.click(screen.getByRole('button', { name: 'Recolher menu' }))
    expect(nav).not.toHaveTextContent('Mapa de matérias')
    await userEvent.click(screen.getByRole('button', { name: 'Expandir menu' }))
    expect(nav).toHaveTextContent('Mapa de matérias')
  })
})

describe('tema', () => {
  it('alterna claro/escuro, aplica no <html> e persiste só nas preferências do aparelho', async () => {
    render(<App initial={criarEstadoExemplo()} />)
    expect(document.documentElement.dataset.theme).toBe('light')
    await userEvent.click(screen.getByRole('button', { name: 'Ativar modo escuro' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(JSON.parse(localStorage.getItem(CHAVE_PREFS)!).tema).toBe('escuro')
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull() // trocar tema não grava os dados
    expect(screen.getByRole('button', { name: 'Ativar modo claro' })).toHaveAttribute('aria-pressed', 'true')
  })
})
