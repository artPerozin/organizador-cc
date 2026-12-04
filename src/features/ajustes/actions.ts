// Atualizadores puros (AppState) => AppState de Ajustes. Semestre: `definirSemestre` (Semana) e `encerrarSemestre` (domínio).
import type { AppState, Preferencias } from '@/domain/types'
import { reabrirUltimoSemestre } from '@/domain/semestres'
import { criarEstadoExemplo } from '@/data/seed'

export const definirTema = (tema: Preferencias['tema']) => (s: AppState): AppState => ({ ...s, prefs: { ...s.prefs, tema } })

/** Troca todos os dados (backup restaurado, exemplo); as preferências deste aparelho (tema, visões) ficam. */
export const substituirDados = (novo: AppState) => (s: AppState): AppState => ({ ...novo, prefs: s.prefs })

export const carregarExemplo = (s: AppState): AppState => substituirDados(criarEstadoExemplo())(s)

/** Desfaz o último encerramento; se não puder (ver `reabrirUltimoSemestre`), nada muda. */
export const reabrir = (s: AppState): AppState => reabrirUltimoSemestre(s).estado
