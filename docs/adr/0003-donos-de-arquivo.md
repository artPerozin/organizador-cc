# 0003 — Dono único por diretório; contrato de estado central
Para paralelizar sem conflito: `src/features/<f>/` é de uma frente; `app/domain/data/store/lib/ui` é do orquestrador. Fatias de estado têm um escritor (exceção: Entregas acrescenta Avaliacao em Notas). Mudanças compartilhadas via `docs/coordination/requests-*.md`.
