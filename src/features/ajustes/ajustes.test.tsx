import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '@/auth/AuthProvider'
import { CHAVE_PREFS, StoreProvider, STORAGE_KEY } from '@/store/store'
import { criarEstadoExemplo, criarEstadoVazio } from '@/data/seed'
import type { AppState } from '@/domain/types'
import { encerrarSemestre, propostaDeEncerramento } from '@/domain/semestres'
import { atualizarDisciplina } from '@/domain/disciplinas'
import { exportarBackup } from '@/lib/backup'
import { confirmar, erro, sucesso, toast } from '@/ui/feedback'
import { linhasIniciais, paraDecisoes } from './domain'
import Ajustes from '.'

vi.mock('@/ui/feedback', () => ({ toast: vi.fn(), confirmar: vi.fn(), confirmarExclusao: vi.fn(), sucesso: vi.fn(), aviso: vi.fn(), erro: vi.fn() }))

const montar = (s: AppState = criarEstadoExemplo()) =>
  render(
    <AuthProvider>
      <StoreProvider initial={s}>
        <MemoryRouter initialEntries={['/ajustes']}>
          <Routes>
            <Route path="/ajustes" element={<Ajustes />} />
            <Route path="/curso" element={<h1>Tela Curso</h1>} />
          </Routes>
        </MemoryRouter>
      </StoreProvider>
    </AuthProvider>,
  )
const salvo = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!) as AppState
const encerrado = () => {
  const s = criarEstadoExemplo()
  return encerrarSemestre(paraDecisoes(linhasIniciais(propostaDeEncerramento(s))), { rotulo: '2027/1', inicio: '', fim: '' })(s)
}
const arquivo = (texto: string) => new File([texto], 'backup.json', { type: 'application/json' })

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 2, 10, 6)) })
afterEach(() => { vi.useRealTimers(); vi.clearAllMocks() })

describe('Ajustes · Semestre', () => {
  it('encerrar semestre ponta a ponta: explica, decide (com validação), cria o próximo e vai para Curso', async () => {
    const u = userEvent.setup()
    montar()
    await u.click(screen.getByRole('button', { name: 'Encerrar semestre' }))
    const dlg = within(screen.getByRole('dialog', { name: 'Encerrar 2026/2' }))
    expect(dlg.getByRole('heading', { level: 3 })).toHaveTextContent('Passo 1 de 3 O que acontece')
    expect(dlg.getByText(/Nada é apagado\./)).toBeInTheDocument()

    await u.click(dlg.getByRole('button', { name: 'Continuar' }))
    expect(dlg.getByRole('heading', { level: 3 })).toHaveTextContent('Passo 2 de 3 Situação final')
    expect(dlg.getAllByText(/^Média parcial/)).toHaveLength(3) // nenhuma matéria tem todas as notas
    expect(dlg.getByText('Média parcial 5,60 (50% do peso)')).toBeInTheDocument()
    const situacao = (sigla: string) => within(dlg.getByRole('group', { name: `Situação final de ${sigla}` }))
    expect(situacao('MFO').getByRole('button', { name: 'Aprovado' })).toHaveAttribute('aria-pressed', 'true')
    expect(situacao('COM').getByRole('button', { name: 'Reprovado' })).toHaveAttribute('aria-pressed', 'true')

    const notaMfo = dlg.getByRole('textbox', { name: 'Nota final de MFO' })
    expect(notaMfo).toHaveValue('8,07')
    await u.clear(notaMfo)
    await u.type(notaMfo, '11')
    await u.click(dlg.getByRole('button', { name: 'Continuar' }))
    expect(dlg.getByText('Digite uma nota de 0 a 10 (ex.: 7,5).')).toBeInTheDocument()
    expect(notaMfo).toHaveFocus()
    await u.clear(notaMfo)
    await u.type(notaMfo, '8,5')
    await u.click(situacao('COM').getByRole('button', { name: 'Trancado' }))
    await u.click(dlg.getByRole('button', { name: 'Continuar' }))

    expect(dlg.getByRole('heading', { level: 3 })).toHaveTextContent('Passo 3 de 3 Próximo semestre')
    expect(dlg.getByRole('textbox', { name: 'Nome do próximo semestre' })).toHaveValue('2027/1')
    expect(dlg.getByText('2 aprovadas, 0 reprovadas, 1 trancada')).toBeInTheDocument()
    await u.click(dlg.getByRole('button', { name: 'Voltar' }))
    expect(dlg.getByRole('textbox', { name: 'Nota final de MFO' })).toHaveValue('8,5') // voltar não perde o que foi decidido
    await u.click(dlg.getByRole('button', { name: 'Continuar' }))
    await u.click(dlg.getByRole('button', { name: 'Encerrar 2026/2' }))

    expect(screen.getByRole('heading', { name: 'Tela Curso' })).toBeInTheDocument()
    expect(sucesso).toHaveBeenCalledWith('2026/2 encerrado. Agora escolha as matérias de 2027/1.')
    const s = salvo()
    expect(s.semestre).toMatchObject({ rotulo: '2027/1', inicio: '', fim: '' })
    expect(s.historico).toHaveLength(1)
    expect(s.historico[0]).toMatchObject({ rotulo: '2026/2' })
    expect(s.historico[0].cursadas.map((c) => [c.materiaId, c.resultado, c.notaFinal]))
      .toEqual([['MFO', 'aprovado', 8.5], ['COM', 'trancado', 5.6], ['EDA2', 'aprovado', 7.21]])
    expect(s.historico[0].entregas).toHaveLength(7)
    expect([s.status.MFO, s.status.COM, s.status.EDA2]).toEqual(['done', 'none', 'done'])
    expect(s.entregas).toEqual([])
  })

  it('passo 2 exige a situação de matéria sem nota; passo 3 recusa rótulo repetido e período invertido', async () => {
    const u = userEvent.setup()
    const s = criarEstadoExemplo()
    s.notas = { ...s.notas, COM: [] }
    montar(s)
    await u.click(screen.getByRole('button', { name: 'Encerrar semestre' }))
    const dlg = within(screen.getByRole('dialog'))
    await u.click(dlg.getByRole('button', { name: 'Continuar' }))
    expect(dlg.getByText('Nenhuma nota lançada · escolha a situação')).toBeInTheDocument()
    await u.click(dlg.getByRole('button', { name: 'Continuar' }))
    expect(dlg.getByRole('alert')).toHaveTextContent('Falta escolher a situação de 1 matéria.')
    await u.click(within(dlg.getByRole('group', { name: 'Situação final de COM' })).getByRole('button', { name: 'Reprovado' }))
    await u.click(dlg.getByRole('button', { name: 'Continuar' }))
    const rotulo = dlg.getByRole('textbox', { name: 'Nome do próximo semestre' })
    await u.clear(rotulo)
    await u.type(rotulo, '2026/2')
    await u.type(dlg.getByLabelText('Início das aulas'), '2027-03-01')
    await u.type(dlg.getByLabelText('Fim das aulas'), '2027-02-01')
    await u.click(dlg.getByRole('button', { name: 'Encerrar 2026/2' }))
    expect(dlg.getByText('Já existe um semestre 2026/2. Use outro nome.')).toBeInTheDocument()
    expect(dlg.getByText('O semestre deve terminar depois de começar.')).toBeInTheDocument()
    expect(rotulo).toHaveFocus()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull() // nada foi gravado
  })

  it('sem matérias cursando, explica por que não há o que encerrar', () => {
    montar(criarEstadoVazio())
    expect(screen.queryByRole('button', { name: 'Encerrar semestre' })).not.toBeInTheDocument()
    expect(screen.getByText(/Nenhuma matéria cursando em 2026\/2, então não há o que encerrar/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Escolher matérias' })).toHaveAttribute('href', '/curso')
  })

  it('reabrir o último semestre (confirmado) e, quando não dá, explica com a mensagem', async () => {
    const u = userEvent.setup()
    vi.mocked(confirmar).mockResolvedValue(true)
    const { unmount } = montar(encerrado())
    expect(screen.getByText(/Desfaz o último encerramento/)).toBeInTheDocument()
    await u.click(screen.getByRole('button', { name: 'Reabrir 2026/2' }))
    expect(confirmar).toHaveBeenCalledWith('Reabrir 2026/2?', expect.stringContaining('2027/1'), 'Reabrir 2026/2')
    await waitFor(() => expect(salvo().semestre.rotulo).toBe('2026/2'))
    expect(salvo().historico).toEqual([])
    expect(screen.queryByRole('button', { name: /Reabrir/ })).not.toBeInTheDocument()
    unmount()

    const emUso = atualizarDisciplina('TEG', { anotacoes: 'já comecei' })(encerrado())
    emUso.status = { ...emUso.status, TEG: 'doing' }
    montar(emUso)
    expect(screen.getByText(/o semestre atual precisa estar vazio/)).toBeInTheDocument()
    await u.click(screen.getByRole('button', { name: 'Reabrir 2026/2' }))
    expect(erro).toHaveBeenCalledWith('Não dá para reabrir 2026/2 agora', expect.stringContaining('1 ficha(s)'))
  })

  it('editar semestre em diálogo: valida o período no blur e salva', async () => {
    const u = userEvent.setup()
    montar()
    expect(screen.getByText('Aulas sem período definido.')).toBeInTheDocument()
    await u.click(screen.getByRole('button', { name: 'Editar semestre' }))
    const dlg = within(screen.getByRole('dialog', { name: 'Editar semestre' }))
    expect(dlg.getByRole('textbox', { name: 'Nome do semestre' })).toHaveFocus()
    await u.type(dlg.getByLabelText('Início das aulas'), '2026-08-03')
    await u.type(dlg.getByLabelText('Fim das aulas'), '2026-07-01')
    await u.tab()
    expect(dlg.getByText('O semestre deve terminar depois de começar.')).toBeInTheDocument()
    await u.clear(dlg.getByLabelText('Fim das aulas'))
    expect(dlg.queryByText('O semestre deve terminar depois de começar.')).not.toBeInTheDocument()
    await u.type(dlg.getByLabelText('Fim das aulas'), '2026-12-12')
    await u.click(dlg.getByRole('button', { name: 'Salvar semestre' }))
    expect(salvo().semestre).toMatchObject({ rotulo: '2026/2', inicio: '2026-08-03', fim: '2026-12-12' })
    expect(screen.getByText('Aulas de 03/08/2026 a 12/12/2026.')).toBeInTheDocument()
    expect(toast).toHaveBeenCalledWith('Semestre salvo.')
  })
})

describe('Ajustes · Aparência', () => {
  it('troca o tema pela preferência deste aparelho', async () => {
    const u = userEvent.setup()
    montar({ ...criarEstadoExemplo(), prefs: { ...criarEstadoExemplo().prefs, tema: 'claro' } })
    const tema = within(screen.getByRole('group', { name: 'Tema' }))
    await u.click(tema.getByRole('button', { name: 'Escuro' }))
    expect(tema.getByRole('button', { name: 'Escuro' })).toHaveAttribute('aria-pressed', 'true')
    expect(JSON.parse(localStorage.getItem(CHAVE_PREFS)!).tema).toBe('escuro')
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull() // preferência não grava dados
  })
})

describe('Ajustes · Seus dados', () => {
  it('baixar backup gera organizador-cc-AAAA-MM-DD.json com o estado inteiro', async () => {
    const u = userEvent.setup()
    let blob: Blob | null = null
    const criar = vi.fn((b: Blob) => { blob = b; return 'blob:teste' })
    Object.assign(URL, { createObjectURL: criar, revokeObjectURL: vi.fn() })
    const clique = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe('organizador-cc-2026-12-02.json')
      expect(this.href).toBe('blob:teste')
    })
    montar()
    await u.click(screen.getByRole('button', { name: 'Baixar backup' }))
    expect(clique).toHaveBeenCalledTimes(1)
    const conteudo = JSON.parse(await blob!.text())
    expect(conteudo).toMatchObject({ v: 2, semestre: { rotulo: '2026/2' } })
    expect(conteudo.entregas).toHaveLength(7)
    expect(toast).toHaveBeenCalledWith('Backup baixado.')
    clique.mockRestore()
  })

  it('restaurar backup válido: mostra o que entra, nomeia o que será substituído e troca os dados (tema fica)', async () => {
    const u = userEvent.setup()
    const vazio = { ...criarEstadoVazio(), prefs: { ...criarEstadoVazio().prefs, tema: 'escuro' as const } }
    montar(vazio)
    await u.upload(screen.getByLabelText('Arquivo de backup'), arquivo(exportarBackup(criarEstadoExemplo())))
    const dlg = within(await screen.findByRole('dialog', { name: 'Restaurar este backup?' }))
    expect(dlg.getByText('3 matérias cursando, 7 entregas, 0 semestres no histórico')).toBeInTheDocument()
    expect(dlg.getByText(/Seus dados atuais \(0 matérias cursando, 0 entregas, 0 semestres no histórico\) serão substituídos/)).toBeInTheDocument()
    await u.click(dlg.getByRole('button', { name: 'Substituir meus dados' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(salvo().entregas).toHaveLength(7)
    expect(salvo().status.MFO).toBe('doing')
    expect(screen.getByRole('group', { name: 'Tema' })).toContainElement(screen.getByRole('button', { name: 'Escuro', pressed: true }))
    expect(sucesso).toHaveBeenCalledWith('Backup restaurado.')
  })

  it('restaurar arquivo inválido ou de versão futura: erro claro e nada muda', async () => {
    const u = userEvent.setup()
    montar()
    await u.upload(screen.getByLabelText('Arquivo de backup'), arquivo('isto não é json'))
    await waitFor(() => expect(erro).toHaveBeenCalledWith('Não consegui restaurar este arquivo', expect.stringContaining('não é um backup do Organizador')))
    await u.upload(screen.getByLabelText('Arquivo de backup'), arquivo(JSON.stringify({ v: 99 })))
    await waitFor(() => expect(erro).toHaveBeenLastCalledWith('Não consegui restaurar este arquivo', expect.stringContaining('versão mais nova')))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('exemplo só com o app vazio, com Desfazer', async () => {
    const u = userEvent.setup()
    const { unmount } = montar()
    expect(screen.queryByRole('button', { name: 'Carregar exemplo' })).not.toBeInTheDocument()
    unmount()
    montar(criarEstadoVazio())
    await u.click(screen.getByRole('button', { name: 'Carregar exemplo' }))
    expect(salvo().status.EDA2).toBe('doing')
    expect(screen.queryByRole('button', { name: 'Carregar exemplo' })).not.toBeInTheDocument()
    vi.mocked(toast).mock.lastCall?.[1]?.acao?.aoClicar()
    await waitFor(() => expect(salvo().entregas).toEqual([]))
  })

  it('itens em quarentena: aviso com a contagem e download', async () => {
    const u = userEvent.setup()
    const criar = vi.fn(() => 'blob:q')
    Object.assign(URL, { createObjectURL: criar, revokeObjectURL: vi.fn() })
    const clique = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    montar({ ...criarEstadoExemplo(), _quarentena: [{ onde: 'aulas', item: { id: 1 } }, { onde: 'entregas', item: null }] })
    expect(screen.getByText('2 itens não puderam ser lidos')).toBeInTheDocument()
    await u.click(screen.getByRole('button', { name: 'Baixar itens não lidos' }))
    expect(clique).toHaveBeenCalledTimes(1)
    clique.mockRestore()
  })
})

describe('Ajustes · Conta (modo local)', () => {
  it('sem login: lembrete de backup', () => {
    montar()
    expect(screen.getByText('Seus dados ficam só neste navegador. Faça backup de vez em quando.')).toBeInTheDocument()
  })
})
