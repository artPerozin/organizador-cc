// "+ Lançar nota": escolhe uma avaliação pendente (de qualquer matéria cursando) e digita a nota. Ver docs/fronts/notas.md.
import { useId, useRef, useState, type FormEvent } from 'react'
import { useStore } from '@/store/store'
import { materia } from '@/domain/selectors'
import { lancarNota } from './actions'
import { ERRO_NOTA, fmtNum, lerNota } from './domain'

export function LancarNota({ ids, preferida, onFechar, onLancada }: {
  ids: string[]; preferida?: string; onFechar: () => void
  onLancada: (materiaId: string, texto: string) => void
}) {
  const { state, update } = useStore()
  const grupos = ids.map((id) => ({ id, pend: (state.notas[id] ?? []).filter((a) => a.nota === null) })).filter((g) => g.pend.length)
  const primeira = grupos.find((g) => g.id === preferida) ?? grupos[0]
  const [escolha, setEscolha] = useState(primeira ? `${primeira.id}\n${primeira.pend[0].id}` : '')
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState('')
  const campo = useRef<HTMLInputElement>(null)
  const erroId = useId()

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    const r = lerNota(texto)
    if (!r.ok || r.valor === null) { setErro(ERRO_NOTA); campo.current?.focus(); return }
    const [materiaId, avId] = escolha.split('\n')
    const a = state.notas[materiaId]?.find((x) => x.id === avId)
    if (!a) return
    update(lancarNota(materiaId, avId, r.valor))
    onLancada(materiaId, `Nota ${fmtNum(r.valor)} lançada em ${materia(materiaId)?.sigla ?? materiaId} · ${a.nome}.`)
  }

  return (
    <form className="card nt-lancar" aria-label="Lançar nota" onSubmit={enviar} noValidate
      onKeyDown={(e) => { if (e.key === 'Escape') onFechar() }}>
      {grupos.length === 0 ? <>
        <p className="nt-vazio">Todas as avaliações já têm nota.</p>
        <button type="button" className="btn" onClick={onFechar} autoFocus>Fechar</button>
      </> : <>
        <label className="field nt-lancar-aval">Avaliação pendente
          <select className="input" value={escolha} onChange={(e) => setEscolha(e.target.value)} autoFocus>
            {/* sigla no texto da opção: com o select fechado, rótulo de optgroup não aparece e "Prova 2" fica ambíguo */}
            {grupos.flatMap((g) => g.pend.map((a) => (
              <option key={a.id} value={`${g.id}\n${a.id}`}>{materia(g.id)?.sigla ?? g.id} · {a.nome} ({fmtNum(a.peso)}%)</option>
            )))}
          </select>
        </label>
        <label className="field nt-lancar-nota">Nota (0–10)
          <input ref={campo} className="input" type="text" inputMode="decimal" placeholder="Ex.: 7,5" value={texto}
            aria-invalid={erro ? true : undefined} aria-describedby={erro ? erroId : undefined}
            onChange={(e) => { setTexto(e.target.value); setErro('') }} />
        </label>
        <button type="submit" className="btn btn--primary">Lançar</button>
        <button type="button" className="btn" onClick={onFechar}>Cancelar</button>
        {erro && <p id={erroId} className="nt-erro nt-erro--linha" role="alert">{erro}</p>}
      </>}
    </form>
  )
}
