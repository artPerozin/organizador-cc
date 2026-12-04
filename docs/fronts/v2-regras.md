# Regras comuns das equipes de tela (v2)

Leia antes de tocar em código: `docs/DESIGN.md` (fonte de verdade visual), `docs/PLANO.md`, `docs/DIAGNOSTICO.md`, `docs/ARQUITETURA.md`, e as partes dos relatórios em `docs/diagnostico/` citadas no seu briefing.

## Ambiente
- Você trabalha numa worktree isolada. Dependências sem rede: `ln -s /home/arthur/Desktop/DEVELOP/organizador-cc/node_modules node_modules`.
- Sem novas dependências. Sem `git push`. Commits pequenos em português (`feat(<frente>): …`).

## Dono único
Edite só as pastas da sua frente (listadas no briefing). **Não edite** `src/{app,domain,store,data,lib,ui,auth}` nem pastas de outra frente. Precisa de algo compartilhado? Faça um adaptador local na sua pasta e registre o pedido em `docs/coordination/requests-<frente>.md` (o que, por quê, assinatura sugerida). Ler e importar de qualquer lugar é livre, inclusive `actions.ts`/`domain.ts` de outra frente.

## O que já existe (use, não reinvente)
- **Estado:** `useStore()` → `{ state, update }`; `update(fn)` com `fn: (AppState) => AppState`. Tipos em `src/domain/types.ts` (v2: `disciplinas`, `historico`, tipo `'Estudo'`).
- **Seletores** (`src/domain/selectors.ts`): `materiasCursando`, `estaCursando`, `entregasAtivas`, `aulasAtivas`, `entregasDoDia`, `nomeMateria`, `siglaMateria` (**use sempre estes dois para exibir matéria** — optativa tem nome próprio), `infoDisciplina`, `prazo`, `porPrazo`, `estaAtrasada`, `aguardandoNota`, `textoPeso`, `dadosDaMateria`.
- **Notas** (`src/domain/notas.ts`): `calc`, `passa`, `limpa`. **Semestres** (`src/domain/semestres.ts`): `propostaDeEncerramento`, `encerrarSemestre`, `reabrirUltimoSemestre`, `alternarArquivado`, `historicoDaMateria`, `mediaPonderada`, `creditosPorSemestre`, `rotuloDoSemestre`. **Disciplinas** (`src/domain/disciplinas.ts`): `atualizarDisciplina`, `registrarFalta`, `aulasPrevistas`, `frequencia`.
- **Datas:** só `src/lib/datas.ts` e `useHoje()`. **Ids:** `novoId()`. **Backup:** `exportarBackup`, `importarBackup`.
- **UI** (`src/ui/`): `Page`, `PageHeader {olho,titulo,contexto,visoes,acao,barra}`, `Button {variante,icone}`, `Segmented`, `Field` + `Input/Select/Textarea`, `Dialog {titulo,onFechar,rodape}`, `Pill`, `Tag`, `EmptyState {frase,detalhe,acao}`, `Icon {nome,tamanho}`, `Progress`, `Meter`, `MateriaDot` + `corDaMateria(state,id)`.
- **Feedback** (`src/ui/feedback.ts`, SweetAlert2 tematizado): `confirmar`, `confirmarExclusao`, `sucesso`, `aviso`, `erro`, `toast(msg, { acao: { rotulo:'Desfazer', aoClicar } })`.
- **Movimento** (classes de `base.css`): `anim-visao` (troca de visão), `anim-lista` (entrada escalonada), `elevavel` (hover de cartão), `anim-check` (check que se desenha); `Progress`/`Meter` já crescem sozinhos. `prefers-reduced-motion` já é tratado.

## Padrões obrigatórios
1. Toda tela declara no topo do `index.tsx`, em comentário de uma linha, **a pergunta que responde e a ação principal**. O que não serve a isso sai.
2. `Page` + `PageHeader`; **uma** ação primária; criar/editar sempre em `Dialog` (rodapé [Cancelar][Salvar …], "Excluir" à esquerda, confirmado por `confirmarExclusao`). Nada de formulário fixo na página.
3. Hierarquia por tipografia e espaço. **Lista não vira pilha de cartões**; cartão só para objeto arrastável/clicável como unidade ou painel de detalhe.
4. CSS da frente em `<frente>.css`, prefixo próprio, **só tokens** (`var(--…)`): nenhuma cor, raio, sombra ou tamanho de fonte literal. Escala tipográfica: só as 6 de DESIGN.md.
5. Estados: vazio (`EmptyState` com próximo passo), erro de validação (no blur, abaixo do campo, limpa ao digitar), sucesso (toast; "Desfazer" em excluir/concluir). Defaults inteligentes nos formulários (não abrir com 3 erros).
6. Acessibilidade: controles reais; nome acessível **completo** (matéria + título + data + estado; nunca um `aria-label` que esconda o conteúdo); teclado completo; alvos ≥ 44 px; estado nunca só por cor.
7. Responsivo 375–1440 px sem rolagem horizontal da página; cabe em 1280 px sem cortar conteúdo; no mobile o conteúdo principal vem primeiro.
8. Botões com verbo + objeto ("Salvar aula"). pt-BR, voz do aluno.
9. Lógica pura em `domain.ts`, atualizadores em `actions.ts`, UI nos componentes. TypeScript estrito, sem `as` para calar o compilador.
10. Não remova funcionalidade existente sem que o briefing mande. Fusões e remoções decididas estão em `docs/PLANO.md`.

## Testes
Domínio: bordas e cada regra. UI: pelo menos um teste de fluxo por visão e por diálogo. "Hoje" fixo: `vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 2, 10, 6))`. Estado de teste: `criarEstadoExemplo()` (o padrão do app é vazio).

## Verificação obrigatória no navegador (faça de verdade)
Suba `npx vite --port <sua porta> --strictPort` e capture com `playwright-core` (o MCP do Playwright não funciona nesta máquina; adapte `/tmp/claude-1000/s/199209284750/scratchpad/ds/shots.mjs`, que já injeta o estado de exemplo no localStorage e usa o Chromium de `~/.cache/ms-playwright`). Para cada tela/visão/diálogo da sua frente: 1440×900, 1280×800 e 375×812, claro e escuro, com dados e vazio. **Abra cada captura (Read) e critique**: hierarquia, alinhamento, respiro, texto cortado, coisas tortas, excesso de caixas. Corrija e capture de novo. Meça `scrollWidth > clientWidth` em 375 px (tem de ser falso) e erros de console (zero). Exercite os fluxos principais clicando de verdade. Mate o servidor ao final. Capturas em `/tmp/claude-1000/s/199209284750/scratchpad/telas/<frente>/`.

## Pronto = 
`npm run check` e `npm run build` verdes na worktree, fluxos exercitados no navegador, capturas revisadas.

## Relatório final (≤ 25 linhas)
Branch/commits · o que foi feito por requisito · testes (contagem) · overflow/console · caminho das capturas · decisões e desvios · pedidos ao orquestrador · o que você mesmo acha que ainda está fraco (o PO vai olhar as capturas; entrega superficial volta).
