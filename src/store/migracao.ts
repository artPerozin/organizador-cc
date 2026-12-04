// Carga de documentos (localStorage, nuvem, backup): versão + validação por entidade, escrita à mão.
// Regras: item inválido vai para `_quarentena` (nunca derruba o estado nem é descartado);
// campo ausente = vazio (NUNCA dados de exemplo); versão maior que a suportada = recusa ('futuro').
import {
  TIPOS_ENTREGA, type AppState, type Aula, type Avaliacao, type Cursada, type Entrega, type InfoDisciplina,
  type LinkDisciplina, type Preferencias, type Semestre, type SemestreEncerrado, type StatusMateria,
} from '@/domain/types'
import { idSemestre } from '@/domain/semestres'
import { infoVazia } from '@/domain/selectors'
import { prefsPadrao } from '@/data/seed'

export const VERSAO = 2
export type Carga = { ok: true; estado: AppState; migrou: boolean } | { ok: false; motivo: 'futuro' | 'invalido' }

export function carregarDoc(raw: unknown): Carga {
  if (!ehObj(raw) || typeof raw.v !== 'number' || !Number.isInteger(raw.v) || raw.v < 1) return { ok: false, motivo: 'invalido' }
  if (raw.v > VERSAO) return { ok: false, motivo: 'futuro' }
  const migrou = raw.v === 1
  return { ok: true, estado: lerV2(migrou ? migrarV1(raw) : raw), migrou }
}

/** v1 → v2 sobre o JSON bruto: só acrescenta (id do semestre derivado do rótulo, disciplinas e histórico vazios).
 *  Determinística (o mesmo documento migra igual em dois aparelhos); ids e dados de matérias não cursando ficam intactos. */
export function migrarV1(d: Record<string, unknown>): Record<string, unknown> {
  const sem = ehObj(d.semestre) ? d.semestre : {}
  return { ...d, v: 2, semestre: { ...sem, id: idSemestre(typeof sem.rotulo === 'string' ? sem.rotulo : '') }, disciplinas: {}, historico: [] }
}

// ---- leitores genéricos ----
type Obj = Record<string, unknown>
type Q = unknown[] // quarentena: { onde, item }
const ehObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x)
const umDe = <T extends string>(opcoes: readonly T[], x: unknown): x is T => opcoes.some((o) => o === x)
const ehNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const DATA = /^\d{4}-\d{2}-\d{2}$/
const HORA = /^\d{2}:\d{2}$/
const ehData = (x: unknown): x is string => typeof x === 'string' && DATA.test(x)
const ehHora = (x: unknown): x is string => typeof x === 'string' && HORA.test(x)
const ehId = (x: unknown): x is string => typeof x === 'string' && x !== ''

/** Campo opcional: ausente → padrão; presente e válido → valor; presente e inválido → undefined (o item vai para a quarentena). */
function opc<T>(x: unknown, valido: (x: unknown) => x is T, padrao: T): T | undefined {
  if (x === undefined) return padrao
  return valido(x) ? x : undefined
}
const ehTexto = (x: unknown): x is string => typeof x === 'string'
const ehBool = (x: unknown): x is boolean => typeof x === 'boolean'
const ehTextoOuVazio = (re: RegExp) => (x: unknown): x is string => typeof x === 'string' && (x === '' || re.test(x))

function lerLista<T>(x: unknown, onde: string, ler: (item: unknown) => T | null, q: Q): T[] {
  if (x === undefined || x === null) return []
  if (!Array.isArray(x)) { q.push({ onde, item: x }); return [] }
  const out: T[] = []
  for (const item of x) {
    const v = ler(item)
    if (v === null) q.push({ onde, item })
    else out.push(v)
  }
  return out
}

function lerRegistro<T>(x: unknown, onde: string, ler: (valor: unknown, onde: string) => T | null, q: Q): Record<string, T> {
  if (x === undefined || x === null) return {}
  if (!ehObj(x)) { q.push({ onde, item: x }); return {} }
  const out: Record<string, T> = {}
  for (const [k, valor] of Object.entries(x)) {
    const v = ler(valor, `${onde}.${k}`)
    if (v === null) q.push({ onde: `${onde}.${k}`, item: valor })
    else out[k] = v
  }
  return out
}

// ---- entidades ----
const DIAS = [1, 2, 3, 4, 5, 6] as const
const ehDia = (x: unknown): x is Aula['dia'] => DIAS.some((d) => d === x)

export function lerAula(x: unknown): Aula | null {
  if (!ehObj(x) || !ehId(x.id) || !ehId(x.materiaId) || !ehDia(x.dia) || !ehHora(x.inicio) || !ehHora(x.fim)) return null
  const sala = opc(x.sala, ehTexto, '')
  const professor = opc(x.professor, ehTexto, '')
  if (sala === undefined || professor === undefined) return null
  return { id: x.id, materiaId: x.materiaId, dia: x.dia, inicio: x.inicio, fim: x.fim, sala, professor }
}

const ETAPAS = ['fazer', 'fazendo'] as const
export function lerEntrega(x: unknown): Entrega | null {
  if (!ehObj(x) || !ehId(x.id) || !ehId(x.materiaId) || !umDe(TIPOS_ENTREGA, x.tipo) || !ehData(x.data)) return null
  const titulo = opc(x.titulo, ehTexto, '')
  const hora = opc(x.hora, ehTextoOuVazio(HORA), '')
  const valeNota = opc(x.valeNota, ehBool, false)
  const avaliacaoId = opc(x.avaliacaoId, (v): v is string | null => v === null || ehId(v), null)
  const observacao = opc(x.observacao, ehTexto, '')
  const entregue = opc(x.entregue, ehBool, false)
  if (titulo === undefined || hora === undefined || valeNota === undefined || avaliacaoId === undefined
    || observacao === undefined || entregue === undefined) return null
  const etapa = x.etapa === undefined ? null : umDe(ETAPAS, x.etapa) ? x.etapa : undefined
  if (etapa === undefined) return null
  const estudo = x.tipo === 'Estudo' // estudo nunca vale nota
  const e: Entrega = {
    id: x.id, titulo, materiaId: x.materiaId, tipo: x.tipo, data: x.data, hora,
    valeNota: estudo ? false : valeNota, avaliacaoId: estudo ? null : avaliacaoId, observacao, entregue,
  }
  if (etapa) e.etapa = etapa
  return e // `ordem` (v1) some de propósito: o quadro ordena sempre por prazo
}

export function lerAvaliacao(x: unknown): Avaliacao | null {
  if (!ehObj(x) || !ehId(x.id) || !ehNum(x.peso) || x.peso < 0) return null
  const nome = opc(x.nome, ehTexto, '')
  const nota = opc(x.nota, (v): v is number | null => v === null || ehNum(v), null)
  if (nome === undefined || nota === undefined) return null
  return { id: x.id, nome, peso: x.peso, nota }
}

function lerLink(x: unknown): LinkDisciplina | null {
  if (!ehObj(x) || !ehId(x.id) || !ehTexto(x.url)) return null
  const rotulo = opc(x.rotulo, ehTexto, '')
  return rotulo === undefined ? null : { id: x.id, rotulo, url: x.url }
}

export function lerInfoDisciplina(x: unknown, onde: string, q: Q): InfoDisciplina | null {
  if (!ehObj(x)) return null
  const t = (k: string) => opc(x[k], ehTexto, '')
  const [nome, professor, email, sala, anotacoes] = [t('nome'), t('professor'), t('email'), t('sala'), t('anotacoes')]
  const faltas = opc(x.faltas, (v): v is number => ehNum(v) && v >= 0, 0)
  const aulasPrevistas = opc(x.aulasPrevistas, (v): v is number | null => v === null || (ehNum(v) && v >= 0), null)
  if (nome === undefined || professor === undefined || email === undefined || sala === undefined || anotacoes === undefined
    || faltas === undefined || aulasPrevistas === undefined) return null
  return { nome, professor, email, sala, links: lerLista(x.links, `${onde}.links`, lerLink, q), anotacoes, faltas, aulasPrevistas }
}

const STATUS = ['done', 'doing', 'none'] as const
const lerStatus = (x: unknown): StatusMateria | null => (umDe(STATUS, x) ? x : null)

/** O semestre atual é único: nunca vai inteiro para a quarentena. Campo inválido vira vazio e o original é guardado. */
function lerSemestre(x: unknown, onde: string, q: Q): Semestre {
  const o = ehObj(x) ? x : {}
  const rotulo = opc(o.rotulo, ehTexto, '')
  const inicio = opc(o.inicio, ehTextoOuVazio(DATA), '')
  const fim = opc(o.fim, ehTextoOuVazio(DATA), '')
  if ((x !== undefined && !ehObj(x)) || rotulo === undefined || inicio === undefined || fim === undefined) q.push({ onde, item: x })
  return { id: ehId(o.id) ? o.id : idSemestre(rotulo ?? ''), rotulo: rotulo ?? '', inicio: inicio ?? '', fim: fim ?? '' }
}

const RESULTADOS = ['aprovado', 'reprovado', 'trancado'] as const
function lerCursada(x: unknown, onde: string, q: Q): Cursada | null {
  if (!ehObj(x) || !ehId(x.materiaId) || !umDe(RESULTADOS, x.resultado)) return null
  const notaFinal = opc(x.notaFinal, (v): v is number | null => v === null || ehNum(v), null)
  if (notaFinal === undefined) return null
  const lugar = `${onde}.${x.materiaId}`
  const info = x.info === undefined ? infoVazia() : lerInfoDisciplina(x.info, `${lugar}.info`, q)
  if (info === null) q.push({ onde: `${lugar}.info`, item: x.info })
  return {
    materiaId: x.materiaId, resultado: x.resultado, notaFinal,
    avaliacoes: lerLista(x.avaliacoes, `${lugar}.avaliacoes`, lerAvaliacao, q),
    info: info ?? infoVazia(),
  }
}

function lerSemestreEncerrado(x: unknown, q: Q): SemestreEncerrado | null {
  if (!ehObj(x) || !ehId(x.id) || !ehTexto(x.rotulo) || !ehTexto(x.encerradoEm)) return null
  const onde = `historico.${x.id}`
  const sem = lerSemestre(x, onde, q)
  return {
    ...sem, encerradoEm: x.encerradoEm, arquivado: x.arquivado === true,
    cursadas: lerLista(x.cursadas, `${onde}.cursadas`, (c) => lerCursada(c, `${onde}.cursadas`, q), q),
    aulas: lerLista(x.aulas, `${onde}.aulas`, lerAula, q),
    entregas: lerLista(x.entregas, `${onde}.entregas`, lerEntrega, q),
  }
}

/** Preferências de interface: campos desconhecidos/inválidos voltam ao padrão. Inclui a migração legada 'lista' → 'quadro'. */
export function lerPrefs(x: unknown): Preferencias {
  const p = ehObj(x) ? x : {}
  const d = prefsPadrao()
  const um = <T extends string>(opcoes: readonly T[], v: unknown, padrao: T): T => (umDe(opcoes, v) ? v : padrao)
  return {
    navAberta: typeof p.navAberta === 'boolean' ? p.navAberta : d.navAberta,
    tema: um(['claro', 'escuro'], p.tema, d.tema),
    mapa: um(['fase', 'area'], p.mapa, d.mapa),
    semana: um(['grade', 'agenda'], p.semana, d.semana),
    semanaPeriodo: um(['semana', 'mes'], p.semanaPeriodo, d.semanaPeriodo),
    entregas: p.entregas === 'lista' ? 'quadro' : um(['quadro', 'calendario'], p.entregas, d.entregas), // visão removida no redesign
    notas: um(['tabela', 'simulador'], p.notas, d.notas),
  }
}

function lerV2(o: Obj): AppState {
  const q: Q = Array.isArray(o._quarentena) ? [...o._quarentena] : []
  if (o._quarentena !== undefined && !Array.isArray(o._quarentena)) q.push({ onde: '_quarentena', item: o._quarentena })
  const estado: AppState = {
    v: 2,
    status: lerRegistro(o.status, 'status', lerStatus, q),
    semestre: lerSemestre(o.semestre, 'semestre', q),
    aulas: lerLista(o.aulas, 'aulas', lerAula, q),
    entregas: lerLista(o.entregas, 'entregas', lerEntrega, q),
    notas: lerRegistro(o.notas, 'notas', (v, onde) => (Array.isArray(v) ? lerLista(v, onde, lerAvaliacao, q) : null), q),
    disciplinas: lerRegistro(o.disciplinas, 'disciplinas', (v, onde) => lerInfoDisciplina(v, onde, q), q),
    historico: lerLista(o.historico, 'historico', (h) => lerSemestreEncerrado(h, q), q),
    prefs: lerPrefs(o.prefs),
  }
  if (q.length) estado._quarentena = q
  return estado
}
