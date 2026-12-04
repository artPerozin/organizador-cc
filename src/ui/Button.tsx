import type { ComponentProps } from 'react'
import { cx } from './cx'
import { Icon, type NomeIcone } from './Icon'

export type Variante = 'primary' | 'secondary' | 'ghost' | 'danger'

/**
 * Botão do sistema (44 px). Rótulo = verbo + objeto ("Salvar aula"). Só-ícone: passe `aria-label`; ele vira também `title`.
 * Ex.: <Button variante="primary" icone="adicionar">Nova entrega</Button> · <Button icone="fechar" aria-label="Fechar" variante="ghost" />
 */
export function Button({ variante = 'secondary', icone, className, children, type = 'button', ...resto }:
  ComponentProps<'button'> & { variante?: Variante; icone?: NomeIcone }) {
  const soIcone = !children && !!icone
  return (
    <button type={type} title={soIcone ? resto['aria-label'] : undefined} {...resto}
      className={cx('btn', variante !== 'secondary' && `btn--${variante}`, soIcone && 'btn--icon', className)}>
      {icone && <Icon nome={icone} />}
      {children}
    </button>
  )
}
