import type { AppState } from '@/domain/types'
import { carregarDoc, type Carga } from '@/store/migracao'

/** JSON completo (com `v`, quarentena e preferências) e a data da exportação. */
export const exportarBackup = (s: AppState, agora: Date = new Date()): string =>
  JSON.stringify({ ...s, exportadoEm: agora.toISOString() }, null, 2)

/** Passa pela mesma carga do app: valida por entidade, migra versões antigas, recusa versão futura. */
export function importarBackup(texto: string): Carga {
  try { return carregarDoc(JSON.parse(texto)) } catch { return { ok: false, motivo: 'invalido' } }
}

/** Dispara o download de um texto como arquivo. */
export function baixar(nome: string, texto: string) {
  const url = URL.createObjectURL(new Blob([texto], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  URL.revokeObjectURL(url)
}
