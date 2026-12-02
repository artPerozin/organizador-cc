# STATUS — quadro do orquestrador

| Frente | Líder | Branch | Estado | Bloqueios |
|---|---|---|---|---|
| Fundação (app, store, domínio, seed, ui, docs) | Orquestrador | main | ✅ concluída | — |
| Mapa de matérias | Opus | feat/mapa | ⏳ em andamento | — |
| Grade da semana | Opus | feat/semana | ⏳ em andamento | — |
| Entregas e provas | Opus | feat/entregas | ⏳ em andamento | — |
| Notas | Opus | feat/notas | ⏳ em andamento | — |
| Integração + regressão | Orquestrador | main | ⏸ aguardando frentes | — |
| Auditoria final (Fable 5.2) | — | — | ⏸ | — |

Definição de pronto (global): `npm run check` e `npm run build` verdes; cada RF de `REQUISITOS.md` coberto por teste ou verificação manual registrada; fluxo entre módulos funcionando (ex.: marcar matéria "cursando" no Mapa → aparece em Notas/Semana/Entregas); a11y/responsivo conferidos; docs atualizados.

## Decisões e desvios registrados
Ver `docs/adr/`.
