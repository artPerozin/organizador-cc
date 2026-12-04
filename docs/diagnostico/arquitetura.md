# Auditoria de Arquitetura + Segurança — organizador-cc (branch `evolucao/v2`, commit ebb4667)

Data: 2026-12-04 · Somente leitura: nenhum arquivo do repositório foi alterado.

**Como verifiquei.** Li todo o código de `src/{app,auth,store,domain,data,lib,ui}`, os `actions.ts`/`domain.ts` das 4 features, `supabase/schema.sql`, os workflows, configs e docs. Rodei `npm audit` (0 vulnerabilidades, prod+dev). Os achados marcados **[verificado por teste]** foram reproduzidos numa **cópia** do repo em `/tmp/claude-1000/s/199209284750/scratchpad/repo/` (arquivos `src/auth/diag.test.tsx` e `src/ui/diag-xss.test.ts`, usando o mesmo mock do Supabase de `src/auth/auth.test.tsx`). Todos os testes de diagnóstico passaram, ou seja, o comportamento ruim acontece de verdade. O que não foi executado está marcado como **[hipótese]**.

---

## Resumo por severidade

| # | Sev. | Achado |
|---|---|---|
| C1 | **Crítico** | Se a nuvem falha ou devolve um estado inválido ou de versão futura, o app abre o exemplo ou a cópia local e **sobe isso por cima da nuvem sozinho**, sem nenhuma edição |
| C2 | **Crítico** | A última gravação vence, com o documento inteiro: uma aba ou aparelho com dados antigos apaga em silêncio o que foi feito em outro lugar, até ao trocar o tema |
| A1 | Alto | Ao abrir, o remoto sempre vence: alterações locais ainda não enviadas (falha, aba fechada em menos de 800 ms, logout) são descartadas e a cópia local é sobrescrita. O aviso promete o contrário |
| A2 | Alto | `validar` é raso e não há ErrorBoundary: um único item malformado derruba o app para sempre (o estado ruim fica salvo e sincronizado) |
| A3 | Alto | Não há migração de versão. `v: 1` é literal e campos ausentes são preenchidos com o **exemplo**. Hoje, um cliente v1 apagaria um estado v2 (cai em C1) |
| A4 | Alto | O modelo impede vários semestres: um `semestre` único, `notas` indexadas por matéria, aulas e entregas sem semestre, e "ativo" = `status==='doing'` |
| M1 | Médio | HTML injetável pelo `title` do SweetAlert2 com textos do usuário, somado aos tokens de sessão no localStorage e à falta de CSP |
| M2 | Médio | Sem recuperar senha, reenviar confirmação nem apagar conta. O `signOut` global derruba todos os aparelhos |
| M3 | Médio | Os dados continuam no localStorage depois de "Sair" (PCs de laboratório) |
| M4 | Médio | Conta nova nasce com dados falsos (notas, entregas, 21 matérias "cursei"). Os dados do modo local antigo ficam órfãos |
| M5 | Médio | Três esquemas de ID. `eN` sequencial **reaproveita** IDs apagados. `Quadro` duplica a geração de ID do `adicionar` |
| M6 | Médio | O deploy publica em silêncio no modo local se as variáveis faltarem. O SQL é manual e não idempotente. Não há homologação |
| B1–B10 | Baixo | Desempenho do Context e da gravação síncrona, regras duplicadas, camadas invertidas, casts, código morto, endurecimento do RLS, CI, PKCE, carregamento sem tempo limite, docs desatualizadas |

---

## 1. Persistência e integridade de dados

### C1 — Crítico: o estado de fallback é enviado à nuvem automaticamente e sobrescreve os dados reais [verificado por teste]

**Evidência**
- `src/store/store.tsx:36-39`: o `useEffect` do `StoreProvider` roda **na montagem** e chama `onSave(state)` mesmo sem alteração nenhuma.
- `src/auth/EstadoNuvem.tsx:22`: se o carregamento der erro, usa `setInicial(carregar(chave))`, que é a cópia local ou, se ela não existir, o **exemplo** (`store.tsx:20-26`).
- `src/auth/EstadoNuvem.tsx:23-24`: se o remoto existir mas `validar` recusar (formato quebrado **ou `v !== 1`**, `store.tsx:11`), cai no mesmo caminho: `remoto ?? carregar(chave)`.
- 800 ms depois, `EstadoNuvem.tsx:31-33` faz `upsert` do documento inteiro.
- Testes de diagnóstico: (A) remoto `{...seed, v: 2, rotulo:'REAL-V2'}` → 1 upsert com `v:1, rotulo:'2026/2'` **sem o usuário clicar em nada**. (B) `select` com erro (`fetch failed`) → 1 upsert do exemplo.
- O teste existente `src/auth/auth.test.tsx:78-83` ("cai no exemplo") codifica esse comportamento como correto.

**Impacto.** Em aparelho novo (sem cópia local), basta uma falha transitória de rede no carregamento, ou o projeto Supabase gratuito pausado por inatividade [hipótese sobre o plano], para que o exemplo substitua anos de dados. Na evolução v2, **qualquer aba antiga ou bundle v1 em cache** (o GitHub Pages guarda o `index.html` em cache por cerca de 10 min, e abas abertas rodam o bundle velho indefinidamente) vê `v: 2` como inválido e apaga a conta inteira.

**Correção mínima**
1. `StoreProvider`: não persistir nem chamar `onSave` na primeira execução do efeito (um `useRef` que pula a montagem).
2. `EstadoNuvem`: salvar só quando a origem do estado for confiável. `error`, `validar(...) === null` com `data?.estado` presente, ou `v` maior que o suportado → **modo somente leitura** (renderiza sem `onSave`), com o aviso "Não consegui ler seus dados da nuvem; nada será enviado" e um botão "Tentar de novo". Usar exemplo ou cópia local e criar a linha só é permitido quando `data === null` (conta sem linha).
3. Proteção no servidor contra downgrade de versão (trigger, ver seção 6). É ela que protege contra clientes antigos que você não controla.
4. Inverter o teste `auth.test.tsx:78`: estado inválido na nuvem ⇒ **nenhum** upsert.

### C2 — Crítico: a última gravação vence, com o documento inteiro, sem detectar conflito

**Evidência.** `EstadoNuvem.tsx:17-27` carrega uma única vez, na montagem, e nunca mais relê (não há refetch ao focar nem realtime). `EstadoNuvem.tsx:32` faz `upsert` do documento inteiro, com `atualizado_em` do **relógio do cliente** e sem versão nem condição. As preferências de UI moram no mesmo documento (`types.ts:77`), então alternar tema (`Shell.tsx:25`) ou recolher o menu (`Shell.tsx:50`) já gera uma gravação completa. No modo local também não há `storage` listener (grep: nenhum), e duas abas se sobrescrevem no localStorage. **[hipótese]** Os upserts não são serializados (`EstadoNuvem.tsx:31-33`): em rede lenta, uma requisição antiga pode chegar depois de uma nova e reverter o estado.

**Impacto.** Cenário comum: a aba do notebook fica aberta desde de manhã, você lança notas no celular à tarde e, de volta ao notebook, clica em "Modo escuro". Todas as notas do celular somem, sem aviso. O LOGIN.md:23 reconhece o limite, mas para um produto "que dura anos" com celular e computador esse é o caminho de perda mais provável.

**Correção mínima.** Concorrência otimista com `rev bigint`: o cliente guarda a `rev` lida e grava `rev = revLida + 1`, e um trigger rejeita se `new.rev <> old.rev + 1` (SQL na seção 6, funciona com o `upsert` atual, sem RPC). Em caso de conflito: reler. Se não houver alteração local pendente, adotar o remoto. Se houver, abrir um modal "manter nuvem / manter este aparelho / baixar cópia JSON". Reler também no `visibilitychange` (visível) quando não houver pendência. Tirar `prefs` do documento sincronizado (ou ignorá-las no conflito), separando no `StoreProvider` (`const { prefs, ...dados } = state`). Isso elimina os conflitos espúrios de tema e menu sem tocar nas features. Serializar os envios (uma requisição em voo por vez).

### A1 — Alto: o remoto sempre vence ao abrir, e alterações não enviadas são descartadas [verificado por teste]

**Evidência.** `EstadoNuvem.tsx:24`: `remoto ?? carregar(chave)`, então a cópia local só é usada se o remoto não existir. Em seguida, o efeito de montagem (`store.tsx:37`) **regrava a cópia local com o remoto**. Teste (C): local `LOCAL-NOVO` mais remoto `REMOTO-VELHO` → abre `REMOTO-VELHO` e a chave local passa a conter `REMOTO-VELHO`. O debounce é cancelado ao desmontar (`EstadoNuvem.tsx:36`), e não há flush em `pagehide`/`visibilitychange`/`beforeunload` (grep: nenhum). Teste (D): editar e desmontar antes de 800 ms → nenhum upsert. O logout (`AuthProvider.tsx:42` → `user=null` → `App.tsx:34` desmonta `EstadoNuvem`) também cancela o envio pendente. Uma falha no salvamento só marca `salvoOk=false` (`EstadoNuvem.tsx:33`): não há nova tentativa nem reação ao evento `online`.

**Impacto.** O aviso em `EstadoNuvem.tsx:42` ("Suas alterações estão neste aparelho e serão enviadas na próxima edição") e o LOGIN.md:21 ("nada é perdido no aparelho") são falsos: se a pessoa recarregar ou reabrir em vez de editar de novo, as alterações somem em definitivo. O mesmo vale para quem fecha a aba logo depois de lançar uma nota, ou clica em "Sair" logo após editar.

**Correção mínima.** Uma marca de "pendente" persistida junto com a cópia local (por exemplo `{ estado, revBase, pendente: true }` na chave do usuário), limpa só depois de um upsert com sucesso. Ao abrir: se houver pendência e `remoto.rev === revBase`, a cópia local vence e é enviada. Se `remoto.rev > revBase`, tratar como conflito (C2). Fazer flush best-effort em `visibilitychange: hidden`/`pagehide` e **aguardar o flush antes de `signOut`**. Tentar de novo ao receber `online`. Corrigir o texto do aviso.

### A2 — Alto: `validar` raso + nenhum ErrorBoundary = app quebrado de forma permanente [verificado por teste]

**Evidência.** `store.tsx:11` só confere `v === 1`, se `aulas`/`entregas` são arrays e se `status`/`notas`/`semestre` existem; o conteúdo dos itens não é checado. Teste (E): `entregas: [{ id:'x', materiaId:'MFO' }]` passa. Teste (F): com uma entrega sem `data`, a tela de Entregas lança `TypeError: Cannot read properties of undefined (reading 'split')` em `parseISO` (`lib/datas.ts:8`, vindo de `relativo`, `datas.ts:39`). Não existe ErrorBoundary (grep: `ErrorBoundary`/`componentDidCatch` não aparecem), e `main.tsx:7` renderiza `<App/>` direto.

**Impacto.** Tela branca. Como o estado ruim fica no localStorage **e** na nuvem (que vence ao abrir, A1), limpar o navegador não resolve e todos os aparelhos ficam travados até alguém editar o JSON no Supabase. O risco cresce a cada migração de schema.

**Correção mínima.** (1) Um ErrorBoundary no `App` com "Baixar meus dados (JSON)" e "Recarregar". (2) Validação **por entidade**: itens inválidos vão para `_quarentena: unknown[]` dentro do próprio documento, em vez de rejeitar o estado inteiro (rejeitar tudo é o que dispara C1). Sem nova dependência: funções `lerEntrega(x): Entrega | null` escritas à mão.

### A3 — Alto: não há migração de versão, e o preenchimento padrão vem do exemplo

**Evidência.** `types.ts:71` `v: 1` é literal. `store.tsx:11` recusa qualquer `v !== 1` (ver C1). A única "migração" é ad hoc e fica dentro do validador (`store.tsx:14`, `'lista' → 'quadro'`). `store.tsx:15` `{ ...base, ...x, prefs }`, onde `base = criarEstadoInicial()` é o **exemplo**: qualquer campo novo de topo que falte num estado antigo seria preenchido com dados falsos (por exemplo, semestres ou materiais de exemplo misturados aos reais). Hoje só `prefs` passa por isso, e ali é inofensivo. O STORAGE_KEY embute a versão (`organizador-cc:v1`, `store.tsx:6`; `EstadoNuvem.tsx:11`): trocar para `v2` na chave abandonaria a cópia local.

**Impacto.** É o principal bloqueio da evolução: sem um pipeline `migrar(raw)` e sem proteção para clientes antigos, a v2 apaga dados (C1).

**Correção.** Ver seção 6: `carregarDoc(raw)` com uma cadeia de migrações puras e testadas, padrões **vazios** (nunca o exemplo), `v` maior que o suportado tratado como somente leitura e a chave do localStorage sem a versão no nome (ou lendo a chave antiga uma vez).

### A4 — Alto: o modelo atual impede vários semestres (estrutural)

**Evidência e consequências**
- `types.ts:73` tem `semestre: Semestre` único e sem `id`. `features/semana/actions.ts:13-14` sobrescreve.
- `types.ts:76`: `notas: Record<materiaId, Avaliacao[]>` é uma única lista por matéria para sempre. Ao refazer uma matéria reprovada, as avaliações antigas e novas se misturam.
- `Aula`/`Entrega` (`types.ts:19-50`) não têm semestre. "Ativo" é derivado de `status[materiaId] === 'doing'` em pelo menos 4 lugares: `store.tsx:51-52`, `selectors.ts:16`, `semana/domain.ts:41`, `mapa/index.tsx:20`. Ao marcar "Cursei", tudo da matéria some das telas mas continua guardado. Ao voltar a "Cursando" (refazer), **as entregas e aulas do semestre passado reaparecem** misturadas com as novas.
- `status: 'done'` não guarda resultado, nota final nem semestre, e não distingue aprovado, dispensado ou reprovado.
- Os dados escondidos (aulas, entregas e notas de matérias que não estão "cursando") ficam invisíveis e não há como vê-los ou apagá-los: são órfãos do ponto de vista do usuário e precisam ser carregados na migração.
- O acesso direto a `state.notas[materiaId]` aparece em 9 pontos (`NovaEntrega.tsx:20`, `entregas/actions.ts:21,28`, `notas/actions.ts:5`, `Tabela.tsx:17`, `Simulador.tsx:18`, `LancarNota.tsx:13,26`, `selectors.ts:10`). O `semestre` é lido em 4 (`Agenda.tsx:82`, `FormAula.tsx:105`, `semana/actions.ts:14`, `semana/domain.ts:39`).
- O currículo é fixo (`data/curriculo.ts`). As optativas `OP1..OP5` são marcadores sem nome, então o histórico não sabe qual optativa foi cursada. Se o PPC mudar, os ids de `status` ficam órfãos (o Mapa ignora; Notas e Semana caem no fallback `?.sigla ?? id`, sem quebrar).

**Correção.** Modelo v2 na seção 6, escolhido para **não mudar o que as features leem hoje** (o semestre atual continua com o mesmo formato), o que minimiza o raio de alteração.

### Outros pontos de integridade

- **Conta nova herdando dados.** Não acontece entre contas: a chave é por usuário (`EstadoNuvem.tsx:11`). Mas veja M4 (exemplo falso e dados do modo local órfãos).
- **IDs e colisões:** ver M5.
- **Referências órfãs.** `Entrega.avaliacaoId` apontando para uma avaliação que não existe é tolerado (`selectors.ts:11` retorna `''`). Remover uma avaliação desvincula as entregas (`notas/actions.ts:18-21`), o que está correto. Remover uma entrega mantém a avaliação, o que é intencional. O órfão real é o descrito em A4 (dados escondidos).

---

## 2. Segurança

### M1 — Médio: injeção de HTML pelo `title` do SweetAlert2 [verificado por teste]

**Evidência.** No SweetAlert2 11.26.26, `title` é **HTML**: `renderTitle` → `parseHtmlToContainer` → `setInnerHtml`, que usa `DOMParser` e depois anexa os nós ao documento (`node_modules/sweetalert2/dist/sweetalert2.esm.js:1889-1890, 363-385`). `src/ui/feedback.ts:19,26,33,34,38` passam o texto recebido em `title`. Os chamadores interpolam texto digitado pelo usuário: `Quadro.tsx:41` (título do cartão), `:83`, `:87`, `:92` (`e.titulo`), `NovaEntrega.tsx:43` (`msg` com o título) e `Tabela.tsx:66` (nome da avaliação). Teste: `sucesso('… <img src=x id=pwn onerror=alert(1)> …')` cria `<img onerror>` no DOM real. Num navegador de verdade, o `onerror` executa.

**Impacto.** Hoje é sobretudo self-XSS, porque só o dono escreve na própria linha (o RLS está correto). Mesmo assim: (a) um título como `Lista <1>` aparece corrompido; (b) a sessão do Supabase (access token e **refresh token**) fica no localStorage (padrão do auth-js: `persistSession: true`, `node_modules/@supabase/auth-js/dist/module/GoTrueClient.js:14-28`), então qualquer caminho de entrada de dados de terceiros (importar JSON, compartilhar material ou plano na v2) vira **roubo de conta**; (c) não há CSP para conter.

**Correção mínima.** Em `feedback.ts`, trocar `title:` por `titleText:` nas 5 chamadas (um arquivo só, sem mexer nas features). Acrescentar um teste com `<b>`.

### Falta de CSP e cabeçalhos (parte de M1)

`index.html` não tem CSP, e o GitHub Pages não permite definir cabeçalhos. Recomendo uma meta CSP: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; connect-src 'self' https://<ref>.supabase.co wss://<ref>.supabase.co; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'`. O `'unsafe-inline'` em `style-src` é necessário porque o SweetAlert2 injeta um `<style>` via JS (`sweetalert2.esm.all.js:4788`). `frame-ancestors` não funciona em meta, então o risco de clickjacking continua, com baixo impacto. As Google Fonts (`index.html:7-8`) são um terceiro que recebe o IP de cada visita (LGPD). Hospedar a Inter localmente remove isso e simplifica a CSP.

### M2 — Médio: fluxos de conta incompletos

- Não há recuperação de senha nem reenvio de confirmação (`Login.tsx`, `AuthProvider.tsx`), o que o próprio `LOGIN.md:23` admite. Para dados de anos, esquecer a senha = perder o acesso. Correção: `resetPasswordForEmail(email, { redirectTo })`, tratar o evento `PASSWORD_RECOVERY` no `onAuthStateChange` com um formulário de "nova senha" (`updateUser({ password })`) e usar `auth.resend({ type: 'signup', email })`.
- Não há como apagar a conta nem os dados (LGPD, art. 18). A policy de delete já existe (`schema.sql:18`), então um botão "Apagar meus dados" é trivial. Apagar o usuário de `auth.users` exige uma função `security definer`.
- O `signOut()` usa o escopo **global** por padrão (`GoTrueClient.js:3439`) e revoga as sessões de todos os aparelhos. Os outros caem no Login na próxima renovação do token e perdem o que estiver pendente (A1). Correção: `signOut({ scope: 'local' })` em `AuthProvider.tsx:42`.
- A senha mínima é 6 (`Login.tsx:16`; padrão do Supabase). Sugiro 8 ou mais no painel. Prioridade baixa.
- O fluxo de autenticação é **implicit** (padrão em `GoTrueClient.js:21`) e os tokens voltam no `#hash`. Com HashRouter funciona porque o `Porteiro` só monta o roteador depois de `getSession()` (`App.tsx:33`), e o auth-js limpa o hash (`GoTrueClient.js:3334`). Por higiene, prefira `createClient(url, chave, { auth: { flowType: 'pkce' } })` (o `?code=` vem antes do `#`). Prioridade baixa.

### M3 — Médio: dados acadêmicos ficam no aparelho depois de "Sair"

`AuthProvider.tsx:42` só chama `signOut`, e não há nenhum `removeItem` no código (grep). A chave `organizador-cc:v1:<uid>` (notas, grade, entregas) continua legível no navegador. É um cenário realista para estudantes em laboratório ou PC compartilhado. Correção: em `sair`, primeiro o flush (A1) e depois `localStorage.removeItem(chave)`. Se o flush falhar, perguntar "Há alterações não enviadas; sair mesmo assim?".

### RLS, chave anon e dependências

- RLS **correto**: as 4 policies usam `auth.uid() = user_id` (`schema.sql:15-18`), RLS está ligado (`:13`) e o grant vai só para `authenticated` (`:10`). A chave anon é pública por design, e as variáveis vêm de `vars` (não secrets) no deploy, o que é adequado. Endurecimentos de baixo custo (B6): `to authenticated` nas policies, `(select auth.uid())`, um `revoke all ... from anon` explícito e o **limite de tamanho**. Hoje qualquer pessoa pode criar conta (cadastro aberto) e gravar um JSONB sem limite, o que pode encher os 500 MB do plano gratuito e deixar o projeto em modo somente leitura [hipótese sobre a cota]. Adicionar `check (pg_column_size(estado) < 1000000)` e, se o app for pessoal, desligar o cadastro no painel.
- `npm audit`: **0 vulnerabilidades** (20 prod, 246 dev). O lockfile existe e o CI usa `npm ci`. Não encontrei código condicional por região ou idioma (protestware) no build 11.26.26 do SweetAlert2. A Supabase está migrando das chaves `anon` JWT para chaves `publishable` [hipótese: confirmar no painel quando a chave legada for descontinuada].

---

## 3. Arquitetura

### M4 — Médio: conta nova com dados falsos; dados do modo local órfãos

`EstadoNuvem.tsx:24` + `data/seed.ts:5-46`: toda conta nova recebe 21 matérias "cursei", 3 "cursando", notas inventadas e entregas com datas fixas de nov/dez 2026, que em 2027 aparecem como "atrasada há 300 dias". Na v2, isso contamina o histórico. Além disso, quem usou o site antes do login (o deploy `3291b6f` veio antes do auth `cee2852`) tem os dados na chave `organizador-cc:v1`, que o modo nuvem nunca lê, então esses dados ficaram invisíveis. Correção: conta nova = estado **vazio** (status `none`, listas vazias), com um botão opcional "Carregar exemplo". No primeiro login com remoto `null`, se existir `organizador-cc:v1`, oferecer "Importar dados deste navegador".

### M5 — Médio: IDs

- Três esquemas: `idNovo` sequencial `e1, e2…` e `<materia>-avN` (`entregas/actions.ts:13-23`), `av-<Date.now36><rand4>` (`notas/actions.ts:13`) e `aula-<Date.now36><rand5>` (`semana/actions.ts:5`). Com o mesmo tipo `Avaliacao` vindo de dois esquemas.
- O `idNovo` pega o **primeiro número livre**: apagar `e3` faz a próxima entrega nascer `e3`. Hoje nenhuma entidade referencia entregas, mas na v2 (materiais e histórico ligados a entregas, merge entre aparelhos) a reutilização e as colisões entre aparelhos (os dois criam `e8`) corrompem referências.
- `Quadro.tsx:39-40` calcula o id fora do atualizador (`idNovo('e', state.entregas…)` com o estado do render) e **supõe** que `adicionar` gere o mesmo id. Se o esquema mudar (por exemplo, para UUID), `mover(id)` não encontra nada e devolve `s` sem avisar (`entregas/actions.ts:71-72`).
- Correção: `crypto.randomUUID()` em um helper só (está disponível em HTTPS e localhost, contrariando o comentário de `semana/actions.ts:4`; manter um fallback para `http` em LAN). Fazer `adicionar(r, id = novoId())` receber o id, como `adicionarAula` já faz. Preservar os ids v1 na migração.

### Tratamento de erros

Não há ErrorBoundary (A2). `AuthProvider.tsx:24` usa `getSession().then(...)` sem `catch` e, se rejeitar, fica para sempre em "Carregando…" [hipótese: o auth-js costuma devolver `error` em vez de lançar]. `EstadoNuvem.tsx:19-25` não tem tempo limite nem botão de tentar de novo: com a rede travada, "Carregando seus dados…" não termina (B9).

### B1 — Baixo (cresce com o tempo): desempenho

`store.tsx:40` cria um `value={{ state, update }}` novo a cada render, e todos os 16 consumidores re-renderizam a cada mudança. `store.tsx:37` executa `JSON.stringify` do estado inteiro mais `localStorage.setItem` **de forma síncrona a cada mudança**, e `CampoNumero.tsx:22` grava **a cada tecla**. Cada pausa de 800 ms sobe o documento inteiro. Hoje o exemplo tem **3,4 KB** (medido), então não é um problema. Com anos de histórico e materiais, vale aplicar debounce também à cópia local (com flush em `pagehide`). Ainda não precisa de seletores nem de troca de biblioteca.

### B2 — Regras duplicadas entre features

- "Atrasada": `entregas/domain.ts:17,46` × `semana/domain.ts:62-63`.
- Rótulo "Título · SIGLA": `entregas/domain.ts:40` × `semana/domain.ts:66`.
- Sigla: `entregas/domain.ts:38` × `semana/domain.ts:23-26` × `Simulador.tsx:27`.
- "hoje/amanhã": `lib/datas.ts:38-44` × `semana/domain.ts:95`.
- "Matéria ativa": 4 lugares (A4).

Para a v2, o essencial é que **toda** decisão de "pertence ao semestre atual" passe por um único seletor.

### B3 — Camadas invertidas

`materiasCursando` (um seletor puro) mora em `store/store.tsx:51` (módulo React) e é importado pelo domínio puro `features/semana/domain.ts:4`. O lugar dele é `domain/selectors.ts`. `store.tsx:4` também importa de `domain/selectors`.

### B4 — Tipagem fraca

- `store.tsx:10`: `s as AppState` no lugar de um type guard (é a raiz de A2).
- `materia(id) as Materia` em `mapa/domain.ts:17`, `mapa/index.tsx:29` e `mapa/Comuns.tsx:54`.
- `r.tipo as TipoEntrega` (`entregas/actions.ts:40,60`) depois de uma validação separada que não estreita o tipo.
- `Number(dados.dia) as Aula['dia']` (`FormAula.tsx:55`).
- `supabase!` (`EstadoNuvem.tsx:20,32`).

### B5 — Código morto (usado só por testes)

`Grupo`, `GRUPOS`, `grupoDe` e `agrupar` (`entregas/domain.ts:6-25`, que eram da visão "lista" removida), `textoData` (`:44`) e `alternarEntregue` (`entregas/actions.ts:9-10`).

### Testes que faltam nas partes críticas

Hoje: `store.test.tsx` (3 casos rasos), `auth.test.tsx` (2 de nuvem, sendo que um valida o comportamento destrutivo).

Faltam:
- Erro de carga → nenhum upsert.
- Remoto inválido ou de versão futura → somente leitura.
- Montagem sem edição → nenhum upsert.
- Flush ao ocultar a página e antes do logout.
- Falha de salvamento → pendência persistida e reenviada ao reabrir.
- Conflito de `rev`.
- Migração v1→v2: casos dourados (exemplo, estado vazio, dados escondidos, ids duplicados), idempotência e `v` futuro.
- Validação profunda por entidade.
- ErrorBoundary.
- `feedback` sem HTML.

---

## 4. CI / deploy

- `ci.yml`: roda em todo push e PR (Node 22, `npm ci`, `check`, `build`). Não tem bloco `permissions:`, então o GITHUB_TOKEN usa o padrão do repositório; sugiro `permissions: { contents: read }`. As actions estão fixadas por tag (`@v4`), não por SHA (risco baixo de cadeia de suprimentos). Em PRs, o mesmo commit roda duas vezes (`push` + `pull_request`).
- `deploy.yml`: roda em push na `main` ou manualmente; repete o `check`, faz o build com `vars.VITE_SUPABASE_*` e publica no Pages.
  - **M6:** se as variáveis estiverem vazias, `supabase.ts:8` vira `null` e o site sai **no modo local**, sem login, mostrando o exemplo. As edições vão para `organizador-cc:v1` e ficam órfãs quando o login voltar. Correção: um passo `test -n "$VITE_SUPABASE_URL" && test -n "$VITE_SUPABASE_ANON_KEY"` antes do build.
  - `concurrency.cancel-in-progress: true` pode cancelar um deploy no meio; o modelo do GitHub para Pages usa `false`. Prioridade baixa.
- Banco: `schema.sql` é executado à mão e **não é idempotente** (`create policy` falha numa segunda execução, `schema.sql:15-18`). A v2 exige passos SQL em ordem (seção 6). Sugiro `supabase/migrations/NNN_*.sql` idempotentes (`if not exists`, `drop policy if exists`), cada um registrado no LOGIN.md. Não há ambiente de homologação: a migração v2 seria testada direto na conta real. Sugiro um segundo projeto Supabase gratuito para `npm run dev` e testes manuais.
- Docs desatualizadas (B10): `ARQUITETURA.md:8` diz "sem backend nem auth"; `LOGIN.md:21` promete "nada é perdido" (ver A1).

---

## 5. Prioridade de execução (o mínimo que resolve)

**P0 (antes de qualquer v2), quase tudo em `store.tsx`, `EstadoNuvem.tsx` e `feedback.ts`:**
1. Não salvar na montagem e entrar em modo somente leitura em fallback ou `v` desconhecido (C1).
2. Marca de pendência e conciliação ao abrir, flush em `pagehide` e antes do logout, nova tentativa no `online` (A1).
3. `rev` com conflito e `prefs` fora do documento sincronizado (C2).
4. ErrorBoundary com exportar JSON, e validação por entidade com quarentena (A2).
5. `titleText` (M1).
6. `signOut({ scope: 'local' })` e limpeza da cópia local no logout (M2, M3).
7. Verificação das variáveis no deploy (M6).

**P1:** recuperar senha, conta nova vazia e importação do modo local, UUID, CSP, migrations SQL versionadas.

---

## 6. Proposta de modelo v2 (enxuto) e migração v1→v2 sem perda

### Decisão: manter **um registro JSONB por conta**

Justificativa: o estado hoje tem 3,4 KB. Projeção para 10 semestres × 6 matérias × (10 entregas + 6 avaliações + 4 aulas) mais materiais em forma de link ou texto curto: menos de ~300 KB. O documento único mantém o RLS trivial, gravação atômica e a cópia offline idêntica ao remoto. O que faltava (concorrência e versão) se resolve com `rev` e um trigger.

Quando mudar: (a) compartilhar dados entre usuários; (b) arquivos (usar Supabase Storage com policy por `auth.uid()` na pasta, nunca dentro do JSON); (c) documento acima de ~1 MB ou conflitos frequentes, que pedem merge por entidade ou tabelas normalizadas.

### Escolha de forma: "semestre atual + histórico congelado"

O semestre corrente continua **exatamente** no formato v1 (`status`, `semestre`, `aulas`, `entregas`, `notas`), então Mapa, Semana, Entregas e Notas funcionam sem mudança. Encerrar um semestre é uma ação pura que **move** as aulas, entregas e notas das matérias "cursando" para um registro imutável no histórico e define o status final. Refazer uma matéria reprovada começa com `notas[id]` vazio, sem mistura.

A alternativa normalizada (entidade `Matricula` com `semestreId` em tudo) só compensa se precisar de dois semestres ativos ao mesmo tempo ou de edição pesada do passado. Ela exigiria reescrever os 9 acessos a `notas[materiaId]` e os 4 a `semestre`.

```ts
// src/domain/types.ts (v2) — Avaliacao, Aula, Entrega, Materia, StatusMateria e Preferencias inalterados.
export type Id = string // novos: crypto.randomUUID(); ids v1 preservados na migração

export interface Semestre {
  id: Id                  // NOVO
  rotulo: string          // "2026/2"
  inicio: string          // 'YYYY-MM-DD' | ''
  fim: string
}

export type Resultado = 'aprovado' | 'reprovado' | 'trancado'

/** Uma matéria cursada num semestre já encerrado (fotografia imutável). */
export interface Cursada {
  materiaId: string
  nomeOptativa?: string   // quando materiaId é OP1..OP5
  resultado: Resultado
  notaFinal: number | null // congelada ao encerrar (calc(avaliacoes).g ou digitada)
  avaliacoes: Avaliacao[]
}

export interface SemestreEncerrado extends Semestre {
  encerradoEm: string     // ISO
  arquivado: boolean      // só esconde da lista padrão; nunca apaga
  cursadas: Cursada[]
  aulas: Aula[]
  entregas: Entrega[]
}

export interface PlanoSemestre { id: Id; rotulo: string; materiaIds: string[] } // planejamento futuro

export interface Material {
  id: Id
  materiaId: string
  semestreId: Id | null   // null = vale para a matéria em qualquer semestre
  titulo: string
  url: string             // link (arquivos fora do JSON)
  nota: string            // texto curto
  criadoEm: string
}

export interface AppState {
  v: 2
  // ---- semestre corrente: idêntico à v1 (features não mudam) ----
  status: Record<string, StatusMateria>
  semestre: Semestre
  aulas: Aula[]
  entregas: Entrega[]
  notas: Record<string, Avaliacao[]>
  // ---- novo ----
  historico: SemestreEncerrado[]
  planos: PlanoSemestre[]
  materiais: Material[]
  _quarentena?: unknown[] // itens inválidos preservados, nunca descartados
  prefs: Preferencias     // continua no tipo, mas o store grava em chave local separada (não sincroniza)
}
```

Regras e ações novas, todas puras, num arquivo de domínio novo `domain/semestres.ts`:
- `encerrarSemestre(resultados, novoSemestre)` move para `historico` tudo das matérias `doing`. Define `status`: `aprovado → 'done'`, `reprovado`/`trancado → 'none'`. Dados escondidos (de matérias que não estão `doing`) **não são tocados**.
- `reabrirUltimo()` faz a operação inversa, para corrigir um engano.
- `iniciarDePlano(planoId)` marca as matérias do plano como `doing` e cria o `semestre`.
- `arquivar(id)` alterna `arquivado`.

### Pipeline de carga e migração (`store/migracao.ts`)

```ts
export const VERSAO = 2
type Carga = { ok: true; estado: AppState; migrou: boolean } | { ok: false; motivo: 'futuro' | 'invalido' }

export function carregarDoc(raw: unknown): Carga {
  const v = (raw as { v?: unknown } | null)?.v
  if (typeof v === 'number' && v > VERSAO) return { ok: false, motivo: 'futuro' } // → somente leitura + "atualize a página"
  const v1 = v === 1 ? lerV1(raw) : null        // validação por entidade (quarentena), sem seed
  const x = v1 ? migrarV1(v1) : raw
  const estado = lerV2(x)                        // idem; campos ausentes = vazios ([], {}), NUNCA o exemplo
  return estado ? { ok: true, estado, migrou: !!v1 } : { ok: false, motivo: 'invalido' }
}

/** Aditiva e determinística: dois aparelhos migrando ao mesmo tempo geram o mesmo documento. */
export function migrarV1(s: AppStateV1): AppState {
  const id = `sem-${s.semestre.rotulo.replace(/\W+/g, '-') || 'atual'}`
  return { ...s, v: 2, semestre: { ...s.semestre, id }, historico: [], planos: [], materiais: [] }
}
```

A v1→v2 não perde dados por construção: só acrescenta campos, preserva todos os ids, preserva os dados escondidos e preserva `prefs` (inclusive o legado `'lista'→'quadro'`, que sai do validador e vira parte de `lerV1`).

### Ordem de implantação (é ela que garante "sem perda")

1. **SQL 001 (aditivo, não quebra nada):**
   ```sql
   alter table public.estado_usuario add column if not exists rev bigint not null default 0;
   alter table public.estado_usuario add column if not exists backup jsonb;
   alter table public.estado_usuario add constraint estado_tamanho check (pg_column_size(estado) < 1000000) not valid;
   ```
2. **Cliente v1.1 (P0):** lê `rev`, grava `rev: revLida + 1`, trata conflito, não salva na montagem nem em fallback, fica em somente leitura com `v` desconhecido, usa a marca de pendência e o flush. Fazer deploy e esperar as abas antigas sumirem (ou exibir "nova versão, recarregar" ao detectar mudança de `index.html`).
3. **SQL 002 (proteção no servidor; a partir daqui, abas v1.0 antigas não conseguem mais gravar):**
   ```sql
   create or replace function public.guarda_estado() returns trigger language plpgsql as $$
   begin
     if new.rev <> old.rev + 1 then raise exception 'conflito' using errcode = '40001'; end if;
     if coalesce((new.estado->>'v')::int, 0) < coalesce((old.estado->>'v')::int, 0)
       then raise exception 'versao_antiga' using errcode = '22023'; end if;
     if (new.estado->>'v') is distinct from (old.estado->>'v') then new.backup := old.estado; end if; -- cópia v1 automática
     new.atualizado_em := now(); -- relógio do servidor
     return new;
   end $$;
   drop trigger if exists guarda_estado on public.estado_usuario;
   create trigger guarda_estado before update on public.estado_usuario for each row execute function public.guarda_estado();
   ```
   O `upsert` atual dispara `ON CONFLICT DO UPDATE`, e portanto este trigger. Um cliente que não envie `rev` é recusado.
4. **Cliente v2:** `carregarDoc` migra em memória. Antes da primeira gravação, salva o bruto v1 em `organizador-cc:<uid>:backup-v1` (local). A primeira gravação v2 faz o servidor guardar o v1 em `backup` sozinho. Clientes v1.1 que leiam v2 caem em `'futuro'` e ficam em somente leitura.
5. **Rede de segurança permanente:** botão "Exportar meus dados (JSON)" (o mesmo do ErrorBoundary). Testes dourados de `migrarV1` (exemplo, vazio, dados escondidos, ids duplicados entre matérias, `v` futuro, idempotência `migrarV1∘lerV1` estável).

---

*Não verifiquei em execução real:* o comportamento do Supabase com o projeto pausado, as cotas do plano gratuito, o prazo de descontinuação da chave anon e a chegada fora de ordem de upserts concorrentes (todos marcados como hipótese). Telas e CSS das features foram lidos só onde chamam `update` ou `feedback`.
