import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'

beforeEach(() => { window.location.hash = '' })

describe('casca', () => {
  it('abre em Hoje e navega pelos destinos, com document.title por rota', async () => {
    render(<App />)
    await waitFor(() => expect(window.location.hash).toBe('#/hoje'))
    expect(screen.getByRole('heading', { level: 1, name: 'Hoje' })).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Principal' })
    for (const nome of ['Semana', 'Entregas', 'Notas', 'Disciplinas', 'Curso', 'Ajustes', 'Hoje']) {
      await userEvent.click(within(nav).getByRole('link', { name: nome }))
      expect(within(nav).getByRole('link', { name: nome })).toHaveAttribute('aria-current', 'page')
      expect(document.title).toBe(`${nome} · Organizador CC`)
    }
  })

  it('#/mapa redireciona para #/curso (Mapa)', async () => {
    window.location.hash = '#/mapa'
    render(<App />)
    await waitFor(() => expect(window.location.hash).toBe('#/curso'))
    expect(screen.getByRole('heading', { level: 1, name: 'Mapa de matérias' })).toBeInTheDocument()
  })

  it('recolhe e expande a barra lateral, mantendo os nomes acessíveis', async () => {
    render(<App />)
    const nav = screen.getByRole('navigation', { name: 'Principal' })
    await userEvent.click(screen.getByRole('button', { name: 'Recolher menu' }))
    expect(within(nav).getByRole('link', { name: 'Entregas' })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('organizador-cc:v1')!).prefs.navAberta).toBe(false)
    await userEvent.click(screen.getByRole('button', { name: 'Expandir menu' }))
    expect(screen.getByRole('button', { name: 'Recolher menu' })).toBeInTheDocument()
  })

  it('folha "Mais" leva a Disciplinas, Curso e Ajustes', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Mais' }))
    const folha = screen.getByRole('dialog', { name: 'Mais' })
    expect(within(folha).getAllByRole('link').map((l) => l.textContent)).toEqual(['Disciplinas', 'Curso', 'Ajustes'])
    await userEvent.click(within(folha).getByRole('link', { name: 'Curso' }))
    expect(screen.queryByRole('dialog', { name: 'Mais' })).toBeNull()
    expect(window.location.hash).toBe('#/curso')
  })

  it('link "Pular para o conteúdo" leva o foco ao conteúdo', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('link', { name: 'Pular para o conteúdo' }))
    expect(document.getElementById('conteudo')).toHaveFocus()
  })
})

describe('tema', () => {
  it('"Tema escuro" com aria-pressed: aplica no <html> e persiste', async () => {
    render(<App />)
    const nav = screen.getByRole('navigation', { name: 'Principal' })
    const botao = within(nav).getByRole('button', { name: 'Tema escuro' })
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(botao).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(botao)
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(botao).toHaveAttribute('aria-pressed', 'true')
    expect(JSON.parse(localStorage.getItem('organizador-cc:v1')!).prefs.tema).toBe('escuro')
  })
})
