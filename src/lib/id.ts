/** Id único para toda entidade nova (entrega, avaliação, aula, semestre…). Ids já salvos nunca são trocados. */
export function novoId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  // randomUUID só existe em contexto seguro (HTTPS/localhost); em http na rede local cai aqui.
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 10)}`
}
