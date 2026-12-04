import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Button } from './Button'
import { cx } from './cx'

const PRIMEIRO_CAMPO = ['input:not([type=hidden]):not(:disabled)', 'select:not(:disabled)', 'textarea:not(:disabled)']
  .map((s) => `.dlg-corpo ${s}`).join(', ')

/**
 * O único diálogo do app (<dialog> nativo com showModal = top layer): título, corpo rolável, rodapé fixo
 * [Excluir · · · Cancelar Salvar]. Foco no primeiro campo; Esc/fundo/✕ fecham com animação de saída; o foco volta a quem abriu.
 * Abaixo de 900 px vira folha inferior. Um botão com `data-fechar` (ex.: Cancelar) fecha com a animação de saída.
 */
export function Dialog({ titulo, onFechar, rodape, ocultarTitulo, className, children }: {
  titulo: string
  onFechar: () => void
  rodape?: ReactNode
  /** sem cabeçalho visível (o conteúdo já traz o título); `titulo` vira aria-label */
  ocultarTitulo?: boolean
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [origem] = useState(() => document.activeElement as HTMLElement | null)
  const tituloId = useId()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', '') } // jsdom não tem showModal
    d.querySelector<HTMLElement>(PRIMEIRO_CAMPO)?.focus()
    return () => {
      // Enquanto o <dialog> modal existe o resto da página é inerte; tenta já e de novo depois que ele sair do DOM.
      origem?.focus()
      setTimeout(() => { if (origem?.isConnected && document.activeElement !== origem) origem.focus() })
    }
  }, [origem])

  const fechar = () => {
    const d = ref.current
    if (!d || 'saindo' in d.dataset) return
    d.dataset.saindo = ''
    Promise.allSettled((d.getAnimations?.() ?? []).map((a) => a.finished)).then(onFechar)
  }

  return (
    <dialog ref={ref} className={cx('dlg', className)}
      aria-labelledby={ocultarTitulo ? undefined : tituloId} aria-label={ocultarTitulo ? titulo : undefined}
      onCancel={(e) => { e.preventDefault(); if (!e.currentTarget.querySelector('.swal2-container')) fechar() }}
      onClose={onFechar} // fechamento nativo que escapou do cancel
      onMouseDown={(e) => { if (e.target === e.currentTarget) fechar() }}
      onClick={(e) => { if ((e.target as Element).closest('[data-fechar]')) fechar() }}>
      {!ocultarTitulo && (
        <div className="dlg-cab">
          <h2 id={tituloId}>{titulo}</h2>
          <Button variante="ghost" icone="fechar" aria-label="Fechar" onClick={fechar} />
        </div>
      )}
      <div className="dlg-corpo">{children}</div>
      {rodape && <div className="dlg-rodape">{rodape}</div>}
    </dialog>
  )
}
