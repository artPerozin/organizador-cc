import { aviso, sucesso } from './feedback'

describe('feedback', () => {
  it('texto do usuário aparece como texto, nunca como HTML', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }))
    sucesso('Cartão "<b>negrito</b><img src=x onerror=alert(1)>" adicionado.')
    const titulo = await vi.waitFor(() => {
      const t = document.querySelector<HTMLElement>('.swal2-title')
      if (!t) throw new Error('sem toast')
      return t
    })
    expect(titulo.querySelector('b, img')).toBeNull() // com `title` (HTML) o <b> e o <img onerror> entravam no DOM
    expect(titulo.innerText).toContain('<b>negrito</b>') // titleText → innerText (o jsdom não deriva textContent dele)
    aviso('ok') // não quebra
  })
})
