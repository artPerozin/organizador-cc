import { criarEstadoExemplo } from '@/data/seed'
import { exportarBackup, importarBackup } from './backup'

describe('backup', () => {
  it('exporta JSON com versão e data; importar devolve o mesmo estado', () => {
    const s = { ...criarEstadoExemplo(), _quarentena: [{ onde: 'entregas', item: 'x' }] }
    const texto = exportarBackup(s, new Date('2026-12-02T13:06:00Z'))
    expect(JSON.parse(texto)).toMatchObject({ v: 2, exportadoEm: '2026-12-02T13:06:00.000Z' })
    expect(importarBackup(texto)).toEqual({ ok: true, estado: s, migrou: false })
  })

  it('importar passa pela carga: migra v1, recusa versão futura e texto inválido', () => {
    expect(importarBackup(JSON.stringify({ v: 1, status: { MFO: 'doing' } }))).toMatchObject({ ok: true, migrou: true, estado: { v: 2, status: { MFO: 'doing' } } })
    expect(importarBackup(JSON.stringify({ v: 3 }))).toEqual({ ok: false, motivo: 'futuro' })
    expect(importarBackup('{não é json')).toEqual({ ok: false, motivo: 'invalido' })
  })
})
