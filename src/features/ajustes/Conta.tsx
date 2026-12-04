// Seção "Conta": com login, e-mail, sincronização, trocar senha, sair deste aparelho e apagar os dados; no modo local, um lembrete.
import { useAuth } from '@/auth/AuthProvider'
import { useSync } from '@/auth/EstadoNuvem'
import type { StatusSync } from '@/auth/sync'
import { Button } from '@/ui/Button'
import { erro, sucesso } from '@/ui/feedback'
import { Item, Secao } from './Partes'

const STATUS: Record<StatusSync, string> = {
  salvo: 'Tudo salvo na nuvem', salvando: 'Enviando para a nuvem…', pendente: 'Alterações ainda não enviadas',
  'somente-leitura': 'Somente leitura', conflito: 'Conflito entre aparelhos',
}

export function SecaoConta() {
  const { configurado, user, recuperarSenha, sair, apagarMeusDados } = useAuth()
  const sync = useSync()

  if (!configurado || !user) {
    return (
      <Secao id="aj-conta" titulo="Conta">
        <Item titulo="Sem conta: modo local">
          <p>Seus dados ficam só neste navegador. Faça backup de vez em quando.</p>
        </Item>
      </Secao>
    )
  }

  const email = user.email ?? ''
  const trocarSenha = async () => {
    const r = await recuperarSenha(email)
    if (r.ok) sucesso(r.mensagem ?? 'Enviamos o link para criar uma senha nova.')
    else erro('Não consegui enviar o link', r.mensagem ?? 'Tente de novo em instantes.')
  }
  const apagar = async () => {
    const r = await apagarMeusDados()
    if (r.ok) sucesso(r.mensagem ?? 'Seus dados foram apagados.')
    else if (r.mensagem) erro('Nada foi apagado', r.mensagem)
  }

  return (
    <Secao id="aj-conta" titulo="Conta" descricao="Seus dados ficam na nuvem e chegam a qualquer aparelho em que você entrar.">
      <Item titulo={email}>
        {sync && <p><span className="aj-sync" data-status={sync.status}>{STATUS[sync.status]}</span> · {sync.aviso}</p>}
      </Item>
      <Item titulo="Trocar senha" acao={<Button onClick={trocarSenha}>Trocar senha</Button>}>
        <p>Enviamos para {email} um link para criar uma senha nova.</p>
      </Item>
      <Item titulo="Sair deste aparelho" acao={<Button icone="sair" onClick={() => void sair()}>Sair deste aparelho</Button>}>
        <p>Os outros aparelhos continuam conectados. Antes de sair, enviamos o que faltar para a nuvem.</p>
      </Item>
      <Item titulo="Apagar meus dados" tom="perigo" acao={<Button variante="danger" icone="excluir" onClick={apagar}>Apagar meus dados</Button>}>
        <p>Apaga a conta e tudo o que ela guardou, na nuvem e neste navegador. Antes de apagar, pedimos confirmação e baixamos uma cópia em JSON.</p>
      </Item>
    </Secao>
  )
}
