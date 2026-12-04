import type { ReactNode } from 'react'

/** Conjunto único de ícones (traço 1,75, viewBox 24). Decorativos: quem usa dá o nome acessível (rótulo, aria-label). */
const ICONES = {
  hoje: <><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /><rect x="10" y="13.5" width="4" height="4" rx="1" /></>,
  semana: <><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4M9.2 10v10.5M14.8 10v10.5" /></>,
  entregas: <path d="M10 6.5h10M10 12h10M10 17.5h10M4 6.5l1.5 1.5L8 5.5M4 12l1.5 1.5L8 11M4 17.5L5.5 19 8 16.5" />,
  notas: <path d="M4 20V10.5M10 20V4.5M16 20v-6.5M3 20h18" />,
  disciplinas: <path d="M3 5.5c2.5-1.3 5.5-1.3 9 .8v13.2c-3.5-2.1-6.5-2.1-9-.8zM21 5.5c-2.5-1.3-5.5-1.3-9 .8v13.2c3.5-2.1 6.5-2.1 9-.8z" />,
  curso: <path d="M2.5 9.5L12 5l9.5 4.5L12 14zM6.5 11.5v4.3c0 1.4 2.5 3.2 5.5 3.2s5.5-1.8 5.5-3.2v-4.3M21.5 9.5V15" />,
  ajustes: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  mais: <><circle cx="5.5" cy="12" r="1.3" fill="currentColor" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /><circle cx="18.5" cy="12" r="1.3" fill="currentColor" /></>,
  adicionar: <path d="M12 5v14M5 12h14" />,
  editar: <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />,
  excluir: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  fechar: <path d="M6 6l12 12M18 6L6 18" />,
  check: <path d="M5 12.5l4.5 4.5L19 7" pathLength={1} />,
  relogio: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  alerta: <path d="M12 4L2.8 19.5h18.4zM12 10v4.5M12 17h.01" />,
  link: <path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" />,
  'seta-esq': <path d="M15 6l-6 6 6 6" />,
  'seta-dir': <path d="M9 6l6 6-6 6" />,
  sol: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M4.6 4.6L6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4" /></>,
  lua: <path d="M20.5 13.2A8.5 8.5 0 1110.8 3.5a6.6 6.6 0 009.7 9.7z" />,
  sair: <path d="M9.5 4H5.5v16h4M15.5 8l4 4-4 4M19.5 12H9.5" />,
  // glifos de status (Pill): nunca só cor
  circulo: <circle cx="12" cy="12" r="7.5" />,
  meio: <><circle cx="12" cy="12" r="7.5" /><path d="M12 4.5a7.5 7.5 0 010 15z" fill="currentColor" /></>,
} satisfies Record<string, ReactNode>

export type NomeIcone = keyof typeof ICONES

export function Icon({ nome, tamanho = 20, className }: { nome: NomeIcone; tamanho?: number; className?: string }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className={className}>
      {ICONES[nome]}
    </svg>
  )
}
