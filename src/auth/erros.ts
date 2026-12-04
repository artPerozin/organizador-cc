export const NAO_CONFIRMADO = 'Confirme seu e-mail antes de entrar: procure o link na sua caixa de entrada.'

/** Mensagens do Supabase Auth → pt-BR, sem culpar o usuário e com saída. */
export function mensagemDeErro(msg: string): string {
  const m = msg.toLowerCase()
  if (m.includes('invalid login')) return 'E-mail ou senha incorretos. Confira e tente de novo.'
  if (m.includes('not confirmed')) return NAO_CONFIRMADO
  if (m.includes('same') && m.includes('password')) return 'A senha nova precisa ser diferente da atual.'
  if (m.includes('already registered')) return 'Este e-mail já tem conta. Use "Entrar".'
  if (m.includes('password') && (m.includes('least') || m.includes('weak'))) return 'Esta senha é curta ou fraca demais para o servidor. Use uma mais longa, misturando letras e números.' // o mínimo é do painel do Supabase
  if (m.includes('rate limit') || m.includes('too many')) return 'Muitas tentativas seguidas. Aguarde um minuto e tente de novo.'
  if (m.includes('fetch') || m.includes('network')) return 'Sem conexão com o servidor. Verifique a internet e tente de novo.'
  return 'Não foi possível concluir agora. Tente novamente.'
}
