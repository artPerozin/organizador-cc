import type { CSSProperties } from 'react'
import { cx } from './cx'

const fracao = (v: number, max: number) => (max > 0 ? Math.min(1, Math.max(0, v / max)) : 0)
const vars = (v: Record<string, number>) => v as CSSProperties

/**
 * Barra de progresso (créditos, faltas). Com `rotulo` é um progressbar acessível; sem, é decorativa
 * (use quando o número já está em texto ao lado). Cresce do zero na 1ª pintura e anima ao mudar.
 */
export function Progress({ valor, max, rotulo, className }: { valor: number; max: number; rotulo?: string; className?: string }) {
  const a11y = rotulo
    ? { role: 'progressbar', 'aria-label': rotulo, 'aria-valuemin': 0, 'aria-valuemax': max, 'aria-valuenow': valor }
    : { 'aria-hidden': true }
  return <div className={cx('prog', className)} {...a11y}><div className="prog-fill" style={vars({ '--v': fracao(valor, max) })} /></div>
}

/**
 * Medidor 0–max (notas): valor, projeção opcional atrás dele e marca neutra (ex.: 6,0).
 * `tom` só quando há juízo (ok/warn/danger). Decorativo: o número fica em texto.
 */
export function Meter({ valor, max = 10, marca, projecao, tom }:
  { valor: number; max?: number; marca?: number; projecao?: number; tom?: 'ok' | 'warn' | 'danger' }) {
  return (
    <div className={cx('meter', tom && `meter--${tom}`)} aria-hidden="true">
      <div className="meter-trilho">
        {projecao !== undefined && <div className="meter-proj" style={vars({ '--v': fracao(projecao, max) })} />}
        <div className="meter-valor" style={vars({ '--v': fracao(valor, max) })} />
      </div>
      {marca !== undefined && <div className="meter-marca" style={vars({ '--m': fracao(marca, max) })} />}
    </div>
  )
}
