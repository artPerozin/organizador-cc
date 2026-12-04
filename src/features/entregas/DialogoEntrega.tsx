import { useId, useState } from 'react'
import type { Entrega } from '@/domain/types'
import { fmtNum } from '@/domain/notas'
import { materiasCursando, nomeMateria, siglaMateria, textoPeso } from '@/domain/selectors'
import { novoId } from '@/lib/id'
import { useHoje } from '@/lib/useHoje'
import { useStore } from '@/store/store'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { sucesso } from '@/ui/feedback'
import { Field, Input, Select, Textarea } from '@/ui/Field'
import { Icon } from '@/ui/Icon'
import { Segmented } from '@/ui/Segmented'
import { adicionar, editar } from './actions'
import {
  avaliacaoSugerida, COLUNAS, colunaDe, dataCompleta, estadoDe, linkNotas, NOVA_AVALIACAO, rascunhoDe, rascunhoNovo, textoRelativo, TIPOS, validar,
  type CampoErro, type Coluna, type Erros, type Rascunho,
} from './domain'
import { useAcoesEntrega } from './useAcoes'
import { GlifoEstado } from './GlifoEstado'

/** Faixa do topo do diálogo de uma entrega existente: estado, prazo, ações imediatas (concluir/reabrir, mover, lançar nota). */
function Situacao({ e, onConcluir }: { e: Entrega; onConcluir: () => void }) {
  const { state } = useStore()
  const ref = useHoje()
  const { moverPara } = useAcoesEntrega()
  const est = estadoDe(e, ref)
  const peso = textoPeso(e, state.notas)
  return (
    <section className="ent-sit" aria-label="Situação">
      <div className="ent-sit-linha">
        <p className="ent-sit-texto">
          <span className={`ent-prazo ent-prazo--${est}`}><GlifoEstado estado={est} />{textoRelativo(e, ref)}</span>
          <span className="ent-sit-data">{dataCompleta(e, ref)}{peso && ` · ${peso}`}</span>
        </p>
        <div className="ent-sit-acoes">
          {est === 'aguardando' && <a className="btn" href={linkNotas(e.materiaId)}>Lançar nota</a>}
          {e.entregue
            ? <Button onClick={() => moverPara(e, 'fazer')}>Reabrir</Button>
            : <Button icone="check" onClick={onConcluir}>Concluir</Button>}
        </div>
      </div>
      <Segmented<Coluna> rotulo="Mover para" valor={colunaDe(e)} onChange={(c) => moverPara(e, c)}
        opcoes={COLUNAS.map((c) => ({ valor: c.id, rotulo: c.rotulo }))} />
    </section>
  )
}

/**
 * Diálogo único de entrega (abrir/criar/editar), exportado para Semana e Hoje abrirem uma entrega sem duplicar código.
 * `id` = entrega existente; sem ele, cria uma nova com `inicial` (data do dia clicado, matéria do filtro) como padrão.
 */
export function DialogoEntrega({ id, inicial, onFechar }:
  { id?: string; inicial?: { data?: string; materiaId?: string }; onFechar: () => void }) {
  const { state, update } = useStore()
  const ref = useHoje()
  const { concluir, excluir } = useAcoesEntrega()
  const entrega = id ? state.entregas.find((e) => e.id === id) : undefined
  const [r, setR] = useState<Rascunho>(() => (entrega ? rascunhoDe(entrega) : rascunhoNovo(ref, inicial)))
  const [erros, setErros] = useState<Erros>({})
  const [tocados, setTocados] = useState<Partial<Record<CampoErro, true>>>({})
  const formId = useId()

  // Valores efetivos: matérias e avaliações podem mudar com o diálogo aberto. Matéria fora de "cursando" continua escolhível na edição.
  const cursando = materiasCursando(state)
  const opcoes = entrega && !cursando.includes(entrega.materiaId) ? [entrega.materiaId, ...cursando] : cursando
  const materiaId = opcoes.includes(r.materiaId) ? r.materiaId : (opcoes[0] ?? '')
  const avaliacoes = state.notas[materiaId] ?? []
  const avaliacao = r.avaliacao === NOVA_AVALIACAO || avaliacoes.some((a) => a.id === r.avaliacao)
    ? r.avaliacao : avaliacaoSugerida(state, materiaId, r.tipo, id)
  const atual: Rascunho = { ...r, materiaId, avaliacao }
  const estudo = r.tipo === 'Estudo'
  const novaAv = r.valeNota && !estudo && avaliacao === NOVA_AVALIACAO

  const mudar = <K extends keyof Rascunho>(k: K, v: Rascunho[K]) => {
    // trocar tipo/matéria volta a avaliação para a sugerida (a escolhida era de outra matéria/tipo)
    const reinicia = k === 'tipo' || k === 'materiaId' ? { avaliacao: '' } : {}
    setR((x) => ({ ...x, [k]: v, ...reinicia }))
    setTocados((t) => ({ ...t, [k]: true }))
    setErros((e) => { const n = { ...e }; delete n[k as CampoErro]; return n })
  }
  /** Valida no blur (só campo já mexido: abrir e cancelar não acusa erro). */
  const aoSair = (k: CampoErro) => () => { if (tocados[k]) setErros((e) => ({ ...e, [k]: validar(atual)[k] })) }

  if (id && !entrega) return null // excluída enquanto aberta

  const salvar = (concluirTambem: boolean) => {
    const e = validar(atual)
    setErros(e)
    const primeiro = Object.keys(e)[0]
    if (primeiro) {
      document.getElementById(formId)?.querySelector<HTMLElement>(`[name="${primeiro}"]`)?.focus()
      return
    }
    const novo = entrega?.id ?? novoId()
    update(entrega ? editar(novo, atual) : adicionar(atual, novo))
    onFechar()
    const nome = `${atual.titulo.trim()} · ${siglaMateria(state, materiaId)}`
    if (concluirTambem && entrega) concluir({ ...entrega, titulo: atual.titulo.trim(), materiaId })
    else sucesso(`“${nome}” ${entrega ? 'atualizada' : 'criada'}.`)
  }

  return (
    <Dialog titulo={entrega ? 'Editar entrega' : 'Nova entrega'} onFechar={onFechar} className="ent-dlg"
      rodape={<>
        {entrega && (
          <Button variante="danger" icone="excluir" title="Excluir" onClick={async () => { if (await excluir(entrega)) onFechar() }}>
            <span className="ent-rot-largo">Excluir</span>
          </Button>
        )}
        <Button data-fechar>Cancelar</Button>
        <Button variante="primary" type="submit" form={formId}>Salvar entrega</Button>
      </>}>
      {entrega && <Situacao e={entrega} onConcluir={() => salvar(true)} />}
      <form id={formId} className="ent-form" noValidate onSubmit={(ev) => { ev.preventDefault(); salvar(false) }}>
        <Field rotulo="Título" erro={erros.titulo}>
          <Input name="titulo" autoComplete="off" placeholder="Ex.: Lista 7" value={r.titulo}
            onChange={(e) => mudar('titulo', e.target.value)} onBlur={aoSair('titulo')} />
        </Field>
        <Field rotulo="Matéria" erro={erros.materiaId}>
          <Select name="materiaId" value={materiaId} onChange={(e) => mudar('materiaId', e.target.value)}>
            {opcoes.length === 0 && <option value="">Nenhuma matéria cursando</option>}
            {opcoes.map((m) => <option key={m} value={m}>{siglaMateria(state, m)} — {nomeMateria(state, m)}</option>)}
          </Select>
        </Field>
        <fieldset className="ent-tipos" aria-describedby={erros.tipo ? `${formId}-tipo` : undefined}>
          <legend>Tipo</legend>
          <div>
            {TIPOS.map((t) => (
              <label key={t} className="ent-radio">
                <input type="radio" name="tipo" value={t} checked={r.tipo === t} onChange={() => mudar('tipo', t)} />{t}
              </label>
            ))}
          </div>
          {erros.tipo && <p id={`${formId}-tipo`} className="field-erro"><Icon nome="alerta" tamanho={16} />{erros.tipo}</p>}
        </fieldset>
        <div className="ent-linha">
          <Field rotulo="Data" erro={erros.data}>
            <Input type="date" name="data" value={r.data} onChange={(e) => mudar('data', e.target.value)} onBlur={aoSair('data')} />
          </Field>
          <Field rotulo="Hora" dica="Vazia = fim do dia">
            <Input type="time" name="hora" value={r.hora} onChange={(e) => mudar('hora', e.target.value)} />
          </Field>
        </div>
        {estudo ? (
          <p className="ent-dica">Estudo não vale nota: serve para planejar sessões antes da prova.</p>
        ) : (
          <div className="ent-nota">
            <label className="ent-check">
              <input type="checkbox" checked={r.valeNota} onChange={(e) => mudar('valeNota', e.target.checked)} />Vale nota
            </label>
            {r.valeNota && (
              <Field rotulo="Avaliação em Notas">
                <Select name="avaliacao" value={avaliacao} onChange={(e) => mudar('avaliacao', e.target.value)}>
                  {avaliacoes.map((a) => <option key={a.id} value={a.id}>{a.nome} ({fmtNum(a.peso)}%)</option>)}
                  <option value={NOVA_AVALIACAO}>Nova avaliação…</option>
                </Select>
              </Field>
            )}
            {novaAv && (
              <div className="ent-linha">
                <Field rotulo="Nome da avaliação" erro={erros.novaAvaliacao}>
                  <Input name="novaAvaliacao" autoComplete="off" placeholder="Ex.: Seminário" value={r.novaAvaliacao}
                    onChange={(e) => mudar('novaAvaliacao', e.target.value)} onBlur={aoSair('novaAvaliacao')} />
                </Field>
                <Field rotulo="Peso (%)" erro={erros.pesoAvaliacao} className="ent-peso">
                  <Input name="pesoAvaliacao" inputMode="decimal" autoComplete="off" placeholder="Ex.: 20" value={r.pesoAvaliacao}
                    onChange={(e) => mudar('pesoAvaliacao', e.target.value)} onBlur={aoSair('pesoAvaliacao')} />
                </Field>
              </div>
            )}
          </div>
        )}
        <Field rotulo="Observação">
          <Textarea name="observacao" rows={3} placeholder="Capítulos, link do enunciado…" value={r.observacao}
            onChange={(e) => mudar('observacao', e.target.value)} />
        </Field>
      </form>
    </Dialog>
  )
}
