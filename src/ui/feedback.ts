// Única porta para o SweetAlert2 (tematizado por tokens: classes .fb-* e variáveis --swal2-* em base.css).
// Texto sempre como texto: titleText/text; rótulos de botão (que o Swal põe como HTML) passam por escapar().
import Swal from 'sweetalert2'

/** Dentro de um <dialog> modal aberto o Swal precisa nascer dentro dele (top layer); fora disso ficaria atrás e inerte. */
const alvo = (): HTMLElement => [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].pop() ?? document.body
const escapar = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

const classes = {
  popup: 'fb-popup', icon: 'fb-icone', title: 'fb-titulo', htmlContainer: 'fb-texto', actions: 'fb-acoes',
  confirmButton: 'btn btn--primary', cancelButton: 'btn',
}
// Mesma ordem do Dialog: [Cancelar][Ação], à direita; foco no Cancelar.
const base = Swal.mixin({
  customClass: classes, buttonsStyling: false, reverseButtons: true, focusCancel: true,
  heightAuto: false, scrollbarPadding: false,
  showClass: { popup: 'fb-entra', icon: '' }, hideClass: { popup: 'fb-sai', icon: '' },
})

/** Pergunta antes de uma ação importante. Resolve true se o usuário confirmou. */
export async function confirmar(titulo: string, texto: string, rotuloConfirmar = 'Confirmar'): Promise<boolean> {
  const r = await base.fire({
    target: alvo(), icon: 'question', titleText: titulo, text: texto,
    showCancelButton: true, confirmButtonText: escapar(rotuloConfirmar), cancelButtonText: 'Cancelar',
  })
  return r.isConfirmed
}

/** Confirmação de exclusão: botão de perigo e foco no "Cancelar". */
export async function confirmarExclusao(titulo: string, texto: string): Promise<boolean> {
  const r = await base.fire({
    target: alvo(), icon: 'warning', titleText: titulo, text: texto,
    showCancelButton: true, confirmButtonText: 'Excluir', cancelButtonText: 'Cancelar',
    customClass: { ...classes, confirmButton: 'btn btn--danger' },
  })
  return r.isConfirmed
}

const pausar = (el: HTMLElement) => {
  for (const ev of ['mouseenter', 'focusin']) el.addEventListener(ev, () => Swal.stopTimer())
  for (const ev of ['mouseleave', 'focusout']) el.addEventListener(ev, () => Swal.resumeTimer())
}
const toastBase = Swal.mixin({
  toast: true, position: 'bottom-end', timer: 4000, timerProgressBar: true, showConfirmButton: false,
  customClass: {
    container: 'fb-toast-container', popup: 'fb-toast', icon: 'fb-icone', title: 'fb-toast-titulo',
    actions: 'fb-toast-acoes', confirmButton: 'btn btn--ghost fb-toast-acao', timerProgressBar: 'fb-toast-barra',
  },
  showClass: { popup: 'fb-toast-entra', icon: '' }, hideClass: { popup: 'fb-toast-sai', icon: '' },
  didOpen: pausar,
})

function mostrarToast(mensagem: string, icon?: 'success' | 'info', acao?: { rotulo: string; aoClicar: () => void }) {
  // Adia um ciclo: se a ação também fecha um Dialog, o toast nasce depois e não some junto com ele.
  setTimeout(() => {
    void toastBase.fire({
      target: alvo(), icon, titleText: mensagem,
      showConfirmButton: !!acao, confirmButtonText: acao ? escapar(acao.rotulo) : undefined,
    }).then((r) => { if (r.isConfirmed) acao?.aoClicar() })
  })
}

/** Aviso curto (4 s, barra de tempo, pausa no hover/foco). Com `acao`, mostra um botão como "Desfazer". */
export const toast = (mensagem: string, { acao }: { acao?: { rotulo: string; aoClicar: () => void } } = {}) =>
  mostrarToast(mensagem, undefined, acao)
export const sucesso = (titulo: string) => mostrarToast(titulo, 'success')
export const aviso = (titulo: string) => mostrarToast(titulo, 'info')

/** Erro que precisa ser lido: modal com a causa e o que fazer. */
export const erro = (titulo: string, texto: string) =>
  void base.fire({ target: alvo(), icon: 'error', titleText: titulo, text: texto, confirmButtonText: 'Entendi' })
