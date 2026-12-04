import type { ReactNode } from 'react'
import { Dialog } from './Dialog'

/** Compatibilidade com as telas atuais: Dialog sem cabeçalho (o conteúdo já traz título e botões). Telas novas usam Dialog. */
export function Modal({ titulo, onFechar, children }: { titulo: string; onFechar: () => void; children: ReactNode }) {
  return <Dialog titulo={titulo} onFechar={onFechar} ocultarTitulo>{children}</Dialog>
}
