// Links da disciplina: abrem em nova aba; adicionar/editar em diálogo (só http/https); remover com Desfazer.
import { useId, useState, type FormEvent } from 'react'
import { useStore } from '@/store/store'
import { infoDisciplina } from '@/domain/selectors'
import type { LinkDisciplina } from '@/domain/types'
import { novoId } from '@/lib/id'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { toast } from '@/ui/feedback'
import { Field, Input } from '@/ui/Field'
import { Icon } from '@/ui/Icon'
import { removerLink, restaurarLink, salvarLink } from './actions'
import { hostDe, normalizarUrl, rotuloSugerido, SUGESTOES_ROTULO } from './domain'

export function Links({ id, tituloId }: { id: string; tituloId: string }) {
  const { state, update } = useStore()
  const links = infoDisciplina(state, id).links
  const [editando, setEditando] = useState<LinkDisciplina | 'novo' | null>(null)
  const remover = (l: LinkDisciplina, i: number) => {
    update(removerLink(id, l.id))
    toast(`Link “${l.rotulo}” removido.`, { acao: { rotulo: 'Desfazer', aoClicar: () => update(restaurarLink(id, l, i)) } })
  }
  return (
    <section className="dc-secao" aria-labelledby={tituloId}>
      <div className="dc-secao-topo">
        <h2 id={tituloId}>Links</h2>
        <Button icone="adicionar" onClick={() => setEditando('novo')}>Adicionar link</Button>
      </div>
      {links.length === 0 ? (
        <p className="dc-vazio">Guarde aqui o Moodle, o plano de ensino, a pasta do Drive e o grupo da turma.</p>
      ) : (
        <ul className="dc-links">
          {links.map((l, i) => {
            const seguro = normalizarUrl(l.url) // dado pode vir de backup/nuvem: só vira link se for http(s)
            return (
              <li key={l.id} className="dc-link">
                <a className="dc-link-a" href={seguro.ok ? seguro.valor : undefined} target="_blank" rel="noopener noreferrer">
                  <Icon nome="link" />
                  <span className="dc-link-textos"><span className="dc-link-rot">{l.rotulo}</span>{' '}<span className="dc-link-host">{hostDe(l.url)}</span></span>
                  {' '}<span className="sr-only">(abre em nova aba)</span>
                </a>
                <Button variante="ghost" icone="editar" aria-label={`Editar link ${l.rotulo}`} onClick={() => setEditando(l)} />
                <Button variante="ghost" icone="excluir" aria-label={`Remover link ${l.rotulo}`} onClick={() => remover(l, i)} />
              </li>
            )
          })}
        </ul>
      )}
      {editando && <DialogoLink materiaId={id} link={editando === 'novo' ? undefined : editando} onFechar={() => setEditando(null)} />}
    </section>
  )
}

function DialogoLink({ materiaId, link, onFechar }: { materiaId: string; link?: LinkDisciplina; onFechar: () => void }) {
  const { update } = useStore()
  const [url, setUrl] = useState(link?.url ?? '')
  const [rotulo, setRotulo] = useState(link?.rotulo ?? '')
  const [erro, setErro] = useState<string>()
  const formId = useId()
  const leitura = normalizarUrl(url)
  const sugerido = leitura.ok ? rotuloSugerido(leitura.valor) : ''

  const salvar = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    if (!leitura.ok) { setErro(leitura.erro); ev.currentTarget.querySelector<HTMLElement>('input')?.focus(); return }
    const nome = rotulo.trim() || sugerido
    update(salvarLink(materiaId, { id: link?.id ?? novoId(), rotulo: nome, url: leitura.valor }))
    toast(link ? `Link “${nome}” atualizado.` : `Link “${nome}” adicionado.`)
    onFechar()
  }

  return (
    <Dialog titulo={link ? 'Editar link' : 'Adicionar link'} onFechar={onFechar}
      rodape={<><Button data-fechar>Cancelar</Button><Button variante="primary" type="submit" form={formId}>Salvar link</Button></>}>
      <form id={formId} className="dc-form" noValidate onSubmit={salvar}>
        <Field rotulo="Endereço" erro={erro} dica={erro ? undefined : 'Cole o endereço; “moodle.udesc.br/…” vira https:// sozinho.'}>
          <Input type="url" inputMode="url" value={url} placeholder="https://moodle.udesc.br/…" autoComplete="off"
            onChange={(e) => { setUrl(e.target.value); setErro(undefined) }}
            onBlur={() => { if (url.trim() && !leitura.ok) setErro(leitura.erro) }} />
        </Field>
        <Field rotulo="Nome do link" dica={sugerido && !rotulo.trim() ? `Vazio fica “${sugerido}”.` : undefined}>
          <Input value={rotulo} placeholder={sugerido || 'Ex.: Moodle'} onChange={(e) => setRotulo(e.target.value)} />
        </Field>
        <div className="dc-sugestoes" role="group" aria-label="Sugestões de nome">
          {SUGESTOES_ROTULO.map((s) => (
            <button key={s} type="button" className="dc-chip" aria-pressed={rotulo === s} onClick={() => setRotulo(s)}>{s}</button>
          ))}
        </div>
      </form>
    </Dialog>
  )
}
