import { criarEstadoExemplo } from '@/data/seed'
import type { Avaliacao } from '@/domain/types'
import {
  calc, dataDaAvaliacao, fmt, fmtEntrada, fmtNum, fmtPrecisa, inicioSimulador, lerNome, lerNota, lerPeso, numeroChave, passa, pendentesParaLancar,
  pontos, porRisco, projetar, rotuloSituacao, situacaoAvaliacao, ERRO_NOME, ERRO_NOTA, ERRO_PESO,
} from './domain'

let n = 0
const av = (peso: number, nota: number | null): Avaliacao => ({ id: `x${n++}`, nome: 'A', peso, nota })

describe('fmt (RF-N7)', () => {
  it('pt-BR com 2 casas e arredondamento', () => {
    expect(fmt(5.65)).toBe('5,65')
    expect(fmt(7 / 6)).toBe('1,17')
    expect(fmt(6)).toBe('6,00')
    expect(fmt(0)).toBe('0,00')
    expect(fmtNum(30)).toBe('30')
    expect(fmtNum(33.3)).toBe('33,3')
    expect(fmtNum(0.1 + 0.2)).toBe('0,3')
    expect(fmtEntrada(null)).toBe('')
    expect(fmtEntrada(7.5)).toBe('7,5')
  })
})

describe('calc — seed dos wireframes (aceitação 1)', () => {
  const { notas } = criarEstadoExemplo()
  it('MFO', () => {
    const r = calc(notas.MFO)
    expect(fmt(r.g)).toBe('5,65')
    expect(fmt(r.media!)).toBe('8,07')
    expect([r.lw, r.tw, r.rw]).toEqual([70, 100, 30])
    expect(r.msg).toBe('Precisa de média 1,17 no que falta (30% do peso)')
    expect(r.tom).toBe('ok')
  })
  it('COM', () => {
    const r = calc(notas.COM)
    expect(fmt(r.g)).toBe('2,80')
    expect(fmt(r.media!)).toBe('5,60')
    expect(r.msg).toBe('Precisa de média 6,40 no que falta (50% do peso)')
    expect(r.tom).toBe('warn')
  })
  it('EDA II', () => {
    const r = calc(notas.EDA2)
    expect(fmt(r.g)).toBe('5,05')
    expect(r.msg).toBe('Precisa de média 3,17 no que falta (30% do peso)')
    expect(r.tom).toBe('ok')
  })
})

describe('calc — ramos de RF-N4 (aceitação 2)', () => {
  it('sem peso restante: passou / abaixo de 6,0', () => {
    expect(calc([av(50, 6), av(50, 7)])).toMatchObject({ msg: 'Média final 6,50, passou', tom: 'ok', need: null })
    expect(calc([av(50, 5), av(50, 6)])).toMatchObject({ msg: 'Média final 5,50, abaixo de 6,0', tom: 'bad' })
  })
  it('sem avaliações ou só peso 0 pendente: estado neutro, nunca "Média final 0,00 · Em risco"', () => {
    const neutro = { situacao: 'sem-peso', msg: 'Nenhuma avaliação com peso ainda.', tom: 'neutro' }
    expect(calc([])).toMatchObject({ g: 0, tw: 0, rw: 0, media: null, ...neutro })
    expect(calc([av(0, null)])).toMatchObject(neutro)
    expect(calc([av(0, null), av(0, null)])).toMatchObject(neutro)
  })
  it('pesos ≠ 100: sem afirmar aprovado/garantido; a UI mostra "pesos somam X%"', () => {
    const neutro = { situacao: 'pesos', msg: 'Sem conclusão até os pesos somarem 100%.', tom: 'neutro' }
    expect(calc([av(60, 10), av(60, null)])).toMatchObject({ tw: 120, ...neutro }) // antes: "já garantiu"
    expect(calc([av(40, 10), av(40, 10)])).toMatchObject({ tw: 80, ...neutro }) // antes: "Média final 8,00, passou"
    expect(calc([av(66.7, 9), av(33.3, null)]).situacao).toBe('calculado') // 99,99999… arredonda para 100
  })
  it('já garantiu (need ≤ 0), inclusive exatamente 6', () => {
    expect(calc([av(80, 8), av(20, null)])).toMatchObject({ msg: 'Você já garantiu a média 6,0', tom: 'ok' })
    expect(calc([av(60, 10), av(40, null)])).toMatchObject({ msg: 'Você já garantiu a média 6,0', tom: 'ok' })
  })
  it('precisa > 10: Em risco', () => {
    expect(calc([av(70, 2), av(30, null)])).toMatchObject({ msg: 'Não dá para chegar a 6,0 só com o que falta', tom: 'bad' })
  })
  it('limites de tom: 6 Tranquilo, 8 Atenção, >8 e 10 Em risco', () => {
    expect(calc([av(50, 6), av(50, null)])).toMatchObject({ need: 6, tom: 'ok' })
    expect(calc([av(50, 4), av(50, null)])).toMatchObject({ need: 8, tom: 'warn' })
    expect(calc([av(50, 3.9), av(50, null)])).toMatchObject({ tom: 'bad', msg: 'Precisa de média 8,10 no que falta (50% do peso)' })
    expect(calc([av(50, 2), av(50, null)])).toMatchObject({ need: 10, tom: 'bad', msg: 'Precisa de média 10,00 no que falta (50% do peso)' })
  })
  it('ruído de ponto flutuante não reprova média 6,00', () => {
    expect(calc([av(10, 9.6), av(90, 5.6)]).msg).toBe('Média final 6,00, passou')
    expect(calc([av(8, 6), av(92, null)]).tom).toBe('ok') // need 5.999…/6.000…1 → 6
  })
  it('pesos ≠ 100 e peso 0 entram na soma normalmente', () => {
    const r = calc([av(30, 7), av(0, null), av(40, null)])
    expect(r.tw).toBe(70)
    expect(r.rw).toBe(40)
    expect(calc([av(50, 8), av(0, null)])).toMatchObject({ rw: 0, situacao: 'pesos', tom: 'neutro' })
    expect(calc([av(50, 8), av(50, 6), av(0, null)])).toMatchObject({ msg: 'Média final 7,00, passou' }) // peso 0 pendente não muda nada
  })
  it('peso decimal aparece com vírgula na mensagem', () => {
    expect(calc([av(66.7, 9), av(33.3, null)]).msg).toBe('Você já garantiu a média 6,0')
    expect(calc([av(66.7, 5), av(33.3, null)]).msg).toMatch(/\(33,3% do peso\)$/)
  })
})

describe('pontos e projeção', () => {
  it('pontos na média = peso × nota / 100', () => {
    expect(pontos(av(30, 7.5))).toBe(2.25)
    expect(pontos(av(30, null))).toBeNull()
  })
  it('simulador (RF-N6): garantido + restante × h', () => {
    const r = calc(criarEstadoExemplo().notas.COM)
    expect(fmt(projetar(r, 7))).toBe('6,30')
    expect(passa(projetar(r, 7))).toBe(true)
    expect(fmt(projetar(r, 6))).toBe('5,80')
    expect(passa(projetar(r, 6))).toBe(false)
    expect(passa(projetar(r, 6.4))).toBe(true) // exatamente a média necessária
  })
})

describe('entrada (RF-N7, aceitação 6)', () => {
  it('nota aceita vírgula e ponto; vazio = pendente', () => {
    expect(lerNota('7,5')).toEqual({ ok: true, valor: 7.5 })
    expect(lerNota(' 7.5 ')).toEqual({ ok: true, valor: 7.5 })
    expect(lerNota('10')).toEqual({ ok: true, valor: 10 })
    expect(lerNota('0')).toEqual({ ok: true, valor: 0 })
    expect(lerNota(',5')).toEqual({ ok: true, valor: 0.5 })
    expect(lerNota('7,')).toEqual({ ok: true, valor: 7 }) // digitação em andamento
    expect(lerNota('')).toEqual({ ok: true, valor: null })
  })
  it('nota fora de 0–10 ou não numérica é rejeitada com mensagem', () => {
    for (const t of ['10,5', '11', '-1', 'abc', '7,5,1', '1e1', '0x5', ','])
      expect(lerNota(t), t).toEqual({ ok: false, erro: ERRO_NOTA })
  })
  it('peso 0–100; vazio = 0 como no wireframe', () => {
    expect(lerPeso('30')).toEqual({ ok: true, valor: 30 })
    expect(lerPeso('12,5')).toEqual({ ok: true, valor: 12.5 })
    expect(lerPeso('')).toEqual({ ok: true, valor: 0 })
    for (const t of ['101', '-5', 'x']) expect(lerPeso(t), t).toEqual({ ok: false, erro: ERRO_PESO })
  })
})

describe('arredondamento da aprovação', () => {
  it('média 5,995 exibida como 6,00 é "passou" (decide sobre o valor exibido)', () => {
    const r = calc([{ id: 'a', nome: 'A', peso: 50, nota: 5.99 }, { id: 'b', nome: 'B', peso: 50, nota: 6 }])
    expect(r.msg).toBe('Média final 6,00, passou')
  })
})

describe('número-chave, pílula e ordem por risco (visão geral)', () => {
  const { notas } = criarEstadoExemplo()
  it('"precisa de" arredonda para cima em 1 casa: tirar o número exibido sempre basta', () => {
    expect(numeroChave(calc(notas.COM))).toEqual({ antes: 'precisa de', valor: '6,4' })
    expect(numeroChave(calc(notas.MFO))).toEqual({ antes: 'precisa de', valor: '1,2' }) // 1,1666…
    expect(fmtPrecisa(6.41)).toBe('6,5')
    expect(fmtPrecisa(6.4)).toBe('6,4') // 6,4000000001 não vira 6,5
    expect(fmtPrecisa(10)).toBe('10,0')
    expect(numeroChave(calc([av(70, 2), av(30, null)]))).toEqual({ antes: 'não alcança', valor: '6,0' }) // precisaria de 15,4
  })
  it('garantida, média final, pesos ≠ 100 e sem peso', () => {
    expect(numeroChave(calc([av(80, 8), av(20, null)]))).toEqual({ antes: 'média 6,0', valor: 'garantida' })
    expect(numeroChave(calc([av(50, 8), av(50, 7.5)]))).toEqual({ antes: 'média final', valor: '7,75' })
    expect(numeroChave(calc([av(60, 10), av(30, null)]))).toEqual({ antes: 'os pesos somam', valor: '90%' }) // nunca "garantida"
    expect(numeroChave(calc([]))).toBeNull()
    expect(numeroChave(calc([av(0, null)]))).toBeNull()
  })
  it('pílula: Tranquilo/Atenção/Em risco enquanto falta; Aprovado/Abaixo de 6,0 quando fechou; Sem conclusão', () => {
    expect(rotuloSituacao(calc(notas.COM))).toBe('Atenção')
    expect(rotuloSituacao(calc([av(70, 2), av(30, null)]))).toBe('Em risco')
    expect(rotuloSituacao(calc([av(50, 6), av(50, 7)]))).toBe('Aprovado')
    expect(rotuloSituacao(calc([av(50, 5), av(50, 6)]))).toBe('Abaixo de 6,0')
    expect(rotuloSituacao(calc([av(50, 5), av(40, null)]))).toBe('Sem conclusão')
  })
  it('ordena Em risco, Atenção, sem conclusão, Tranquilo; empate = quem precisa de mais', () => {
    const itens = [
      ['MFO', calc(notas.MFO)], ['EDA2', calc(notas.EDA2)], ['COM', calc(notas.COM)],
      ['pesos', calc([av(50, 5)])], ['risco', calc([av(70, 2), av(30, null)])], ['vazia', calc([])],
    ] as const
    expect([...itens].sort((a, b) => porRisco(a[1], b[1])).map(([id]) => id)).toEqual(['risco', 'COM', 'pesos', 'vazia', 'EDA2', 'MFO'])
  })
  it('simulador começa no necessário, arredondado para cima ao passo 0,5 e limitado a 0–10', () => {
    expect(inicioSimulador(calc(notas.COM))).toBe(6.5)
    expect(inicioSimulador(calc(notas.MFO))).toBe(1.5)
    expect(inicioSimulador(calc([av(80, 8), av(20, null)]))).toBe(0)
    expect(inicioSimulador(calc([av(70, 2), av(30, null)]))).toBe(10)
  })
})

describe('datas das avaliações (vínculo com entregas)', () => {
  const s = criarEstadoExemplo()
  it('data = a da última entrega vinculada; várias (ex.: Listas) são marcadas', () => {
    expect(dataDaAvaliacao(s.entregas, 'mfo-p2')).toEqual({ data: '2026-12-04', varias: false })
    expect(dataDaAvaliacao(s.entregas, 'eda2-listas')).toEqual({ data: '2026-12-03', varias: true })
    expect(dataDaAvaliacao(s.entregas, 'mfo-p1')).toBeNull()
  })
  it('situação: lançada, aguardando nota (já passou), hoje, em N dias, pendente sem data', () => {
    const pend = av(30, null)
    expect(situacaoAvaliacao(av(30, 7), { data: '2026-11-01', varias: false }, '2026-12-02')).toEqual({ texto: 'lançada', tom: 'ok' })
    expect(situacaoAvaliacao(pend, { data: '2026-12-01', varias: false }, '2026-12-02')).toEqual({ texto: 'aguardando nota', tom: 'warn' })
    expect(situacaoAvaliacao(pend, { data: '2026-12-02', varias: false }, '2026-12-02').texto).toBe('hoje')
    expect(situacaoAvaliacao(pend, { data: '2026-12-04', varias: false }, '2026-12-02').texto).toBe('em 2 dias')
    expect(situacaoAvaliacao(pend, null, '2026-12-02')).toEqual({ texto: 'pendente', tom: 'neutro' })
  })
  it('"+ Lançar nota": pendentes de todas as matérias; as que já aconteceram (≤ hoje) primeiro, depois por data, sem data no fim', () => {
    const s2 = { ...s, notas: { ...s.notas, MFO: [...s.notas.MFO, { id: 'sem', nome: 'Seminário', peso: 0, nota: null }] } }
    const lista = pendentesParaLancar(s2, ['MFO', 'COM', 'EDA2'], '2026-12-07')
    expect(lista.map((p) => [p.avaliacao.id, p.grupo])).toEqual([
      ['mfo-p2', 'aconteceu'], ['com-t2', 'aconteceu'], // 04/12 e 07/12 (hoje conta como "aconteceu")
      ['eda2-p2', 'proxima'], ['com-p2', 'proxima'], ['sem', 'sem-data'],
    ])
    expect(pendentesParaLancar(s2, ['EDA2'], '2026-12-07').map((p) => p.materiaId)).toEqual(['EDA2']) // só as matérias pedidas
  })
})

describe('nome da avaliação', () => {
  it('obrigatório, sem espaços nas pontas', () => {
    expect(lerNome('  Seminário ')).toEqual({ ok: true, valor: 'Seminário' })
    expect(lerNome('   ')).toEqual({ ok: false, erro: ERRO_NOME })
  })
})
