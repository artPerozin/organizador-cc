# Organizador CC

Organizador acadêmico para estudantes de Ciência da Computação: **mapa de matérias** (pré-requisitos e trilhas), **grade da semana**, **entregas e provas** e **notas** (média, meta 6,0 e simulador). Implementa os wireframes do artefato de referência (ver `docs/REQUISITOS.md`); cada módulo tem as duas variantes (A e B) como visões alternáveis. Dados ficam no navegador (localStorage).

## Rodar
```bash
npm install
npm run dev        # http://localhost:5173
npm run check      # typecheck + eslint + testes
npm run build && npm run preview
```
Requer Node ≥ 20 (testado em 22). Para voltar aos dados de exemplo: limpe o `localStorage` (chave `organizador-cc:v1`).

## Online e login
Publicado em https://artperozin.github.io/organizador-cc/ (GitHub Pages, deploy a cada push em `main`). Login com contas reais via Supabase: veja `docs/LOGIN.md`. Sem as variáveis do Supabase, roda em modo local, sem login.

## Mapa do repositório
`src/features/*` (um módulo por pasta) · `src/domain` (contrato de estado e seletores) · `src/data` (currículo e seed) · `src/store` · `src/ui` (tokens e componentes base) · `docs/` (requisitos, arquitetura, ADRs, status) · `AGENTS.md` (regras de trabalho multiagente).

## Fluxo de trabalho
Trunk-based em `main`; cada frente em `feat/<frente>` (worktree própria) e integração por merge feito pelo orquestrador após `npm run check`. Quadro em `docs/STATUS.md`; organograma em `docs/ORGANOGRAMA.md`.
