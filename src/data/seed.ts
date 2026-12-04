import type { AppState, Aula, Avaliacao, Entrega, Preferencias } from '@/domain/types'
import { idSemestre, rotuloDoSemestre } from '@/domain/semestres'
import { hoje } from '@/lib/datas'
import { CURRICULO } from './curriculo'

const temaDoSistema = (): 'claro' | 'escuro' =>
  typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro'

export const prefsPadrao = (): Preferencias =>
  ({ navAberta: true, tema: temaDoSistema(), mapa: 'fase', semana: 'grade', semanaPeriodo: 'semana', entregas: 'quadro', notas: 'tabela' })

const statusTodos = (f: (id: string) => AppState['status'][string]) =>
  Object.fromEntries(CURRICULO.map((c) => [c.id, f(c.id)]))

/** Conta/navegador novo: nada cursado, listas vazias, semestre com rótulo da data atual (id estável, derivado do rótulo). */
export function criarEstadoVazio(): AppState {
  const rotulo = rotuloDoSemestre(hoje())
  return {
    v: 2,
    status: statusTodos(() => 'none'),
    semestre: { id: idSemestre(rotulo), rotulo, inicio: '', fim: '' },
    aulas: [], entregas: [], notas: {}, disciplinas: {}, historico: [],
    prefs: prefsPadrao(),
  }
}

// Exemplo dos wireframes (hoje = 02/12/2026, semestre 2026/2). Só para testes e um futuro "Carregar exemplo".
const CURSEI = ['PFN','LMA','AGT','ICD','TGS','GAN','ETI','EMI','MDI','SID','LPG','CDI1','EST','ALI','AOC','POO','AMS','EDA1','LFA','SOP','BAN1']
const CURSANDO = ['MFO', 'COM', 'EDA2']

const aula = (id: string, materiaId: string, dia: Aula['dia'], inicio: string, fim: string): Aula =>
  ({ id, materiaId, dia, inicio, fim, sala: '', professor: '' })

const av = (id: string, nome: string, peso: number, nota: number | null): Avaliacao => ({ id, nome, peso, nota })

const ent = (id: string, titulo: string, materiaId: string, tipo: Entrega['tipo'], data: string, hora: string,
  avaliacaoId: string, entregue = false): Entrega =>
  ({ id, titulo, materiaId, tipo, data, hora, valeNota: true, avaliacaoId, observacao: '', entregue })

export function criarEstadoExemplo(): AppState {
  return {
    v: 2,
    status: statusTodos((id) => (CURSEI.includes(id) ? 'done' : CURSANDO.includes(id) ? 'doing' : 'none')),
    semestre: { id: idSemestre('2026/2'), rotulo: '2026/2', inicio: '', fim: '' },
    aulas: [
      aula('a1', 'MFO', 1, '08:00', '10:00'), aula('a2', 'MFO', 3, '08:00', '10:00'),
      aula('a3', 'COM', 2, '13:00', '15:00'), aula('a4', 'COM', 4, '13:00', '15:00'),
      aula('a5', 'EDA2', 3, '19:00', '21:00'), aula('a6', 'EDA2', 5, '19:00', '21:00'),
    ],
    notas: {
      MFO: [av('mfo-p1', 'Prova 1', 30, 7.5), av('mfo-p2', 'Prova 2', 30, null), av('mfo-t1', 'Trabalho 1', 20, 8), av('mfo-listas', 'Listas', 20, 9)],
      COM: [av('com-p1', 'Prova 1', 35, 5), av('com-t1', 'Trabalho 1', 15, 7), av('com-t2', 'Trabalho 2', 15, null), av('com-p2', 'Prova 2', 35, null)],
      EDA2: [av('eda2-p1', 'Prova 1', 30, 6.5), av('eda2-listas', 'Listas', 20, 8.5), av('eda2-t', 'Trabalho', 20, 7), av('eda2-p2', 'Prova 2', 30, null)],
    },
    entregas: [
      ent('e1', 'Lista 5', 'EDA2', 'Lista', '2026-11-30', '23:59', 'eda2-listas'),
      ent('e2', 'Lista 6', 'EDA2', 'Lista', '2026-12-03', '23:59', 'eda2-listas'),
      ent('e3', 'Prova 2', 'MFO', 'Prova', '2026-12-04', '08:00', 'mfo-p2'),
      ent('e4', 'Trabalho 2', 'COM', 'Trabalho', '2026-12-07', '23:59', 'com-t2'),
      ent('e5', 'Prova 2', 'EDA2', 'Prova', '2026-12-10', '19:00', 'eda2-p2'),
      ent('e6', 'Prova 2', 'COM', 'Prova', '2026-12-14', '13:00', 'com-p2'),
      ent('e7', 'Lista 5', 'MFO', 'Lista', '2026-11-27', '', 'mfo-listas', true),
    ],
    disciplinas: {},
    historico: [],
    prefs: prefsPadrao(),
  }
}
