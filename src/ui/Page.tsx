import type { ComponentProps, ReactNode } from 'react'
import { cx } from './cx'

/** Raiz de toda tela: <main class="page">. O conteúdo entra com fade + 8 px (catálogo de movimento). */
export function Page({ className, ...resto }: ComponentProps<'main'>) {
  return <main {...resto} className={cx('page', className)} />
}

/**
 * Padrão de cabeçalho (DESIGN.md): rótulo-olho, h1, linha de contexto; à direita [visões] [ação primária];
 * abaixo, barra secundária opcional (período, filtros). No mobile a ação vira botão flutuante e as visões ocupam a largura.
 */
export function PageHeader({ olho, titulo, contexto, visoes, acao, barra }: {
  olho?: ReactNode; titulo: ReactNode; contexto?: ReactNode; visoes?: ReactNode; acao?: ReactNode; barra?: ReactNode
}) {
  return (
    <header className="ph">
      <div className="ph-topo">
        <div className="ph-texto">
          {olho && <p className="t-eyebrow ph-olho">{olho}</p>}
          <h1 className="ph-titulo">{titulo}</h1>
          {contexto && <p className="ph-contexto">{contexto}</p>}
        </div>
        {(visoes || acao) && (
          <div className="ph-acoes">
            {visoes && <div className="ph-visoes">{visoes}</div>}
            {acao && <div className="ph-acao">{acao}</div>}
          </div>
        )}
      </div>
      {barra && <div className="ph-barra">{barra}</div>}
    </header>
  )
}
