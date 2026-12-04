import type { AppState, Aula, Entrega, InfoDisciplina } from './types'
import { CURRICULO } from '@/data/curriculo'
import { fmtNum } from './notas'

const POR_ID = new Map(CURRICULO.map((m) => [m.id, m]))
export const materia = (id: string) => POR_ID.get(id)

// ---- Semestre atual ----
/** ÚNICO critério de "pertence ao semestre atual". Aulas, entregas e notas de outras matérias ficam guardadas, fora das telas. */
export const estaCursando = (s: AppState, materiaId: string) => s.status[materiaId] === 'doing'

// Ordem estável: fases mais avançadas primeiro (MFO, COM, EDA II no exemplo — como nos wireframes).
export const materiasCursando = (s: AppState) =>
  Object.keys(s.status).filter((id) => estaCursando(s, id))
    .sort((a, b) => (materia(b)?.fase ?? 0) - (materia(a)?.fase ?? 0) || a.localeCompare(b))

/** Entregas do semestre atual — usar sempre este seletor, nunca `state.entregas` direto. */
export const entregasAtivas = (s: AppState) => s.entregas.filter((e) => estaCursando(s, e.materiaId))
/** Aulas do semestre atual (grade, agenda e conflito de horário). */
export const aulasAtivas = (s: AppState): Aula[] => s.aulas.filter((a) => estaCursando(s, a.materiaId))

/** Quanto a matéria tem no semestre atual (confirmações e "semestre vazio"). */
export const dadosDaMateria = (s: AppState, materiaId: string) => ({
  aulas: s.aulas.filter((a) => a.materiaId === materiaId).length,
  entregas: s.entregas.filter((e) => e.materiaId === materiaId).length,
  avaliacoes: s.notas[materiaId]?.length ?? 0,
})

// ---- Disciplina (dados da matéria no semestre) e nome exibido ----
export const infoVazia = (): InfoDisciplina =>
  ({ nome: '', professor: '', email: '', sala: '', links: [], anotacoes: '', faltas: 0, aulasPrevistas: null })
export const infoDisciplina = (s: AppState, materiaId: string): InfoDisciplina => s.disciplinas[materiaId] ?? infoVazia()

/** Nome exibido: o nome dado à optativa (disciplinas[id].nome) ou o do currículo. */
export const nomeMateria = (s: AppState, id: string) => s.disciplinas[id]?.nome || materia(id)?.nome || id
/** Sigla exibida: com nome próprio (optativa), o próprio nome; senão a sigla do currículo. */
export const siglaMateria = (s: AppState, id: string) => s.disciplinas[id]?.nome || materia(id)?.sigla || id

// ---- Entregas: prazo, atraso, peso ----
/** Chave de prazo: sem hora = fim do dia (igual em todas as visões). */
export const prazo = (e: Entrega) => `${e.data} ${e.hora || '24:00'}`
export const porPrazo = (a: Entrega, b: Entrega) => prazo(a).localeCompare(prazo(b))

/** Prova não se "entrega": passada e não marcada fica aguardando nota, não atrasada. */
export const aguardandoNota = (e: Entrega, ref: string) => !e.entregue && e.tipo === 'Prova' && e.data < ref
export const estaAtrasada = (e: Entrega, ref: string) => !e.entregue && e.tipo !== 'Prova' && e.data < ref

/** Texto de peso exibido nas entregas: "vale 30%" (prova/trabalho) ou "parte de Listas (20%)" (lista). '' se não vale nota. */
export function textoPeso(e: Entrega, notas: AppState['notas']): string {
  if (!e.valeNota || !e.avaliacaoId) return ''
  const a = notas[e.materiaId]?.find((x) => x.id === e.avaliacaoId)
  if (!a) return ''
  return e.tipo === 'Lista' ? `parte de ${a.nome} (${fmtNum(a.peso)}%)` : `vale ${fmtNum(a.peso)}%`
}

export const entregasDoDia = (s: AppState, data: string) =>
  entregasAtivas(s).filter((e) => e.data === data).sort(porPrazo)
