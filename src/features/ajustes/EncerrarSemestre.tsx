// Assistente "Encerrar semestre" em 3 passos: o que acontece · situação final de cada matéria · próximo semestre e resumo.
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import type { Resultado } from '@/domain/types'
import { useStore } from '@/store/store'
import { nomeMateria, siglaMateria } from '@/domain/selectors'
import { calc } from '@/domain/notas'
import { encerrarSemestre, propostaDeEncerramento } from '@/domain/semestres'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { Field, Input } from '@/ui/Field'
import { Icon } from '@/ui/Icon'
import { MateriaDot, corDaMateria } from '@/ui/MateriaDot'
import { Segmented } from '@/ui/Segmented'
import { erro, sucesso } from '@/ui/feedback'
import { cx } from '@/ui/cx'
import {
  juntar, linhasIniciais, paraDecisoes, proximoRotulo, resumoDecisoes, textoMedia, validarDecisoes, validarFormSemestre,
  type ErrosEncerramento, type ErrosSemestre, type FormSemestre, type LinhaEncerramento,
} from './domain'

const PASSOS = ['O que acontece', 'Situação final', 'Próximo semestre'] as const
const SITUACOES: { valor: Resultado; rotulo: string }[] =
  [{ valor: 'aprovado', rotulo: 'Aprovado' }, { valor: 'reprovado', rotulo: 'Reprovado' }, { valor: 'trancado', rotulo: 'Trancado' }]
const ROTULO_SITUACAO: Record<Resultado, string> = { aprovado: 'Aprovado', reprovado: 'Reprovado', trancado: 'Trancado' }

export function EncerrarSemestre({ onFechar }: { onFechar: () => void }) {
  const { state, update } = useStore()
  const navigate = useNavigate()
  const atual = state.semestre.rotulo
  const [propostas] = useState(() => propostaDeEncerramento(state))
  const [passo, setPasso] = useState(0)
  const [linhas, setLinhas] = useState(() => linhasIniciais(propostas))
  const [errosLinhas, setErrosLinhas] = useState<ErrosEncerramento>({})
  const [prox, setProx] = useState<FormSemestre>({ rotulo: proximoRotulo(atual), inicio: '', fim: '' })
  const [errosProx, setErrosProx] = useState<ErrosSemestre>({})
  const corpo = useRef<HTMLDivElement>(null)
  const titulo = useRef<HTMLHeadingElement>(null)
  const usados = [...state.historico.map((h) => h.rotulo), atual]
  const sigla = (id: string) => siglaMateria(state, id)

  useEffect(() => { titulo.current?.focus() }, [passo]) // leitor de tela ouve o passo novo

  const mudarLinha = (id: string, p: Partial<LinhaEncerramento>) => {
    setLinhas((ls) => ls.map((l) => (l.materiaId === id ? { ...l, ...p } : l)))
    setErrosLinhas((e) => (e[id] ? { ...e, [id]: { ...e[id], ...Object.fromEntries(Object.keys(p).map((k) => [k, undefined])) } } : e))
  }
  const mudarProx = (k: keyof FormSemestre, v: string) => {
    setProx((x) => ({ ...x, [k]: v }))
    setErrosProx((e) => ({ ...e, [k]: undefined, ...(k === 'inicio' ? { fim: undefined } : {}) }))
  }
  const focarErro = () => corpo.current?.querySelector<HTMLElement>('[aria-invalid=true], [data-erro] button')?.focus()

  const avancar = () => {
    if (passo === 1) {
      const e = validarDecisoes(linhas)
      flushSync(() => setErrosLinhas(e))
      if (Object.keys(e).length) { focarErro(); return }
    }
    if (passo === 2) {
      const e = validarFormSemestre(prox, usados)
      flushSync(() => setErrosProx(e))
      if (Object.keys(e).length) { focarErro(); return }
      const encerrar = encerrarSemestre(paraDecisoes(linhas), { rotulo: prox.rotulo.trim(), inicio: prox.inicio, fim: prox.fim })
      if (encerrar(state) === state) { // as matérias mudaram com o assistente aberto (outra aba): não anunciar o que não aconteceu
        erro('Não deu para encerrar', 'As matérias do semestre mudaram enquanto o assistente estava aberto. Feche e abra de novo.')
        return
      }
      update(encerrar)
      sucesso(`${atual} encerrado. Agora escolha as matérias de ${prox.rotulo.trim()}.`)
      onFechar()
      navigate('/curso')
      return
    }
    setPasso(passo + 1)
  }

  const faltando = Object.values(errosLinhas).filter((e) => e.resultado).length

  return (
    <Dialog titulo={`Encerrar ${atual}`} onFechar={onFechar} className="aj-enc"
      rodape={<>
        {passo > 0 && <Button icone="seta-esq" className="aj-rodape-esq" onClick={() => setPasso(passo - 1)}>Voltar</Button>}
        <Button data-fechar>Cancelar</Button>
        <Button variante="primary" onClick={avancar}>{passo < 2 ? 'Continuar' : `Encerrar ${atual}`}</Button>
      </>}>
      <div ref={corpo} className="aj-enc-corpo">
        <ol className="aj-passos" aria-label="Passos">
          {PASSOS.map((p, i) => (
            <li key={p} className={cx(i < passo && 'aj-passo--feito')} aria-current={i === passo ? 'step' : undefined}>
              <span className="aj-passo-num num" aria-hidden="true">{i < passo ? <Icon nome="check" tamanho={14} /> : i + 1}</span>
              <span className="aj-passo-nome">{p}</span>
            </li>
          ))}
        </ol>

        <div key={passo} className="anim-visao aj-enc-passo">
          <h3 ref={titulo} tabIndex={-1} className="aj-enc-titulo">
            <span className="t-eyebrow aj-enc-olho">Passo {passo + 1} de 3</span>{' '}
            {PASSOS[passo]}
          </h3>

          {passo === 0 && (
            <ul className="aj-enc-explica">
              <li><strong>Nada é apagado.</strong> Aulas, entregas, notas e fichas de {juntar(propostas.map((p) => sigla(p.materiaId)))} vão para o histórico de {atual}, que você consulta em Curso.</li>
              <li><strong>Você confirma a situação final</strong> de cada matéria. Aprovada vira “cursei” no mapa; reprovada ou trancada volta a ficar disponível para cursar de novo.</li>
              <li><strong>O próximo semestre começa vazio.</strong> Depois você escolhe as matérias novas em Curso.</li>
              <li><strong>Mudou de ideia?</strong> Enquanto o semestre novo estiver vazio, “Reabrir {atual}” aqui em Ajustes desfaz tudo.</li>
            </ul>
          )}

          {passo === 1 && <>
            {faltando > 0 && (
              <p role="alert" className="field-erro aj-enc-alerta">
                <Icon nome="alerta" tamanho={16} />{faltando === 1 ? 'Falta escolher a situação de 1 matéria.' : `Falta escolher a situação de ${faltando} matérias.`}
              </p>
            )}
            <ul className="aj-enc-lista">
              {propostas.map((p) => {
                const l = linhas.find((x) => x.materiaId === p.materiaId)!
                const err = errosLinhas[p.materiaId]
                const parcial = p.media !== null && !p.completa
                return (
                  <li key={p.materiaId} className="aj-enc-linha">
                    <div className="aj-enc-mat">
                      <p className="aj-enc-nome"><MateriaDot cor={corDaMateria(state, p.materiaId)} />
                        <span className="aj-enc-sigla">{sigla(p.materiaId)}</span>{' '}<span className="aj-enc-longo">{nomeMateria(state, p.materiaId)}</span></p>
                      <p className={cx('aj-enc-media num', parcial && 'aj-enc-media--parcial')}>
                        {parcial && <Icon nome="meio" tamanho={14} />}
                        {textoMedia(p, calc(state.notas[p.materiaId] ?? []).lw)}
                        {p.sugestao === null && ' · escolha a situação'}
                      </p>
                    </div>
                    <div className="aj-enc-campos">
                      <div className="aj-enc-situacao" data-erro={err?.resultado ? '' : undefined}>
                        <Segmented rotulo={`Situação final de ${sigla(p.materiaId)}`} valor={l.resultado} opcoes={SITUACOES}
                          onChange={(v) => mudarLinha(p.materiaId, { resultado: v })} />
                        {err?.resultado && <p className="field-erro"><Icon nome="alerta" tamanho={16} />{err.resultado}</p>}
                      </div>
                      <Field rotulo={<>Nota final{' '}<span className="sr-only">de {sigla(p.materiaId)}</span></>} erro={err?.nota} className="aj-enc-nota">
                        <Input inputMode="decimal" autoComplete="off" placeholder="—" value={l.nota}
                          onChange={(e) => mudarLinha(p.materiaId, { nota: e.target.value })} />
                      </Field>
                    </div>
                  </li>
                )
              })}
            </ul>
          </>}

          {passo === 2 && <>
            <div className="aj-form">
              <Field rotulo="Nome do próximo semestre" erro={errosProx.rotulo}>
                <Input value={prox.rotulo} autoComplete="off" onChange={(e) => mudarProx('rotulo', e.target.value)}
                  onBlur={() => setErrosProx((x) => ({ ...x, rotulo: validarFormSemestre(prox, usados).rotulo }))} />
              </Field>
              <div className="aj-form-par">
                <Field rotulo="Início das aulas" dica="Opcional; dá para definir depois">
                  <Input type="date" value={prox.inicio} onChange={(e) => mudarProx('inicio', e.target.value)} />
                </Field>
                <Field rotulo="Fim das aulas" erro={errosProx.fim} dica="Opcional">
                  <Input type="date" value={prox.fim} onChange={(e) => mudarProx('fim', e.target.value)}
                    onBlur={() => setErrosProx((x) => ({ ...x, fim: validarFormSemestre(prox, usados).fim }))} />
                </Field>
              </div>
            </div>
            <div className="aj-enc-resumo">
              <p className="aj-enc-resumo-total">{resumoDecisoes(linhas)}</p>
              <ul>
                {linhas.map((l) => (
                  <li key={l.materiaId}>
                    <MateriaDot cor={corDaMateria(state, l.materiaId)} />
                    <span className="aj-enc-sigla">{sigla(l.materiaId)}</span>
                    <span>{l.resultado ? ROTULO_SITUACAO[l.resultado] : ''}</span>
                    <span className="num aj-enc-resumo-nota">{l.nota.trim() || 'sem nota'}</span>
                  </li>
                ))}
              </ul>
            </div>
          </>}
        </div>
      </div>
    </Dialog>
  )
}
