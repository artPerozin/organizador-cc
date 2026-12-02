# STATUS — quadro do orquestrador

| Frente | Líder | Branch | Estado | Bloqueios |
|---|---|---|---|---|
| Fundação (app, store, domínio, seed, ui, docs) | Orquestrador | main | ✅ concluída | — |
| Mapa de matérias | Opus | feat/mapa | ✅ integrada | — |
| Grade da semana | Opus | feat/semana | ✅ integrada | — |
| Entregas e provas | Opus | feat/entregas | ✅ integrada | — |
| Notas | Opus | feat/notas | ✅ integrada | — |
| Integração + regressão | Orquestrador | main | ✅ testes e build verdes, telas conferidas em 1440/375 px | — |
| Auditoria final (Fable 5.2) | — | — | ⏳ em andamento | — |

Definição de pronto (global): `npm run check` e `npm run build` verdes; cada RF de `REQUISITOS.md` coberto por teste ou verificação manual registrada; fluxo entre módulos funcionando (ex.: marcar matéria "cursando" no Mapa → aparece em Notas/Semana/Entregas); a11y/responsivo conferidos; docs atualizados.

## Decisões e desvios registrados
Ver `docs/adr/`.

## Pendências conhecidas (backlog)
- Remover avaliação deixa `Entrega.avaliacaoId` órfão (UI tolera; considerar limpar na ação de Notas).
- Semana: sem edição de aula, sem validação de sobreposição; remoção usa `window.confirm`; Semana|Mês não persiste.
- Alvos de toque do Mapa B com 32–36 px (geometria do artefato) < 40 px do RNF-1.
- Dias fora do mês no mini calendário com contraste abaixo de AA (igual ao wireframe).
