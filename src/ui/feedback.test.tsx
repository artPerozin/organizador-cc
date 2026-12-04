import { useState } from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Dialog } from './Dialog'
import { confirmar, confirmarExclusao, toast } from './feedback'

// jsdom não tem matchMedia (o Swal consulta ao desenhar ícones) nem innerText (o Swal escreve titleText assim).
beforeAll(() => {
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
  if (!('innerText' in HTMLElement.prototype)) {
    Object.defineProperty(HTMLElement.prototype, 'innerText', {
      configurable: true, get() { return this.textContent }, set(v: string) { this.textContent = v },
    })
  }
})

function Tela({ aoExcluir }: { aoExcluir: (ok: boolean) => void }) {
  const [aberto, setAberto] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setAberto(true)}>Abrir entrega</button>
      {aberto && (
        <Dialog titulo="Editar entrega" onFechar={() => setAberto(false)}>
          <button type="button" onClick={async () => aoExcluir(await confirmarExclusao('Excluir "Lista 5"?', 'A entrega some do quadro.'))}>
            Excluir entrega
          </button>
        </Dialog>
      )}
    </>
  )
}

describe('confirmação por cima de um Dialog aberto', () => {
  it('nasce dentro do <dialog> (top layer), recebe o foco e, ao cancelar, devolve o foco ao botão do diálogo', async () => {
    const u = userEvent.setup()
    const aoExcluir = vi.fn()
    render(<Tela aoExcluir={aoExcluir} />)
    await u.click(screen.getByRole('button', { name: 'Abrir entrega' }))
    const dialogo = screen.getByRole('dialog', { name: 'Editar entrega' })
    const excluir = within(dialogo).getByRole('button', { name: 'Excluir entrega' })
    await u.click(excluir)

    const confirmacao = await screen.findByRole('dialog', { name: 'Excluir "Lista 5"?' })
    expect(dialogo).toContainElement(confirmacao) // dentro do <dialog open>: mesma top layer, por cima e clicável
    expect(confirmacao).toHaveTextContent('A entrega some do quadro.')
    const cancelar = within(confirmacao).getByRole('button', { name: 'Cancelar' })
    // foco dentro da confirmação (no navegador cai no "Cancelar"; jsdom não tem layout e o Swal foca o próprio popup)
    await waitFor(() => expect(confirmacao).toContainElement(document.activeElement as HTMLElement))
    // mesma ordem do Dialog: [Cancelar][Excluir]
    expect(within(confirmacao).getAllByRole('button').map((b) => b.textContent)).toEqual(['Cancelar', 'Excluir'])

    await u.click(cancelar)
    await waitFor(() => expect(aoExcluir).toHaveBeenCalledWith(false))
    await waitFor(() => expect(excluir).toHaveFocus())
    expect(screen.getByRole('dialog', { name: 'Editar entrega' })).toBeInTheDocument() // o diálogo de baixo continua aberto
  })

  it('confirmar resolve true no botão de ação e mostra texto como texto (nunca HTML)', async () => {
    const u = userEvent.setup()
    const p = confirmar('<b>Tirar</b> de Cursando?', '<i>dados</i> mantidos', 'Tirar <de> Cursando')
    const c = await screen.findByRole('dialog', { name: '<b>Tirar</b> de Cursando?' })
    expect(c.querySelector('b, i')).toBeNull()
    await u.click(within(c).getByRole('button', { name: 'Tirar <de> Cursando' }))
    await expect(p).resolves.toBe(true)
  })
})

describe('toast', () => {
  it('mostra a mensagem com a ação "Desfazer" e chama aoClicar', async () => {
    const u = userEvent.setup()
    const desfazer = vi.fn()
    toast('"Lista 5" excluída.', { acao: { rotulo: 'Desfazer', aoClicar: desfazer } })
    const t = await screen.findByText('"Lista 5" excluída.')
    await u.click(within(t.closest('.swal2-popup') as HTMLElement).getByRole('button', { name: 'Desfazer' }))
    await waitFor(() => expect(desfazer).toHaveBeenCalledTimes(1))
  })
})
