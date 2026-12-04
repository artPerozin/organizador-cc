// Única porta para SweetAlert2: nenhum componente configura alertas por conta própria.
// Estilo por tokens (classes .fb-* em base.css), então acompanha o tema claro/escuro.
// Títulos sempre via `titleText` (texto puro): nomes digitados pelo usuário nunca viram HTML.
import Swal from 'sweetalert2'

const classes = {
  popup: 'fb-popup', title: 'fb-title', htmlContainer: 'fb-texto',
  confirmButton: 'btn btn--primary', cancelButton: 'btn', actions: 'fb-acoes',
}
const base = Swal.mixin({ customClass: classes, buttonsStyling: false, reverseButtons: true, focusCancel: true })

const toast = Swal.mixin({
  toast: true, position: 'bottom-end', showConfirmButton: false, timerProgressBar: true,
  customClass: { popup: 'fb-toast', title: 'fb-toast-titulo', timerProgressBar: 'fb-toast-barra' },
  didOpen: (el) => { el.addEventListener('mouseenter', Swal.stopTimer); el.addEventListener('mouseleave', Swal.resumeTimer) },
})

/** Pergunta antes de uma ação importante. Resolve true se o usuário confirmou. */
export async function confirmar(titulo: string, texto: string, rotuloConfirmar = 'Confirmar'): Promise<boolean> {
  const r = await base.fire({ titleText: titulo, text: texto, icon: 'question', showCancelButton: true, confirmButtonText: rotuloConfirmar, cancelButtonText: 'Cancelar' })
  return r.isConfirmed
}

/** Confirmação de exclusão: botão vermelho e foco no "Cancelar". */
export async function confirmarExclusao(titulo: string, texto: string): Promise<boolean> {
  const r = await base.fire({
    titleText: titulo, text: texto, icon: 'warning', showCancelButton: true, confirmButtonText: 'Excluir', cancelButtonText: 'Cancelar',
    customClass: { ...classes, confirmButton: 'btn btn--danger' },
  })
  return r.isConfirmed
}

/** Notificações discretas, sem interromper a navegação. */
export const sucesso = (titulo: string) => void toast.fire({ icon: 'success', titleText: titulo, timer: 2800 })
export const aviso = (titulo: string) => void toast.fire({ icon: 'info', titleText: titulo, timer: 4000 })

/** Erro que precisa ser lido: modal com a causa e o que fazer. */
export const erro = (titulo: string, texto: string) =>
  void base.fire({ icon: 'error', titleText: titulo, text: texto, confirmButtonText: 'Entendi' })
