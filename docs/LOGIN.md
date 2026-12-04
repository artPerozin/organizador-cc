# Login e sincronização (Supabase)

O site é estático (GitHub Pages); contas e dados ficam no Supabase, num único registro JSON por conta (`estado_usuario`). **A chave `anon` é pública por design**: quem protege os dados é o RLS (`supabase/migrations/001_base.sql`), e cada conta só lê e escreve a própria linha.

Sem `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` no build, o app roda em **modo local** (sem login, dados só no navegador). Com as duas definidas, o login passa a ser **obrigatório**.

## Banco: migrações (`supabase/migrations/`)
Rode no *SQL Editor* do Supabase, **na ordem**. Todas são reexecutáveis: rodar de novo não quebra nada. O antigo `supabase/schema.sql` foi removido; as migrações são a única fonte.

| Arquivo | O que faz |
|---|---|
| `001_base.sql` | Tabela, RLS, policies `to authenticated` com `(select auth.uid())`, `grant` para `authenticated`, `revoke` de `anon`. Equivale ao schema antigo e pode rodar por cima dele. |
| `002_rev_backup_tamanho.sql` | Colunas `rev` (revisão, para detectar gravações concorrentes) e `backup`, e limite de ~1 MB de JSON por conta. Só acrescenta. |
| `003_guarda_estado.sql` | Trigger que recusa gravação fora de ordem (`rev` ≠ atual + 1, código 40001) e volta de versão de formato (código 22023), guarda o documento anterior em `backup` quando a versão muda e usa o relógio do servidor. Também cria `apagar_minha_conta()`. |

## Implantação segura (projeto que já está no ar)
Faça nesta ordem, de preferência no mesmo dia e **sem editar nada no app entre os passos 3 e 4**:
1. Baixe uma cópia: *Table Editor → estado_usuario → Export to CSV* (rede de segurança).
2. Rode `001_base.sql` e depois `002_rev_backup_tamanho.sql`. O app antigo continua funcionando normalmente.
3. Rode `003_guarda_estado.sql`. A partir daqui o app antigo **não consegue mais gravar** (mostra "Não foi possível salvar na nuvem"). É de propósito: um app antigo em cache não consegue mais apagar dados novos.
4. Publique o app novo (merge em `main` → workflow *deploy*, ou *Run workflow*).
5. Recarregue as abas abertas em cada aparelho (o GitHub Pages pode servir a versão antiga por uns 10 minutos).

**Se esquecer um passo:**
- **App novo sem a 002 (ou sem a 001 num projeto novo):** o app abre em *somente leitura* com a instrução "o banco de dados na nuvem ainda não tem a atualização…". Nada é lido errado nem gravado. Rode a migração e toque em *Tentar de novo*.
- **002 sem a 003:** o app novo funciona e detecta conflitos entre aparelhos com ele. Porém, uma aba com o app **antigo** ainda aberta grava às cegas por cima (o app antigo não conhece `rev`). Rode a 003.
- **003 antes de publicar o app novo:** o app antigo deixa de salvar. O que você editar nele nesse intervalo **fica só naquele navegador** e não é levado para a versão nova. Publique logo.
- **Variáveis ausentes no GitHub:** o deploy **falha** no passo "Exige o login configurado" (antes publicava em modo local sem avisar). Para publicar sem login de propósito, crie a variável `PUBLICAR_MODO_LOCAL=true`.
- **`apagar_minha_conta()` sem permissão para apagar em `auth.users`** (não deu para testar num Supabase real): a função falha inteira, sem apagar nada, e o app passa a apagar só a linha de dados, avisando que o acesso (e-mail e senha) continua existindo. Nesse caso, a conta pode ser removida em *Authentication → Users*.

## Configurar do zero (uma vez)
1. https://supabase.com → *New project* (o plano gratuito basta).
2. *SQL Editor*: rode `001`, `002` e `003`, nessa ordem.
3. *Authentication → URL Configuration*: em **Site URL** coloque `https://artperozin.github.io/organizador-cc/` e adicione a mesma URL em *Redirect URLs*. Os links de confirmação de e-mail e de "esqueci minha senha" voltam para ela.
4. *Authentication → Providers → Email*: mantenha *Confirm email* ligado. Recomendado: senha mínima de 8 caracteres. O formulário pede 6 ou mais; se o servidor exigir mais, o app avisa que a senha é curta demais. Se o app for só seu, desligue *Allow new users to sign up* depois de criar a conta.
5. O e-mail padrão do Supabase envia poucas mensagens por hora. Se várias pessoas forem usar, configure um SMTP próprio em *Authentication → Emails*.
6. *Project Settings → API*: copie **Project URL** e a chave **anon / public**. **Nunca** use nem publique a `service_role`.
7. No GitHub, em *Settings → Secrets and variables → Actions → Variables*, crie `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (ou `gh variable set NOME --body VALOR`).
8. Rode o workflow *deploy*.

## Desenvolvimento local
Crie `.env.local` (ignorado pelo git) com as duas variáveis e rode `npm run dev`. De preferência, aponte para um **segundo projeto** Supabase (de teste), não para o que guarda seus dados reais. Em dev não há CSP. Ela só entra no build, porque o servidor do Vite usa script inline.

## Comportamento
- **Conta:** Entrar, Criar conta (com "Reenviar e-mail de confirmação"), "Esqueci minha senha" (o link abre o app num formulário de **senha nova** antes de qualquer outra tela) e erros em português.
- **Abrir:** o app lê `estado, rev` da nuvem, com limite de 10 s. Depois decide (`decidirAbertura`, em `src/auth/sync.ts`):
  - **Não deu para ler** (erro, sem conexão, demora), o documento na nuvem é **inválido** ou é de uma **versão mais nova** do app: entra em **somente leitura**. Mostra a cópia deste navegador, não grava nada (nem a cópia local) e oferece *Tentar de novo*, além de *Recarregar* quando a versão é mais nova.
  - Nenhuma alteração pendente neste aparelho: **vale a nuvem**.
  - Há alteração pendente e a nuvem continua na mesma `rev` em que ela se baseou: **vale este aparelho**, e o app envia na hora.
  - Há alteração pendente e a nuvem mudou depois: **conflito** (abaixo). Se os dados forem iguais (o último envio chegou, só a resposta se perdeu), resolve sozinho.
  - Conta sem dados: começa **vazia**. Se este navegador tiver dados do modo sem login (`organizador-cc` ou `organizador-cc:v1`), o app pergunta se você quer **trazer os dados deste navegador para a conta**.
- **Salvar:** 0,8 s depois de cada alteração de dados (trocar tema ou visão não envia nada), **um envio por vez** e sempre o estado mais recente. Cada envio grava `rev + 1` só se a nuvem ainda estiver na `rev` lida. Antes de enviar, o app marca a pendência em `organizador-cc:<uid>:sync` e só a apaga quando a nuvem confirma. Ao esconder ou fechar a aba, envia na hora (sem garantia de que chegue). Se falhar, avisa e tenta de novo quando a conexão voltar, quando você volta à aba, a cada alteração e, no pior caso, ao abrir o app de novo.
- **Aba que volta a ficar visível** sem nada pendente: relê a nuvem e mostra o que outro aparelho gravou.
- **Conflito** (na abertura, ou quando a nuvem recusa um envio porque outro aparelho gravou antes): enquanto você não escolhe, nada é enviado. As opções são *Manter o que está na nuvem* e *Manter o deste aparelho*. Antes de aplicar a escolha, o app **baixa um JSON do lado descartado**. Nenhum caminho descarta dados sem você escolher.
- **Sair:** sai **só deste aparelho** (`scope: 'local'`), envia antes o que estiver pendente e apaga deste navegador a cópia dos dados da conta (as preferências de tema e visão ficam). Se algo não pôde ser enviado, pergunta. Se você sair mesmo assim, a cópia fica guardada neste navegador e é enviada quando você entrar de novo nele.
- **Apagar meus dados** (`useAuth().apagarMeusDados()`, para a futura tela Ajustes): pede confirmação com o botão "Apagar meus dados" e baixa a cópia da nuvem (e a deste aparelho, se algo não foi enviado). Depois apaga a conta e os dados, ou só os dados (ver acima), e sai.
- **Fluxo de autenticação:** continua *implicit*, por decisão. O PKCE funcionaria com o HashRouter: o `?code=` vem antes do `#` e o auth-js o remove com `history.replaceState`, mantendo a rota. Mas o PKCE guarda o verificador no navegador que pediu o link. Assim, "esqueci minha senha" pedido no computador e aberto no celular **não funcionaria**. No implicit, os tokens vêm no `#` e o auth-js limpa o endereço logo em seguida.
- **CSP** (meta no `index.html` gerado pelo build): `script-src 'self'`; `connect-src` só para `*.supabase.co` (https e wss); estilos inline liberados para o SweetAlert2; fontes do Google.

## Limites conhecidos
- O conflito é do **documento inteiro**: o app não mescla alterações feitas em dois aparelhos, só deixa você escolher qual versão fica, com cópia da outra.
- Sem conexão ao abrir, o app fica só para consulta. Não dá para editar offline a partir de uma abertura sem rede.
- Fora do escopo: login social, sincronização em tempo real (realtime), histórico de versões além do `backup` da última mudança de formato.
