import { criarEstadoExemplo } from '@/data/seed'
import { encerrarSemestre } from '@/domain/semestres'
import type { AppState } from '@/domain/types'
import { carregarDoc, migrarV1, VERSAO } from './migracao'

/** Documento v1 como o app antigo gravava (semestre sem id, sem disciplinas/histórico, com `ordem` e prefs). */
function docV1(): Record<string, unknown> {
  const ex = criarEstadoExemplo()
  return {
    v: 1, status: ex.status, semestre: { rotulo: '2026/2', inicio: '', fim: '' }, aulas: ex.aulas, notas: ex.notas,
    entregas: ex.entregas.map((e, i) => ({ ...e, ordem: i + 1 })),
    prefs: { ...ex.prefs, entregas: 'lista' },
  }
}
const ok = (raw: unknown): AppState => {
  const c = carregarDoc(raw)
  if (!c.ok) throw new Error(`esperava ok, veio ${c.motivo}`)
  return c.estado
}

describe('carregarDoc / migrarV1', () => {
  it('exemplo v1 → v2: preserva ids e dados, acrescenta semestre.id, disciplinas e histórico; migrou = true', () => {
    const c = carregarDoc(docV1())
    expect(c).toMatchObject({ ok: true, migrou: true })
    const s = ok(docV1())
    const ex = criarEstadoExemplo()
    expect(VERSAO).toBe(2)
    expect(s).toMatchObject({ v: 2, status: ex.status, aulas: ex.aulas, notas: ex.notas, disciplinas: {}, historico: [] })
    expect(s.semestre).toEqual({ id: 'sem-2026-2', rotulo: '2026/2', inicio: '', fim: '' })
    expect(s.entregas).toEqual(ex.entregas) // `ordem` sai: o quadro ordena por prazo
    expect(s.prefs.entregas).toBe('quadro') // migração legada 'lista' → 'quadro'
    expect(s._quarentena).toBeUndefined()
  })

  it('determinística: o mesmo documento migra igual em dois aparelhos', () => {
    expect(migrarV1(docV1())).toEqual(migrarV1(docV1()))
    expect(ok(docV1())).toEqual(ok(docV1()))
  })

  it('documento vazio: campos ausentes = vazios, nunca o exemplo', () => {
    const s = ok({ v: 1 })
    expect(s).toMatchObject({ status: {}, aulas: [], entregas: [], notas: {}, disciplinas: {}, historico: [] })
    expect(s.semestre).toEqual({ id: 'sem-atual', rotulo: '', inicio: '', fim: '' })
    expect(ok({ v: 1, entregas: null }).entregas).toEqual([])
  })

  it('preserva dados "escondidos" de matérias que não estão cursando', () => {
    const d = docV1()
    d.status = { ...(d.status as object), COM: 'done' }
    const s = ok(d)
    expect(s.aulas.filter((a) => a.materiaId === 'COM')).toHaveLength(2)
    expect(s.entregas.filter((e) => e.materiaId === 'COM')).toHaveLength(2)
    expect(s.notas.COM).toHaveLength(4)
  })

  it('item inválido vai para a quarentena, com o lugar de onde veio; o resto do estado fica intacto', () => {
    const d = docV1()
    const ruins = {
      entrega: { id: 'x', materiaId: 'MFO', tipo: 'Lista' }, // sem data: quebrava a tela
      aula: { id: 'y', materiaId: 'MFO', dia: 7, inicio: '08:00', fim: '10:00' },
      avaliacao: { id: 'z', nome: 'P', peso: '30', nota: null },
    }
    d.entregas = [...(d.entregas as unknown[]), ruins.entrega, 'lixo']
    d.aulas = [...(d.aulas as unknown[]), ruins.aula]
    d.notas = { ...(d.notas as object), MFO: [...criarEstadoExemplo().notas.MFO, ruins.avaliacao], TEG: 'nada' }
    d.status = { ...(d.status as object), XYZ: 'talvez' }
    const s = ok(d)
    expect(s.entregas).toHaveLength(7)
    expect(s.aulas).toHaveLength(6)
    expect(s.notas.MFO).toHaveLength(4)
    expect(s.notas.TEG).toBeUndefined()
    expect(s.status.XYZ).toBeUndefined()
    expect(s._quarentena).toEqual(expect.arrayContaining([
      { onde: 'entregas', item: ruins.entrega }, { onde: 'entregas', item: 'lixo' }, { onde: 'aulas', item: ruins.aula },
      { onde: 'notas.MFO', item: ruins.avaliacao }, { onde: 'notas.TEG', item: 'nada' }, { onde: 'status.XYZ', item: 'talvez' },
    ]))
  })

  it('campo opcional presente com tipo errado também vai para a quarentena; Estudo nunca vale nota', () => {
    const base = { id: 'e', materiaId: 'MFO', data: '2026-12-01' }
    const s = ok({ v: 2, entregas: [
      { ...base, tipo: 'Lista', hora: 8 },
      { ...base, id: 'f', tipo: 'Estudo', valeNota: true, avaliacaoId: 'a' },
    ] })
    expect(s.entregas).toEqual([{ id: 'f', titulo: '', materiaId: 'MFO', tipo: 'Estudo', data: '2026-12-01', hora: '', valeNota: false, avaliacaoId: null, observacao: '', entregue: false }])
    expect(s._quarentena).toHaveLength(1)
  })

  it('versão futura é recusada; raiz inválida também', () => {
    expect(carregarDoc({ v: VERSAO + 1, tudo: 'novo' })).toEqual({ ok: false, motivo: 'futuro' })
    for (const x of [null, undefined, [], 'x', 3, {}, { v: '1' }, { v: 0 }, { v: 1.5 }])
      expect(carregarDoc(x), JSON.stringify(x)).toEqual({ ok: false, motivo: 'invalido' })
  })

  it('idempotente: carregar um documento já v2 devolve o mesmo estado (inclusive quarentena e histórico)', () => {
    const s1 = ok({ ...docV1(), aulas: [...(docV1().aulas as unknown[]), { id: 'q' }] })
    const c2 = carregarDoc(JSON.parse(JSON.stringify(s1)))
    expect(c2).toEqual({ ok: true, estado: s1, migrou: false })
    const enc = encerrarSemestre({ MFO: { resultado: 'aprovado', notaFinal: 8 }, COM: { resultado: 'reprovado', notaFinal: 4 }, EDA2: { resultado: 'trancado', notaFinal: null } },
      { rotulo: '2027/1', inicio: '', fim: '' }, '2026-12-20T12:00:00.000Z', 'sem-novo')(s1)
    expect(ok(JSON.parse(JSON.stringify(enc)))).toEqual(enc)
  })
})
