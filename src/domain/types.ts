// CONTRATO COMPARTILHADO entre as 4 frentes. Só o orquestrador altera este arquivo.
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
  rotulo: string // "2026/2"
  inicio: string // 'YYYY-MM-DD' ou ''
  fim: string // 'YYYY-MM-DD' ou ''
}

export type TipoEntrega = 'Lista' | 'Trabalho' | 'Prova'

export interface Entrega {
  id: string
  titulo: string
  materiaId: string
  tipo: TipoEntrega
  data: string // 'YYYY-MM-DD'
  hora: string // 'HH:MM' ou ''
  valeNota: boolean
  avaliacaoId: string | null // Avaliacao em Notas; só faz sentido se valeNota
  observacao: string
  entregue: boolean
  ordem?: number // posição manual dentro da coluna do quadro; ausente = por data, depois dos ordenados
  etapa?: 'fazer' | 'fazendo' // coluna do quadro enquanto pendente; ausente = 'fazer'
}

export interface Avaliacao {
  id: string
  nome: string
  peso: number // % (0–100)
  nota: number | null // 0–10; null = pendente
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
  v: 1
  status: Record<string, StatusMateria> // por Materia.id
  semestre: Semestre
  aulas: Aula[]
  entregas: Entrega[]
  notas: Record<string, Avaliacao[]> // por Materia.id
  prefs: Preferencias
}

export const MEDIA_MINIMA = 6 // regra de aprovação: média ≥ 6,0 (e frequência ≥ 75%, informativa)
