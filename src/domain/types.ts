// CONTRATO COMPARTILHADO entre as frentes. Só o orquestrador altera este arquivo.
// Pedidos de mudança: docs/coordination/requests-<frente>.md

export type StatusMateria = 'done' | 'doing' | 'none' // cursei | cursando | não cursei

export interface Materia {
  id: string
  sigla: string // texto curto exibido (ex.: "CDI I")
  nome: string
  codigo: string
  fase: number // 1..9
  creditos: number
  preReqs: string[] // ids de Materia
  minCreditos?: number // exige N créditos cursados (ex.: TCC I = 120)
  optativa?: boolean // "Escolha qual optativa vai fazer"
}

// Aula recorrente semanal. dia: 1=Seg … 6=Sáb (a grade não mostra domingo).
export interface Aula {
  id: string
  materiaId: string
  dia: 1 | 2 | 3 | 4 | 5 | 6
  inicio: string // 'HH:MM'
  fim: string // 'HH:MM'
  sala: string
  professor: string
}

export interface Semestre {
  id: string // v1 migrado: derivado do rótulo (determinístico); novos: novoId()
  rotulo: string // "2026/2"
  inicio: string // 'YYYY-MM-DD' ou ''
  fim: string // 'YYYY-MM-DD' ou ''
}

export const TIPOS_ENTREGA = ['Lista', 'Trabalho', 'Prova', 'Estudo'] as const
/** 'Estudo' = tarefa de estudo: nunca vale nota. */
export type TipoEntrega = (typeof TIPOS_ENTREGA)[number]

export interface Entrega {
  id: string
  titulo: string
  materiaId: string
  tipo: TipoEntrega
  data: string // 'YYYY-MM-DD'
  hora: string // 'HH:MM' ou ''
  valeNota: boolean // sempre false em 'Estudo'
  avaliacaoId: string | null // Avaliacao em Notas; só faz sentido se valeNota
  observacao: string
  entregue: boolean
  etapa?: 'fazer' | 'fazendo' // coluna do quadro enquanto pendente; ausente = 'fazer'. Ordem na coluna = sempre por prazo.
}

export interface Avaliacao {
  id: string
  nome: string
  peso: number // % (0–100)
  nota: number | null // 0–10; null = pendente
}

export interface LinkDisciplina { id: string; rotulo: string; url: string }

/** Dados da matéria no semestre corrente. Ausente em `disciplinas` = tudo vazio (ver `infoDisciplina`). */
export interface InfoDisciplina {
  nome: string // nome real da optativa; '' = nome do currículo
  professor: string
  email: string
  sala: string
  links: LinkDisciplina[]
  anotacoes: string
  faltas: number
  aulasPrevistas: number | null
}

export type Resultado = 'aprovado' | 'reprovado' | 'trancado'

/** Uma matéria num semestre já encerrado (fotografia congelada). */
export interface Cursada {
  materiaId: string
  resultado: Resultado
  notaFinal: number | null
  avaliacoes: Avaliacao[]
  info: InfoDisciplina
}

export interface SemestreEncerrado extends Semestre {
  encerradoEm: string // ISO
  arquivado: boolean // só esconde da lista padrão; nunca apaga
  cursadas: Cursada[]
  aulas: Aula[]
  entregas: Entrega[]
}

export interface Preferencias {
  navAberta: boolean
  tema: 'claro' | 'escuro' // padrão = preferência do sistema na primeira visita
  // Cada módulo tem duas visões (variantes A/B dos wireframes); ambas são mantidas.
  mapa: 'fase' | 'area'
  semana: 'grade' | 'agenda'
  semanaPeriodo: 'semana' | 'mes'
  entregas: 'quadro' | 'calendario'
  notas: 'tabela' | 'simulador'
}

export interface AppState {
  v: 2
  // ---- semestre corrente (mesmo formato da v1) ----
  status: Record<string, StatusMateria> // por Materia.id
  semestre: Semestre
  aulas: Aula[]
  entregas: Entrega[]
  notas: Record<string, Avaliacao[]> // por Materia.id
  // ---- v2 ----
  disciplinas: Record<string, InfoDisciplina> // por Materia.id
  historico: SemestreEncerrado[] // ordem cronológica de encerramento
  _quarentena?: unknown[] // itens inválidos lidos de um documento: guardados, nunca descartados
  /** Preferências de interface: por aparelho (chave local própria), fora do documento salvo/sincronizado. */
  prefs: Preferencias
}

/** O que é salvo/sincronizado: o estado sem `prefs`. */
export type Documento = Omit<AppState, 'prefs'>

export const MEDIA_MINIMA = 6 // regra de aprovação: média ≥ 6,0 (e frequência ≥ 75%, informativa)
