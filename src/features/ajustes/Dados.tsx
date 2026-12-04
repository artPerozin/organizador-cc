// Seção "Seus dados": baixar e restaurar backup, carregar o exemplo (só com o app vazio) e itens que não puderam ser lidos.
import { useRef, useState, type ChangeEvent } from 'react'
import type { AppState } from '@/domain/types'
import { useStore } from '@/store/store'
import { baixar, exportarBackup, importarBackup } from '@/lib/backup'
import { hoje } from '@/lib/datas'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { erro, sucesso, toast } from '@/ui/feedback'
import { carregarExemplo, substituirDados } from './actions'
import { estaVazio, nomeDaQuarentena, nomeDoBackup, resumoDados } from './domain'
import { Item, Secao } from './Partes'

const ERRO_ARQUIVO = {
  futuro: 'Este backup foi feito por uma versão mais nova do app. Recarregue a página para atualizar o app e tente de novo. Nada foi alterado.',
  invalido: 'O arquivo não é um backup do Organizador ou está corrompido. Nada foi alterado.',
}

export function SecaoDados() {
  const { state, update } = useStore()
  const arquivo = useRef<HTMLInputElement>(null)
  const [restaurando, setRestaurando] = useState<AppState | null>(null)
  const quarentena = state._quarentena ?? []

  const baixarBackup = () => { baixar(nomeDoBackup(hoje()), exportarBackup(state)); toast('Backup baixado.') }

  const ler = async (ev: ChangeEvent<HTMLInputElement>) => {
    const f = ev.target.files?.[0]
    ev.target.value = '' // escolher o mesmo arquivo de novo também dispara
    if (!f) return
    const carga = importarBackup(await f.text())
    if (!carga.ok) { erro('Não consegui restaurar este arquivo', ERRO_ARQUIVO[carga.motivo]); return }
    setRestaurando(carga.estado)
  }

  const exemplo = () => {
    const antes = state
    update(carregarExemplo)
    toast('Dados de exemplo carregados.', { acao: { rotulo: 'Desfazer', aoClicar: () => update(substituirDados(antes)) } })
  }

  return (
    <Secao id="aj-dados" titulo="Seus dados" descricao="Uma cópia em arquivo protege anos de notas e histórico.">
      <Item titulo="Baixar backup" acao={<Button onClick={baixarBackup}>Baixar backup</Button>}>
        <p>Um arquivo JSON com tudo: matérias, aulas, entregas, notas e histórico ({resumoDados(state)}).</p>
      </Item>
      <Item titulo="Restaurar backup" acao={<Button onClick={() => arquivo.current?.click()}>Restaurar backup</Button>}>
        <p>Troca os dados atuais pelos de um arquivo de backup. Antes, mostramos o que vai entrar e pedimos confirmação.</p>
        <input ref={arquivo} type="file" accept="application/json,.json" hidden aria-label="Arquivo de backup" onChange={ler} />
      </Item>
      {estaVazio(state) && (
        <Item titulo="Carregar dados de exemplo" acao={<Button onClick={exemplo}>Carregar exemplo</Button>}>
          <p>Um semestre fictício (2026/2, três matérias com aulas, entregas e notas) para conhecer o app. Dá para desfazer.</p>
        </Item>
      )}
      {quarentena.length > 0 && (
        <Item tom="aviso" titulo={`${quarentena.length} ${quarentena.length === 1 ? 'item não pôde ser lido' : 'itens não puderam ser lidos'}`}
          acao={<Button onClick={() => baixar(nomeDaQuarentena(hoje()), JSON.stringify(quarentena, null, 2))}>Baixar itens não lidos</Button>}>
          <p>Vieram com um formato que o app não reconhece. Ficam guardados, fora das telas; baixe-os para conferir ou pedir ajuda.</p>
        </Item>
      )}

      {restaurando && (
        <Dialog titulo="Restaurar este backup?" onFechar={() => setRestaurando(null)} className="aj-dlg-curto"
          rodape={<>
            <Button className="aj-rodape-esq" onClick={baixarBackup}>Baixar backup atual</Button>
            <Button data-fechar>Cancelar</Button>
            <Button variante="primary" onClick={() => {
              update(substituirDados(restaurando))
              setRestaurando(null)
              sucesso('Backup restaurado.')
            }}>Substituir meus dados</Button>
          </>}>
          <div className="aj-restaurar">
            <p>O arquivo tem <strong>{resumoDados(restaurando)}</strong>.</p>
            {!!restaurando._quarentena?.length && (
              <p>Ele também tem {restaurando._quarentena.length} item(ns) que não puderam ser lidos; ficam guardados, fora das telas.</p>
            )}
            <p className="aj-alerta">Seus dados atuais ({resumoDados(state)}) serão substituídos por estes. Para guardar uma cópia deles, baixe o backup atual antes.</p>
          </div>
        </Dialog>
      )}
    </Secao>
  )
}
