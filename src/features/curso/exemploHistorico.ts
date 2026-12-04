// Estado de exemplo com histórico (testes e capturas; o app não importa este arquivo).
// 2025/2 (arquivado): LFA reprovada, AMS aprovada · 2026/1: LFA, BAN I e SOP aprovadas · 2026/2 = o exemplo (MFO, COM, EDA II cursando).
import type { AppState, Avaliacao } from '@/domain/types'
import { criarEstadoExemplo } from '@/data/seed'
import { infoVazia } from '@/domain/selectors'
import { alternarArquivado, encerrarSemestre } from '@/domain/semestres'

const av = (id: string, nome: string, peso: number, nota: number): Avaliacao => ({ id, nome, peso, nota })
const ATUAIS = ['MFO', 'COM', 'EDA2']

export function estadoComHistorico(): AppState {
  const base = criarEstadoExemplo()
  const marca = (s: AppState, ids: string[], st: 'doing' | 'none') => ({ ...s, status: { ...s.status, ...Object.fromEntries(ids.map((id) => [id, st])) } })
  let s: AppState = {
    ...marca(marca(base, ATUAIS, 'none'), ['LFA', 'AMS'], 'doing'),
    semestre: { id: 'sem-2025-2', rotulo: '2025/2', inicio: '2025-08-04', fim: '2025-12-12' },
    notas: { ...base.notas, LFA: [av('lfa-p1', 'Prova 1', 50, 3.5), av('lfa-p2', 'Prova 2', 50, 4.9)], AMS: [av('ams-t', 'Projeto', 100, 8)] },
    disciplinas: { LFA: { ...infoVazia(), professor: 'Karina Girardi', email: 'karina@udesc.br' } },
  }
  s = encerrarSemestre({ LFA: { resultado: 'reprovado', notaFinal: 4.2 }, AMS: { resultado: 'aprovado', notaFinal: 8 } },
    { rotulo: '2026/1', inicio: '2026-02-23', fim: '2026-07-04' }, '2025-12-20T12:00:00.000Z', 'sem-2026-1')(s)
  s = {
    ...marca(s, ['LFA', 'BAN1', 'SOP'], 'doing'),
    notas: { ...s.notas, LFA: [av('lfa2-p1', 'Prova 1', 40, 7.5), av('lfa2-p2', 'Prova 2', 40, 8), av('lfa2-l', 'Listas', 20, 8)], BAN1: [av('ban-p', 'Prova', 60, 8.5), av('ban-t', 'Trabalho', 40, 8.5)] },
    disciplinas: {
      ...s.disciplinas,
      LFA: { ...infoVazia(), professor: 'Karina Girardi', email: 'karina@udesc.br', sala: 'F-205',
        links: [{ id: 'l1', rotulo: 'Moodle', url: 'https://moodle.udesc.br/course/view.php?id=1' }] },
    },
  }
  s = encerrarSemestre({ LFA: { resultado: 'aprovado', notaFinal: 7.8 }, BAN1: { resultado: 'aprovado', notaFinal: 8.5 }, SOP: { resultado: 'aprovado', notaFinal: 6.9 } },
    { rotulo: '2026/2', inicio: '', fim: '' }, '2026-07-10T12:00:00.000Z', base.semestre.id)(s)
  s = alternarArquivado('sem-2025-2')(s)
  return marca(s, ATUAIS, 'doing') // aulas, entregas e notas delas nunca saíram (encerrar só move as cursando)
}
