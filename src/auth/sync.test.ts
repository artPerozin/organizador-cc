import { criarEstadoExemplo, criarEstadoVazio } from '@/data/seed'
import { carregarDoc } from '@/store/migracao'
import { semPrefs } from '@/store/store'
import { classificarErro, dadosDoModoLocal, decidirAbertura, lerMarca, limparDadosDaConta, mesmosDados, type Remoto } from './sync'

const ex = criarEstadoExemplo()
const outro = { ...ex, semestre: { ...ex.semestre, rotulo: '2030/1' } }
const linha = (estado: unknown, rev: number): Remoto => ({ tipo: 'linha', carga: carregarDoc(estado), rev })
const local = (estado: unknown) => carregarDoc(estado)
const pend = (revBase: number | null) => ({ revBase, pendente: true })

describe('decidirAbertura', () => {
  it('origem não confiável ⇒ somente leitura (erro, sem migração, inválido, futuro)', () => {
    expect(decidirAbertura({ remoto: { tipo: 'erro', erro: 'falha' }, local: null, marca: null })).toEqual({ tipo: 'somente-leitura', motivo: 'erro' })
    expect(decidirAbertura({ remoto: { tipo: 'erro', erro: 'sem-migracao' }, local: null, marca: null })).toEqual({ tipo: 'somente-leitura', motivo: 'sem-migracao' })
    expect(decidirAbertura({ remoto: linha({ v: 1, aulas: 'x' }, 3), local: null, marca: null }).tipo).toBe('remoto') // campo ruim vai para a quarentena, não trava
    expect(decidirAbertura({ remoto: linha('lixo', 3), local: null, marca: null })).toEqual({ tipo: 'somente-leitura', motivo: 'invalido' })
    expect(decidirAbertura({ remoto: linha({ v: 9 }, 3), local: local(semPrefs(ex)), marca: pend(3) })).toEqual({ tipo: 'somente-leitura', motivo: 'futuro' })
  })

  it('sem pendência: a nuvem vence; conta sem linha ⇒ criar', () => {
    expect(decidirAbertura({ remoto: linha(semPrefs(ex), 4), local: local(semPrefs(outro)), marca: { revBase: 4, pendente: false } }))
      .toMatchObject({ tipo: 'remoto', rev: 4, estado: { semestre: { rotulo: ex.semestre.rotulo } } })
    expect(decidirAbertura({ remoto: linha(semPrefs(ex), 4), local: local(semPrefs(outro)), marca: null }).tipo).toBe('remoto')
    expect(decidirAbertura({ remoto: { tipo: 'vazio' }, local: local(semPrefs(outro)), marca: null })).toEqual({ tipo: 'criar' })
  })

  it('pendência na mesma rev ⇒ local; rev diferente ⇒ conflito; dados iguais ⇒ remoto', () => {
    expect(decidirAbertura({ remoto: linha(semPrefs(ex), 4), local: local(semPrefs(outro)), marca: pend(4) })).toMatchObject({ tipo: 'local', rev: 4 })
    expect(decidirAbertura({ remoto: { tipo: 'vazio' }, local: local(semPrefs(outro)), marca: pend(null) })).toMatchObject({ tipo: 'local', rev: null })
    expect(decidirAbertura({ remoto: linha(semPrefs(ex), 5), local: local(semPrefs(outro)), marca: pend(4) })).toMatchObject({ tipo: 'conflito', rev: 5 })
    expect(decidirAbertura({ remoto: { tipo: 'vazio' }, local: local(semPrefs(outro)), marca: pend(4) })).toMatchObject({ tipo: 'conflito', remoto: null, rev: null }) // apagada em outro lugar
    expect(decidirAbertura({ remoto: linha(semPrefs(ex), 1), local: local(semPrefs(outro)), marca: pend(null) }).tipo).toBe('conflito') // criada em outro lugar
    expect(decidirAbertura({ remoto: linha(semPrefs(outro), 5), local: local(semPrefs(outro)), marca: pend(4) })).toMatchObject({ tipo: 'remoto', rev: 5 })
  })

  it('cópia local com pendência: de versão futura ⇒ somente leitura; corrompida ⇒ nuvem', () => {
    expect(decidirAbertura({ remoto: linha(semPrefs(ex), 4), local: local({ v: 9 }), marca: pend(4) })).toEqual({ tipo: 'somente-leitura', motivo: 'futuro' })
    expect(decidirAbertura({ remoto: linha(semPrefs(ex), 4), local: local('lixo'), marca: pend(4) }).tipo).toBe('remoto')
  })
})

describe('apoio', () => {
  it('mesmosDados ignora ordem das chaves (jsonb) e prefs', () => {
    const reordenado = JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(semPrefs(ex)).reverse())))
    expect(mesmosDados(ex, reordenado)).toBe(true)
    const escuro = { ...ex, prefs: { ...ex.prefs, tema: 'escuro' as const } }
    expect(mesmosDados(ex, escuro)).toBe(true)
    expect(mesmosDados(ex, outro)).toBe(false)
  })

  it('classificarErro pelos códigos do trigger, do índice único e de coluna ausente', () => {
    expect(classificarErro({ code: '40001' })).toBe('conflito')
    expect(classificarErro({ code: '23505' })).toBe('conflito')
    expect(classificarErro({ code: '22023' })).toBe('versao')
    expect(classificarErro({ code: '42703' })).toBe('sem-migracao')
    expect(classificarErro({ code: 'PGRST204' })).toBe('sem-migracao')
    expect(classificarErro({ code: '' })).toBe('falha')
  })

  it('marca inválida é ignorada; limpar tira só os dados da conta', () => {
    localStorage.setItem('organizador-cc:u1:sync', '{"pendente":"sim"}')
    expect(lerMarca('u1')).toBeNull()
    for (const k of ['organizador-cc:u1', 'organizador-cc:u1:sync', 'organizador-cc:v1:u1', 'organizador-cc:prefs', 'organizador-cc:u2']) localStorage.setItem(k, '1')
    limparDadosDaConta('u1')
    expect(Object.keys(localStorage).sort()).toEqual(['organizador-cc:prefs', 'organizador-cc:u2'])
  })

  it('dadosDoModoLocal: chave nova, senão a v1; nada ou ilegível ⇒ null', () => {
    expect(dadosDoModoLocal()).toBeNull()
    localStorage.setItem('organizador-cc:v1', JSON.stringify({ ...semPrefs(ex), v: 1, semestre: { rotulo: '2026/2', inicio: '', fim: '' } }))
    expect(dadosDoModoLocal()?.v).toBe(2)
    localStorage.setItem('organizador-cc', JSON.stringify(semPrefs(criarEstadoVazio())))
    expect(dadosDoModoLocal()?.entregas).toEqual([])
    localStorage.setItem('organizador-cc', '{lixo')
    expect(dadosDoModoLocal()).toBeNull()
  })
})
