# Frente MAPA — dona de `src/features/mapa/`
Requisitos: RF-M1…M8 (`docs/REQUISITOS.md`). Referência visual/lógica: artboards `Main.dc.html` (A) e `Mapa-B.dc.html` (B) do artefato; as regras de `computeAll`, destaques e trilha estão descritas lá e em REQUISITOS.
**Escreve:** `state.status`, `state.prefs.mapa`. **Lê:** `CURRICULO`.
Entregáveis: `domain.ts` (status derivado, motivo, créditos, ancestrais transitivos, dependentes) · `actions.ts` (`marcar(id, status)`) · visão fase · visão área (lanes + arestas; LANES do artefato: ver ADR/REQUISITOS RF-M8 — linhas/ordem por área definidas pelo líder a partir do artefato) · painel de detalhe compartilhado · `mapa.css` · testes.
Aceitação: (1) estados e motivos exatos de RF-M3 (testar TCC I com <120 créditos, optativas, "Falta: …"); (2) créditos 'N de TOTAL' correto com seed (TOTAL = soma dos créditos do currículo); (3) clicar em matéria do painel navega; (4) marcar status recalcula legenda/contagens/progresso; (5) trilha transitiva ≠ realce direto da visão A; (6) toggle de ligações; (7) sem estado só-por-cor (glifos ✓ ◐ ○ ✕); (8) teclado.
Dependências: nenhuma de outras frentes. Outras frentes dependem de `status` (já existe no contrato).

## Implementação (líder Mapa)
Arquivos: `domain.ts` (calcular, ancestrais, dependentes, relacoes, fraseTrilha, arestas, LANES/GEO/LAYOUT, tracado) · `actions.ts` (`marcar`, `mudarVisao`) · `Comuns.tsx` (Creditos, Legenda, DetalheLateral, DetalheTopo) · `VisaoFase.tsx` · `VisaoArea.tsx` · `index.tsx` · `mapa.css` · `domain.test.ts` · `index.test.tsx`.

Decisões:
- Seleção é estado local da página (`useState('TEG')`), compartilhada pelas duas visões e não persistida (o artefato também não persiste). "Mostrar todas as ligações" é estado local da visão área, como no artefato.
- Cada visão mantém o painel do seu artboard (A: lateral com "Pré-requisitos"/"Libera"/"Marcar como"; B: faixa "Matéria selecionada" com frase de trilha, "Requer"/"Libera" em chips, vazios "Nenhum"/"Nada"). Os dois usam o mesmo hook `useDetalhe`.
- Alternador `Segmented` "Visão do mapa" (Por fase / Por área) ao lado do h1. No artefato A e B eram páginas separadas.
- "Cursei/Cursando/Não cursei" = `ui/Segmented` (`aria-pressed`) com visual de botões separados, como no artefato.
- Visão área: nós = `<button>` posicionados com a geometria exata do artefato (`GEO`); ligações em um `<svg aria-hidden>` (path em cotovelo + seta em polygon), mesma ordem de desenho e mesma regra de trilha/libera/outras.
- Mapeamento dos critérios: (1)(2)(5) `domain.test.ts`; (3)(4)(6)(7)(8) `index.test.tsx`.

Desvios (justificados):
- Cor das "outras ligações" `#D4D4D8` → `var(--border-strong)` (não há token para esse cinza; pedido em `docs/coordination/requests-mapa.md`).
- A legenda mostra o glifo (✓ ◐ ○ ✕) dentro da amostra de cor, para o estado não depender só da cor (critério 7).
- A11y a mais: `aria-current` na matéria selecionada; títulos de fase da visão A como `h2`; ao navegar pelo painel o foco vai para o título (não se perde); foco dos cartões em `var(--text)` para não se confundir com as marcas azuis; chips da visão B com `aria-label` "Sigla — estado".
- Alvos: botões do painel ≥ 40 px. Nós da visão B têm 36 px e chips 32 px (geometria do artefato; acima de 24 px, WCAG 2.5.8).
- O botão de ligações não usa `aria-pressed`, porque o rótulo já muda ("Mostrar…" / "Esconder…").
