import { useState } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Dialog } from './Dialog'
import { Field, Input } from './Field'
import { Button } from './Button'

function Tela() {
  const [aberto, setAberto] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setAberto(true)}>Nova aula</button>
      {aberto && (
        <Dialog titulo="Nova aula" onFechar={() => setAberto(false)}
          rodape={<><Button data-fechar>Cancelar</Button><Button variante="primary">Salvar aula</Button></>}>
          <Field rotulo="Sala" erro="Informe a sala."><Input /></Field>
        </Dialog>
      )}
    </>
  )
}

describe('Dialog', () => {
  it('abre com título, foco no primeiro campo, erro ligado ao campo; fecha e devolve o foco', async () => {
    const u = userEvent.setup()
    render(<Tela />)
    const abrir = screen.getByRole('button', { name: 'Nova aula' })
    await u.click(abrir)
    const d = screen.getByRole('dialog', { name: 'Nova aula' })
    const sala = screen.getByRole('textbox', { name: 'Sala' })
    expect(sala).toHaveFocus() // não o "Fechar" do cabeçalho
    expect(sala).toHaveAttribute('aria-invalid', 'true')
    expect(sala).toHaveAccessibleDescription('Informe a sala.')
    expect(d).toContainElement(screen.getByRole('button', { name: 'Fechar' }))

    await u.click(screen.getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(abrir).toHaveFocus())
  })
})
