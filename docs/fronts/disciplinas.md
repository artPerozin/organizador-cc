# Frente DISCIPLINAS — dona de `src/features/disciplinas/` (v2, equipe Notas + Disciplinas)
`#/disciplinas` = lista do semestre; `#/disciplinas/<materiaId>` = ficha, frequência, links, anotações, "neste semestre", tentativas anteriores.

## Decisões
- **Ação principal do detalhe: "Registrar falta"** (com Desfazer). Abrir link é a ação mais frequente, mas já é um clique direto na linha do link.
- **Nome próprio só para optativas** ("Qual optativa é esta?"). `siglaMateria` devolve `disciplinas.nome` para qualquer matéria; deixar renomear uma obrigatória trocaria a sigla em todo o app.
- **Ficha grava ao sair do campo** (Enter também, Esc volta) com "Salvo" discreto por 2,5 s (timer, não animação: segue visível com movimento reduzido). E-mail inválido não grava e mostra o erro abaixo do campo.
- **Links:** só http(s); sem esquema ganha `https://`; `javascript:`, `data:`, `mailto:`… recusados. Links vindos de backup/nuvem são revalidados antes de virar `href` (sem `href` se inválidos). Nome vazio usa a sugestão pelo endereço (Moodle/Drive/Grupo/host).
- **Aulas previstas:** campo mostra o total digitado ou o calculado (aulas por semana × semanas do período); "Usar o cálculo (N)" volta ao automático; sem período/sem aulas a dica aponta Ajustes/Semana.
- **Anotações:** texto puro, grava após 0,8 s sem digitar, ao sair do campo e ao sair da tela.
