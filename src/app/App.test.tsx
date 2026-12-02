import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'

describe('App shell', () => {
  it('navega entre os 4 módulos e alterna o menu', async () => {
    render(<App />)
    const nav = screen.getByRole('navigation', { name: 'Principal' })
    for (const nome of ['Grade da semana', 'Entregas e provas', 'Notas', 'Mapa de matérias']) {
      await userEvent.click(screen.getByRole('link', { name: nome }))
      expect(screen.getByRole('link', { name: nome })).toHaveAttribute('aria-current', 'page')
    }
    await userEvent.click(screen.getByRole('button', { name: 'Expandir menu' }))
    expect(nav).toHaveTextContent('Mapa de matérias')
  })
})
