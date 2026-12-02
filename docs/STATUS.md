# STATUS — quadro do orquestrador

| Frente | Líder | Branch | Estado | Bloqueios |
|---|---|---|---|---|
| Fundação (app, store, domínio, seed, ui, docs) | Orquestrador | main | ✅ concluída | — |
| Mapa de matérias | Opus | feat/mapa | ✅ integrada | — |
| Grade da semana | Opus | feat/semana | ✅ integrada | — |
| Entregas e provas | Opus | feat/entregas | ✅ integrada | — |
| Notas | Opus | feat/notas | ✅ integrada | — |
| Integração + regressão | Orquestrador | main | ✅ testes e build verdes, telas conferidas em 1440/375 px | — |
| Auditoria final (Fable 5.2) | — | — | ✅ Aprovado com ressalvas; achados importantes corrigidos | — |

Definição de pronto (global): `npm run check` e `npm run build` verdes; cada RF de `REQUISITOS.md` coberto por teste ou verificação manual registrada; fluxo entre módulos funcionando (ex.: marcar matéria "cursando" no Mapa → aparece em Notas/Semana/Entregas); a11y/responsivo conferidos; docs atualizados.

## Decisões e desvios registrados
Ver `docs/adr/`.

## Pendências conhecidas (backlog)
- Semana: sem edição de aula, sem validação de sobreposição; remoção usa `window.confirm`; Semana|Mês não persiste.
- Alvos de toque do Mapa B com 32–36 px (geometria do artefato) < 40 px do RNF-1.
- Dias fora do mês no mini calendário com contraste abaixo de AA (igual ao wireframe).

## Auditoria final (Fable 5.2) — resultado
Veredito: **aprovado com ressalvas**, sem achados críticos. Corrigidos: entregas órfãs (`entregasAtivas`), vínculo morto ao remover avaliação (desvincula + confirmação), observação da entrega exibida, roubo de foco nas abas de Notas, validação do localStorage (+ merge de `prefs`), rótulos da navegação em tela estreita. Testes adicionados para cada um.
Abertos (menores) — **resolvidos na rodada seguinte**: ordem das matérias (fases mais avançadas primeiro = MFO, COM, EDA II, como no artefato), arredondamento da aprovação (decide sobre o valor exibido), `.seg` e alvos de toque ≥ 40 px (Mapa B agora H=40), "hoje" reativo em Entregas (`useHoje`), aviso de aulas fora de 07–22h na grade, cores soltas migradas para `--border-mid`, contraste dos dias fora do mês (`--faint`), testes de datas.
Ainda abertos: Semana sem edição de aula nem validação de sobreposição; `window.confirm` na remoção; Semana|Mês não persiste.

## Tema e movimento
Paleta clara com azul (primário `#1E40AF`) e **modo escuro azul-noite** por tokens (`:root[data-theme=dark]` em `ui/tokens.css`); alternador no topo, preferência em `prefs.tema` (padrão = sistema). Transições por tokens (`--ease`, `--dur*`), entrada de página/visão, barras animadas, cross-fade na troca de tema; tudo desligado com `prefers-reduced-motion`.
