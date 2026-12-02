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
Abertos (menores): ordem das matérias em Notas/Entregas segue o currículo (EDA II, COM, MFO) e não a do artefato; arredondamento 5,995 → "6,00, abaixo de 6,0" (herdado do artefato); `.seg button` ~34 px; "hoje" não avança sozinho em Entregas; aula fora de 07–22h some da grade; cores soltas (`#D4D4D8`) em `base.css`/`semana.css`/`mapa.css` ainda sem migrar para `--border-mid`; lacunas de teste em `lib/datas`.
