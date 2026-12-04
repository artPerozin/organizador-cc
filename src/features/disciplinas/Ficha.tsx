// Ficha da disciplina: nome da optativa, professor, e-mail e sala. Salva ao sair do campo, com "Salvo" discreto.
import { useEffect, useState, type ReactNode } from 'react'
import { useStore } from '@/store/store'
import { atualizarDisciplina } from '@/domain/disciplinas'
import { infoDisciplina, materia } from '@/domain/selectors'
import type { InfoDisciplina } from '@/domain/types'
import { cx } from '@/ui/cx'
import { Field, Input } from '@/ui/Field'
import { Icon } from '@/ui/Icon'
import { lerEmail, type Leitura } from './domain'

/** "Salvo" que some depois de 2,5 s (timer, não animação: com movimento reduzido ele precisa continuar visível). */
export function useSalvo() {
  const [n, setN] = useState(0)
  const [visivel, setVisivel] = useState(false)
  useEffect(() => {
    if (!n) return
    const t = setTimeout(() => setVisivel(false), 2500)
    return () => clearTimeout(t)
  }, [n])
  return [visivel, () => { setVisivel(true); setN((x) => x + 1) }] as const
}

export const Salvo = ({ visivel }: { visivel: boolean }) => (
  <span className="dc-salvo" role="status">{visivel && <><Icon nome="check" tamanho={14} />Salvo</>}</span>
)

const texto = (t: string): Leitura<string> => ({ ok: true, valor: t.trim() })

/** Campo da ficha: texto livre; valida e salva no blur (Enter também); Esc volta ao salvo. */
export function CampoFicha({ rotulo, valor, salvar, ler = texto, dica, placeholder, tipo = 'text', destaque, className, depois }: {
  rotulo: string; valor: string; salvar: (v: string) => void; ler?: (t: string) => Leitura<string>; dica?: ReactNode
  placeholder?: string; tipo?: 'text' | 'email'; destaque?: boolean; className?: string; depois?: ReactNode
}) {
  const [atual, setAtual] = useState(valor)
  const [visto, setVisto] = useState(valor)
  const [erro, setErro] = useState<string>()
  const [salvo, marcar] = useSalvo()
  if (valor !== visto) { setVisto(valor); setAtual(valor) } // mudou por fora (outra aba, desfazer)
  const sair = () => {
    const r = ler(atual)
    if (!r.ok) { setErro(r.erro); return }
    if (r.valor !== valor) { salvar(r.valor); marcar() }
    setAtual(r.valor)
  }
  return (
    <div className={cx('dc-campo', destaque && 'dc-campo--destaque', className)}>
      <Salvo visivel={salvo} />
      <Field rotulo={rotulo} erro={erro} dica={dica}>
        <Input type={tipo} value={atual} placeholder={placeholder} autoComplete="off"
          onChange={(e) => { setAtual(e.target.value); setErro(undefined) }} onBlur={sair}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') { setAtual(valor); setErro(undefined) }
          }} />
      </Field>
      {depois}
    </div>
  )
}

export function Ficha({ id, tituloId }: { id: string; tituloId: string }) {
  const { state, update } = useStore()
  const info = infoDisciplina(state, id)
  const m = materia(id)
  const salvar = (campo: 'nome' | 'professor' | 'email' | 'sala') => (v: string) => {
    const mudanca: Partial<InfoDisciplina> = { [campo]: v }
    update(atualizarDisciplina(id, mudanca))
  }
  return (
    <section className="dc-secao" aria-labelledby={tituloId}>
      <h2 id={tituloId}>Ficha</h2>
      {m?.optativa && (
        <CampoFicha destaque rotulo="Qual optativa é esta?" valor={info.nome} salvar={salvar('nome')} placeholder="Ex.: Computação Gráfica"
          dica={`O nome aparece no lugar de “${m.nome}” em todo o app. Deixe vazio para voltar a “${m.sigla}”.`} />
      )}
      <div className="dc-ficha">
        <CampoFicha rotulo="Professor" valor={info.professor} salvar={salvar('professor')} placeholder="Nome do professor" />
        <CampoFicha rotulo="E-mail" tipo="email" valor={info.email} salvar={salvar('email')} ler={lerEmail} placeholder="nome@udesc.br"
          depois={info.email && <a className="dc-mailto" href={`mailto:${info.email}`}><Icon nome="link" tamanho={16} />Escrever para {info.email}</a>} />
        <CampoFicha rotulo="Sala padrão" valor={info.sala} salvar={salvar('sala')} placeholder="Ex.: F-205" />
      </div>
    </section>
  )
}
