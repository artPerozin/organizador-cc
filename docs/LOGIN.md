# Login (Supabase)

O site é estático (GitHub Pages); contas e dados ficam no Supabase. **A chave `anon` é pública por design** — quem protege os dados é o RLS (`supabase/schema.sql`): cada conta só lê/escreve a própria linha.

Sem `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` o app roda em **modo local** (sem login, dados no navegador). Com as duas definidas, o login passa a ser **obrigatório**.

## Configurar (uma vez)
1. https://supabase.com → *New project* (plano gratuito basta).
2. *SQL Editor* → cole e execute `supabase/schema.sql` (inclui o `GRANT` para `authenticated`; sem ele o salvamento falha com "permission denied"). Se a tabela já existia, basta rodar a linha do `grant`.
3. *Authentication → URL Configuration*: **Site URL** = `https://artperozin.github.io/organizador-cc/` e adicione a mesma URL em *Redirect URLs* (o link de confirmação de e-mail volta para ela).
4. *Authentication → Providers → Email*: mantenha *Confirm email* ligado (recomendado).
5. *Project Settings → API*: copie **Project URL** e a chave **anon / public**. **Nunca** use nem publique a `service_role`.
6. No GitHub: *Settings → Secrets and variables → Actions → Variables* → crie `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (ou `gh variable set NOME --body VALOR`).
7. Rode o workflow *deploy* (push em `main` ou *Run workflow*).

## Desenvolvimento local
Crie `.env.local` (ignorado pelo git) com as duas variáveis e rode `npm run dev`.

## Comportamento
- Entrar / Criar conta (e-mail + senha ≥ 6). Erros em português, sem revelar se o e-mail existe além do que o Supabase informa.
- Dados da conta: carregados antes do app aparecer; salvos 0,8 s após cada alteração. Há cópia local por usuário (`organizador-cc:<id>`; a antiga `organizador-cc:v1:<id>` é lida uma vez e mantida); falha de rede mostra aviso e nada é perdido no aparelho.
- Conta nova começa com os dados de exemplo.
- Fora do escopo (próximos passos): recuperar senha, login social, apagar conta, resolver conflito entre dois aparelhos editando ao mesmo tempo (hoje vale a última gravação).
