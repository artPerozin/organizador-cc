import { useEffect, useRef, type ReactNode } from 'react'

/** Modal nativo (<dialog>): foco preso, Esc fecha e o foco volta ao elemento que abriu. */
export function Modal({ titulo, onFechar, children }: { titulo: string; onFechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    const origem = document.activeElement as HTMLElement | null
    if (d && !d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', '') } // sem showModal (jsdom): só abre
    return () => origem?.focus?.()
  }, [])
  return (
    <dialog ref={ref} className="modal" aria-label={titulo} onClose={onFechar}
      onMouseDown={(e) => { if (e.target === ref.current) onFechar() }}>
      <div className="modal-corpo">{children}</div>
    </dialog>
  )
}
