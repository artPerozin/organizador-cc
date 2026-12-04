// Atualizadores puros (AppState) => AppState. Ficha, faltas e anotações usam direto `atualizarDisciplina`/`registrarFalta`.
import type { AppState, LinkDisciplina } from '@/domain/types'
import { infoDisciplina } from '@/domain/selectors'
import { atualizarDisciplina } from '@/domain/disciplinas'

const nosLinks = (materiaId: string, fn: (links: LinkDisciplina[]) => LinkDisciplina[]) => (s: AppState): AppState =>
  atualizarDisciplina(materiaId, { links: fn(infoDisciplina(s, materiaId).links) })(s)

/** Cria (id novo) ou edita (id existente) um link. */
export const salvarLink = (materiaId: string, link: LinkDisciplina) =>
  nosLinks(materiaId, (ls) => (ls.some((l) => l.id === link.id) ? ls.map((l) => (l.id === link.id ? link : l)) : [...ls, link]))

export const removerLink = (materiaId: string, id: string) => nosLinks(materiaId, (ls) => ls.filter((l) => l.id !== id))

/** Desfazer a remoção: volta na mesma posição (se ainda não voltou). */
export const restaurarLink = (materiaId: string, link: LinkDisciplina, indice: number) =>
  nosLinks(materiaId, (ls) => (ls.some((l) => l.id === link.id) ? ls : [...ls.slice(0, indice), link, ...ls.slice(indice)]))
