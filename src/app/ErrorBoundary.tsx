import { Component, type ReactNode } from 'react'
import { baixar, exportarBackup } from '@/lib/backup'
import { estadoEmMemoria } from '@/store/store'

/** O que der para salvar: o estado em memória; se a tela quebrou antes dele existir, tudo o que o app guardou neste navegador. */
function dadosParaBaixar(): string {
  const s = estadoEmMemoria()
  if (s) return exportarBackup(s)
  const local: Record<string, string> = {}
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k?.startsWith('organizador-cc')) local[k] = localStorage.getItem(k) ?? ''
    }
  } catch { /* storage indisponível */ }
  return JSON.stringify({ exportadoEm: new Date().toISOString(), local }, null, 2)
}

/** Se uma tela quebrar, mostra o que fazer em vez de uma página em branco. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { erro: boolean }> {
  state = { erro: false }
  static getDerivedStateFromError() { return { erro: true } }
  render() {
    if (!this.state.erro) return this.props.children
    return (
      <main className="page" role="alert">
        <h1>Algo deu errado nesta tela</h1>
        <p>Seus dados continuam guardados. Baixe uma cópia por segurança e recarregue a página.</p>
        <p className="row">
          <button type="button" className="btn btn--primary"
            onClick={() => baixar(`organizador-cc-${new Date().toISOString().slice(0, 10)}.json`, dadosParaBaixar())}>
            Baixar meus dados (JSON)
          </button>
          <button type="button" className="btn" onClick={() => location.reload()}>Recarregar</button>
        </p>
      </main>
    )
  }
}
