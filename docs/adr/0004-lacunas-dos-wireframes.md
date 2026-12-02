# 0004 — Lacunas e inconsistências dos wireframes (decisões)
- **Semana "Mês"**: botão existe, conteúdo não foi desenhado → visão mês = grade mensal (Dom–Sáb) com aulas do dia (sigla) e chips de entregas, reaproveitando `gradeDoMes`.
- **"Lista 7 · MFO" (11/12) só aparece no calendário B**, ausente da lista A (que tem "Lista 5 · MFO" entregue). Seed segue a lista A (fonte de dados); o calendário renderiza o estado real. Não se cria a Lista 7.
- **"Hoje"** nos wireframes é 02/12/2026 (coincide com a data atual da sessão). O app usa a data real; o seed é de dez/2026.
- **Select "Matéria" (Entregas A)** e **"Hoje"/"Mês"** não tinham ação definida → implementar o comportamento óbvio (filtrar, ir para hoje).
- **Frequência ≥ 75 %** é só texto informativo; não há campo de frequência nos wireframes.
- **Validação de nota** 0–10 e de aula (fim > início) são regras de fronteira adicionadas (não alteram a proposta).
- A: realce de pré-requisito direto; B: trilha transitiva — mantidos como no artefato.
