import { useId, useState, type FormEvent } from 'react'
import type { Entrega } from '@/domain/types'
import { materia } from '@/domain/selectors'
import { materiasCursando, useStore } from '@/store/store'
import { sucesso } from '@/ui/feedback'
import { adicionar, editar } from './actions'
import { NOVA_AVALIACAO, RASCUNHO_VAZIO, rascunhoDe, TIPOS, validar, type CampoErro, type Erros, type Rascunho } from './domain'

/** Formulário de entrega (RF-E6): "Nova entrega" ou, com `entrega`, "Editar entrega". Com `onCancelar` abre focado (painel/modal). */
export function NovaEntrega({ entrega, onSalvo, onCancelar }: { entrega?: Entrega; onSalvo?: () => void; onCancelar?: () => void }) {
  const { state, update } = useStore()
  const [r, setR] = useState<Rascunho>(() => (entrega ? rascunhoDe(entrega) : RASCUNHO_VAZIO))
  const [erros, setErros] = useState<Erros>({})
  const [aviso, setAviso] = useState('')
  const id = useId()

  // Valores efetivos derivados: a lista de matérias/avaliações pode mudar (Mapa/Notas) com o formulário aberto.
  const materias = materiasCursando(state)
  const materiaId = materias.includes(r.materiaId) ? r.materiaId : (materias[0] ?? '')
  const avaliacoes = state.notas[materiaId] ?? []
  const avaliacao = r.avaliacao === NOVA_AVALIACAO || avaliacoes.some((a) => a.id === r.avaliacao)
    ? r.avaliacao : (avaliacoes[0]?.id ?? NOVA_AVALIACAO)
  const atual: Rascunho = { ...r, materiaId, avaliacao }

  const mudar = <K extends keyof Rascunho>(k: K, v: Rascunho[K]) => {
    setR((x) => ({ ...x, [k]: v }))
    setAviso('')
    setErros((e) => { const n = { ...e }; delete n[k as CampoErro]; return n })
  }

  const salvar = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    const e = validar(atual)
    setErros(e)
    const primeiro = Object.keys(e)[0]
    if (primeiro) {
      ev.currentTarget.querySelector<HTMLElement>(`[name="${primeiro}"]`)?.focus()
      return
    }
    update(entrega ? editar(entrega.id, atual) : adicionar(atual))
    const msg = `Entrega "${atual.titulo.trim()}" ${entrega ? 'atualizada' : 'criada'}.`
    if (!entrega) { setR(RASCUNHO_VAZIO); setAviso(msg) }
    sucesso(msg)
    onSalvo?.()
  }

  const inv = (k: CampoErro) => (erros[k] ? { 'aria-invalid': true, 'aria-describedby': `${id}-${k}` } : {})
  const msg = (k: CampoErro) => erros[k] && <p id={`${id}-${k}`} className="ent-erro">{erros[k]}</p>

  return (
    <aside className="card ent-form" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`}>{entrega ? 'Editar entrega' : 'Nova entrega'}</h2>
      <form noValidate onSubmit={salvar}>
        <div className="ent-campo">
          <label className="field">Título
            <input className="input" type="text" name="titulo" placeholder="Ex.: Lista 7" required autoFocus={!!onCancelar}
              value={r.titulo} onChange={(e) => mudar('titulo', e.target.value)} {...inv('titulo')} />
          </label>
          {msg('titulo')}
        </div>
        <div className="ent-campo">
          <label className="field">Matéria
            <select className="input" name="materiaId" required value={materiaId}
              onChange={(e) => mudar('materiaId', e.target.value)} {...inv('materiaId')}>
              {materias.length === 0 && <option value="">Nenhuma matéria cursando</option>}
              {materias.map((m) => <option key={m} value={m}>{materia(m)?.sigla ?? m} — {materia(m)?.nome ?? m}</option>)}
            </select>
          </label>
          {msg('materiaId')}
        </div>
        <fieldset className="ent-tipos" aria-describedby={erros.tipo ? `${id}-tipo` : undefined}>
          <legend>Tipo</legend>
          <div>
            {TIPOS.map((t) => (
              <label key={t} className="ent-radio">
                <input type="radio" name="tipo" value={t} required checked={r.tipo === t}
                  onChange={() => mudar('tipo', t)} aria-invalid={erros.tipo ? true : undefined} />{t}
              </label>
            ))}
          </div>
          {msg('tipo')}
        </fieldset>
        <div className="ent-linha">
          <div className="ent-campo ent-campo--data">
            <label className="field">Data
              <input className="input" type="date" name="data" required value={r.data}
                onChange={(e) => mudar('data', e.target.value)} {...inv('data')} />
            </label>
            {msg('data')}
          </div>
          <label className="field ent-campo--hora">Hora
            <input className="input" type="time" name="hora" value={r.hora} onChange={(e) => mudar('hora', e.target.value)} />
          </label>
        </div>
        <div className="ent-nota">
          <label className="ent-check">
            <input type="checkbox" checked={r.valeNota} onChange={(e) => mudar('valeNota', e.target.checked)} />Vale nota
          </label>
          <label className="field">Avaliação em Notas
            <select className="input" name="avaliacao" value={avaliacao} disabled={!r.valeNota}
              onChange={(e) => mudar('avaliacao', e.target.value)}>
              {avaliacoes.map((a) => <option key={a.id} value={a.id}>{a.nome} ({a.peso}%)</option>)}
              <option value={NOVA_AVALIACAO}>Nova avaliação…</option>
            </select>
          </label>
          {r.valeNota && avaliacao === NOVA_AVALIACAO && (
            <div className="ent-campo">
              <label className="field">Nome da nova avaliação
                <input className="input" type="text" name="novaAvaliacao" placeholder="Ex.: Seminário" required
                  value={r.novaAvaliacao} onChange={(e) => mudar('novaAvaliacao', e.target.value)} {...inv('novaAvaliacao')} />
              </label>
              {msg('novaAvaliacao')}
            </div>
          )}
        </div>
        <label className="field">Observação
          <textarea className="input ent-obs" rows={2} placeholder="Capítulos, link do enunciado…"
            value={r.observacao} onChange={(e) => mudar('observacao', e.target.value)} />
        </label>
        <div className="ent-botoes">
          <button type="submit" className="btn btn--primary">{entrega ? 'Salvar alterações' : 'Salvar entrega'}</button>
          {onCancelar && <button type="button" className="btn" onClick={onCancelar}>Cancelar</button>}
        </div>
        {/* live region sempre montada (sem display:none) para o leitor de tela anunciar */}
        <p role="status" className={aviso ? 'ent-aviso' : 'sr-only'}>{aviso}</p>
      </form>
    </aside>
  )
}
