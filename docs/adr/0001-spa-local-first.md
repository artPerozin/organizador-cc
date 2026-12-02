# 0001 — SPA local-first, sem backend
O artefato descreve um organizador pessoal sem login, compartilhamento ou sincronização. Backend adicionaria custo sem requisito. Estado em `localStorage` (chave `organizador-cc:v1`, versionado). Se surgir sincronização, trocar a camada `store/` mantendo `AppState` como contrato.
