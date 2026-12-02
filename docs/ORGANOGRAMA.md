# Organograma de agentes

> Nota de transparência: a sessão principal que coordena este repositório roda no modelo **Sonnet 5.5** (não Fable 5.2). O papel de "Orquestrador" abaixo é exercido por ela; **Fable 5.2 entra como auditor independente** na validação final (ver STATUS.md). Os demais modelos são os pedidos.

```
Orquestrador-chefe (sessão principal)  ── arquitetura, fundação, contratos, merge, regressão, STATUS
 │
 ├─ Líder Mapa      (Opus 5.5) ─ Dev UI (Sonnet) · Aux testes/dados (Haiku)
 ├─ Líder Semana    (Opus 5.5) ─ Dev UI (Sonnet) · Aux testes (Haiku)
 ├─ Líder Entregas  (Opus 5.5) ─ Dev UI (Sonnet) · Aux testes (Haiku)
 ├─ Líder Notas     (Opus 5.5) ─ Dev UI (Sonnet) · Aux testes (Haiku)
 └─ Auditor final   (Fable 5.2) ─ fidelidade ao artefato, a11y, consistência entre frentes
```
- **Líder (Opus):** implementa o domínio puro + decisões da frente, decompõe, delega no máximo 2 subagentes (Sonnet para UI/CSS/testes de UI; Haiku para checagens, dados, documentação da frente), **revisa** tudo que eles entregam, garante critérios de aceitação.
- **Sonnet:** componentes e testes de UI dentro da pasta da frente.
- **Haiku:** auditorias pontuais (ex.: conferir dados contra o artefato, listar lacunas de teste, escrever docs).
- Frentes rodam em **worktrees/branches separados** (`feat/<frente>`), cada uma dona exclusiva de `src/features/<frente>/`. O orquestrador faz os merges (sem conflito por construção) e roda regressão.
- Escalonamento: bloqueio ou mudança de contrato → `docs/coordination/requests-<frente>.md` + relatório final ao orquestrador.
