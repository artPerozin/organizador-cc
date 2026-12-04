# Diagnóstico de produto e QA funcional: Organizador CC (branch `evolucao/v2`, commit `ebb4667`)

Auditoria **somente leitura**. Li `docs/REQUISITOS.md`, `docs/STATUS.md`, `docs/ARQUITETURA.md`, `docs/adr/*`, `docs/fronts/*`, `docs/coordination/*`, `docs/LOGIN.md`, todo o `src/features/**` (componentes, domain, actions e testes), além de `src/domain`, `src/data`, `src/store`, `src/lib`, `src/app` e `src/auth`. Não rodei o app: os bugs vêm de leitura do código e de simulação mental das bordas. Toda afirmação sem a marca **[Hipótese]** traz a evidência em `arquivo:linha` (caminhos relativos a `src/`, salvo quando indicado).

Pergunta-guia: **o app aguenta ser usado todo dia, por vários anos e vários semestres?** Hoje não. O modelo de dados tem **um único semestre implícito** (`domain/types.ts:29-33`, `:73`). Tudo o que não está "cursando" some das telas, mas continua no estado.

---

## 0. Resumo executivo

1. **Não existe a entidade semestre.** `semestre` é um registro único (`types.ts:73`); o rótulo "2026/2" não pode ser editado em nenhuma tela (`data/seed.ts:26`, exibido em `features/semana/Agenda.tsx:82`). Aulas, entregas e notas não guardam a que semestre pertencem (`types.ts:19-27`, `:37-50`, `:76`). É a causa raiz de quase todos os problemas de longo prazo.
2. **Matéria que sai de "cursando" desaparece de Semana, Entregas e Notas.** A média final nunca é registrada e nenhuma tela mostra o histórico (`domain/selectors.ts:16`, `semana/domain.ts:42-44`, `notas/index.tsx:17`).
3. **Reprovação seguida de nova matrícula mistura semestres.** Ao remarcar "Cursando", voltam as aulas antigas, as entregas antigas (com datas de 2026) e as **notas antigas, que entram na nova média**. A mensagem do Mapa trata isso como "desfazer" (`mapa/index.tsx:24`).
4. **Não há tela "Hoje".** A rota padrão é o Mapa (`app/App.tsx:22`), uma tela que se consulta uma vez por semestre. As peças do painel do dia já existem (`agendaDoDia`, `atrasadas`, `proximos7Dias`).
5. **Risco de perder dados:** não há exportar nem importar. No modo nuvem, o estado remoto sempre prevalece sobre a cópia local mais nova, e um salvamento automático no carregamento pode sobrescrever a nuvem com a cópia local ou com o exemplo (`auth/EstadoNuvem.tsx:22-24`, `store/store.tsx:36-39`).
6. **Bugs de regra:** o quadro perde a ordem por prazo depois do primeiro arraste (`entregas/domain.ts:110-112`). Prova já feita vira "atrasada" para sempre (`entregas/domain.ts:46`). Entrega de domingo não aparece na Semana (`semana/domain.ts:29`). A detecção de conflito de horário considera aulas ocultas (`semana/FormAula.tsx:56`). Avaliação de peso 0 vinda de Entregas gera "Média final 0,00 · Em risco" (`notas/domain.ts:38-43`).
7. **Visões em duplicidade:** a "Mês" da Semana repete o Calendário de Entregas. O Calendário de Entregas não deixa marcar como entregue nem excluir (`entregas/Calendario.tsx:107-111`). As funções de grupo por prazo ficaram sem uso (`entregas/domain.ts:15-25`, `entregas/actions.ts:9`).
8. **Sem frequência, sem dados da disciplina e com optativas genéricas.** A regra de 75% é só texto (`notas/Tabela.tsx:92-95`). Professor e sala ficam repetidos em cada aula (`types.ts:25-26`). As optativas são vagas sem nome ("OP I · Optativa I", `data/curriculo.ts:56-61`).

---

## 1. Inventário por módulo e visão

### 1.0 Global

| Item | Estado atual | Observação |
|---|---|---|
| Navegação | 4 destinos: Mapa, Grade da semana, Entregas, Notas (`app/Shell.tsx:9-14`). Rota padrão `/mapa` (`app/App.tsx:22`). | Abre na tela menos usada no dia a dia. |
| Persistência | Um JSON (`AppState`) no localStorage (`store/store.tsx:37`). Com Supabase configurado, uma linha por conta, salva 0,8 s após cada mudança (`auth/EstadoNuvem.tsx:29-35`). | Sem exportar/importar (não há `Blob`/download no `src`). Esquema `v: 1` sem caminho de migração (`store.tsx:11`). |
| Dados iniciais | Conta nova começa com os dados de exemplo dos wireframes (`docs/LOGIN.md:22`, `EstadoNuvem.tsx:24`). | Não há "começar do zero" nem "apagar exemplo". As notas fictícias de MFO/COM/EDA II precisam ser removidas uma a uma. |
| Currículo | Constante no código: 54 matérias (`data/curriculo.ts:9-64`). `materia(id)` só conhece o `CURRICULO` (`selectors.ts:4-5`). | Não dá para acrescentar disciplina, dar nome à optativa nem trocar de matriz. |
| Docs | `STATUS.md:19,26` ainda dizem que falta edição de aula e validação de sobreposição, mas as duas existem (`semana/actions.ts:19`, `semana/domain.ts:155`). `REQUISITOS.md` RF-E1–E3 (lista, grupos, checkbox) e RF-G4 ("sem login") foram superados pelo Quadro e pelo Supabase. | Os documentos se afastaram do código. |

### 1.1 Mapa de matérias (`features/mapa`)

**Problema que resolve:** "o que já fiz, o que posso cursar e por que estou bloqueado". É uma tela de **planejamento de matrícula**, consultada algumas vezes por semestre. A **ação principal** é marcar Cursei / Cursando / Não cursei (`mapa/Comuns.tsx:40-56`). Essa marcação define o que aparece nos outros três módulos (`store.tsx:51-53`).

| Visão | O que faz | Incompleto / mal resolvido |
|---|---|---|
| **A · Por fase** (`VisaoFase.tsx`) | 9 colunas de cartões. Realça pré-requisitos diretos e o que a matéria libera. O painel lateral mostra motivo, listas navegáveis e os botões de marcar. | Não mostra quando nem com que nota a matéria foi cursada (o dado não existe). |
| **B · Por área** (`VisaoArea.tsx`) | Faixas por área × fase com setas SVG. Mostra a trilha transitiva e a frase "Ainda falta X, Y (n de m feitas)" (`domain.ts:73-79`). | Geometria fixa para exatamente estes 54 ids (`domain.ts:98-107`). Não aceita disciplina extra nem outra matriz, e no celular exige rolagem horizontal. |

**Bugs e bordas**
- **M1 (média).** A confirmação de tirar de "Cursando" conta só aulas e entregas (`mapa/index.tsx:21-23`), mas o texto promete que elas somem "em Notas" também. Matéria **só com notas** sai **sem confirmação** e a aba de notas desaparece sem aviso. O título usa o id cru (`Tirar EDA2…`) em vez da sigla "EDA II" (`index.tsx:23`).
- **M2 (média, produto).** A mensagem afirma: "Os dados são mantidos se você voltar a marcar como Cursando" (`index.tsx:24`). Isso é verdade e é exatamente o problema na reprovação (ver §2).
- **M3 (baixa).** Dá para marcar "Cursando" uma matéria "Ainda não pode" sem nenhum aviso (`actions.ts:3-4`). [Hipótese] Quebra de pré-requisito acontece de verdade, então um aviso brando basta.
- **M4 (baixa, planejamento).** Pré-requisito que está "cursando" conta como faltante (`domain.ts:38`). Não há como ver "o que libero se passar no que estou cursando", que é a pergunta típica da matrícula.
- **M5 (baixa).** Não existe estado "reprovado" nem "trancado" (`types.ts:4`). Quem reprova volta a "Não cursei" e a tentativa se perde.
- **M6 (baixa).** As optativas OP I–V nunca ficam "pode cursar" (`domain.ts:42`). Isso é proposital (RF-M3). Mas, quando marcada, a optativa aparece em Semana e Notas como "OP I · Optativa I", sem o nome real.
- ATC (Atividades Complementares, 6 créditos) e UCE I–V (Extensão) são tratadas como disciplinas com aulas e notas. [Hipótese] Na prática são contadas em horas e não têm grade semanal.

### 1.2 Grade da semana (`features/semana`)

**Problema que resolve:** "onde e quando tenho aula e o que vence nesta semana". A **ação principal no uso diário** é olhar a semana. A ação de cadastro (+ Aula) acontece só no início do semestre.

| Visão | O que faz | Incompleto / mal resolvido |
|---|---|---|
| **Grade (A)** (`Grade.tsx`) | Seg–Sáb × 07–22h, blocos posicionados, linha "agora", chips de entrega no topo do dia, editar/remover aula. | Aulas sobrepostas são desenhadas uma **por cima da outra** (`semana.css:30`, `left:4px;right:4px`): uma fica escondida. Só 3 tons de cor (`Grade.tsx:16`, `i % 3`), e um semestre com 5 ou 6 matérias repete cores. |
| **Agenda (B)** (`Agenda.tsx:11-43`) | Lista do dia a dia com aulas e entregas por hora; mostra "terminou", "atrasada", "vale 30%". | É a base natural de um painel "Hoje". O minicalendário **não é clicável** (os dias são `<div>`, `Agenda.tsx:64`) e não acompanha a semana navegada (estado `mes` separado, `index.tsx:48,101`). |
| **Mês** (`Mes.tsx`, ADR 0004) | Grade Dom–Sáb com a sigla de cada aula, todo dia útil, e os chips de entrega. | Repete o Calendário de Entregas. As aulas recorrentes só poluem as células (`Mes.tsx:28`). |
| **Form + Período** (`FormAula.tsx`) | Adiciona e edita aula (sala obrigatória), avisa sobreposição e define o período do semestre. | O período do semestre fica **dentro do cartão "Adicionar aula"** (`FormAula.tsx:96`), difícil de encontrar. O rótulo do semestre não é editável. Sala obrigatória (`domain.ts:143`) atrapalha quem ainda não sabe a sala. Professor e sala são digitados em **cada** aula (`types.ts:25-26`). |

**Bugs e bordas**
- **S1 (alta). Entrega de domingo some da semana.** `diasDaSemana` devolve 6 dias, de Seg a Sáb (`domain.ts:29`). A Grade (`Grade.tsx:19,31`) e a Agenda (`Agenda.tsx:15`) nunca mostram uma lista com prazo no domingo às 23:59, e Entregas a considera "desta semana" (`entregas/domain.ts:18`). Ela só aparece na visão Mês.
- **S2 (média). No domingo, a semana exibida é a que está acabando.** `inicioSemana(domingo)` devolve a segunda anterior (`lib/datas.ts:22`, teste em `lib/datas.test.ts:7`). Quem planeja no domingo à noite vê a semana passada, sem a marca "hoje", e precisa clicar ›.
- **S3 (média). Conflito com aulas ocultas.** `conflitoAula(dados, state.aulas, …)` (`FormAula.tsx:56`, `domain.ts:155-159`) compara com **todas** as aulas, inclusive as de matérias que já são "cursei". No semestre seguinte, cadastrar TEG na segunda às 08:00 dispara "MFO já tem aula Segunda 08:00–10:00" (exemplo com o seed). Essa aula antiga não pode ser apagada pela interface, porque não aparece.
- **S4 (média). Período do semestre vazio = aulas para sempre.** É o caso do seed (`seed.ts:26`). `dentroDoPeriodo` só restringe quando há datas (`domain.ts:34-35`), então aulas aparecem nas férias, em jan/2027 e em qualquer semana passada ou futura. O período também não afeta Entregas nem Notas.
- **S5 (baixa).** Entrega sem hora vai para o **fim** do dia na Agenda (`'24:00'`, `domain.ts:94`), mas para o **início** nos chips da Grade, do Mês e do Calendário (`selectors.ts:19`, string vazia ordena primeiro). As duas visões discordam.
- **S6 (baixa).** Entrega e prova são "atrasadas" só pela data (`domain.ts:63`). Uma prova hoje às 08:00 continua "hoje" às 20:00. Ver também E2.
- **S7 (baixa).** Não há exceção por data: aula cancelada, feriado ou reposição. Remover a aula a apaga "de todas as semanas" (`Grade.tsx:45`).

### 1.3 Entregas e provas (`features/entregas`)

**Problema que resolve:** "o que preciso entregar ou estudar e até quando". É o módulo de **uso diário** mais importante. A **ação principal** é criar a entrega e depois movê-la até "Entregue".

| Visão | O que faz | Incompleto / mal resolvido |
|---|---|---|
| **Quadro** (`Quadro.tsx`, substituiu a lista A) | Colunas A fazer / Em andamento / Entregue, arrastar com o mouse, "Mover para" no modal, criação rápida no rodapé da coluna, filtros por tipo e matéria, selo de atrasada. | **Perdeu a noção de urgência:** os grupos Atrasadas / Esta semana / Próximas (RF-E1/E2) não aparecem em nenhuma tela. `grupoDe`, `agrupar` e `GRUPOS` (`domain.ts:6-25`) e `alternarEntregue` (`actions.ts:9`) só são usados nos testes. A coluna "Entregue" acumula o semestre inteiro, sem arquivar. |
| **Calendário (B)** (`Calendario.tsx`) | Mês com chips por tipo, atrasadas destacadas, "Próximos 7 dias", aviso de atrasadas, nova entrega e edição. | O modal de edição traz **só o formulário** (`Calendario.tsx:107-111`), e o formulário não tem campo "entregue" (`NovaEntrega.tsx:54-119`). Nesta visão **não dá para marcar como entregue nem excluir**. "Próximos 7 dias" cobre 8 dias, de hoje até hoje+7 (`domain.ts:50-51`). |
| **Formulário** (`NovaEntrega.tsx`) | Título, matéria, tipo, data, hora, "Vale nota" + avaliação ou "Nova avaliação…", observação. | "Nova avaliação…" cria a avaliação com **peso 0** sem pedir o peso (`actions.ts:26-29`), e o cartão passa a mostrar "0%". Data é obrigatória (`domain.ts:95`), então não há tarefa sem prazo (estudo). A criação rápida usa hoje como data padrão (`Quadro.tsx:30`): ideias anotadas de passagem viram "atrasadas" no dia seguinte. |

**Bugs e bordas**
- **E1 (alta). O quadro perde a ordem por prazo depois de um arraste.** `ordenar` coloca primeiro quem tem `ordem` e depois o resto por data (`domain.ts:110-112`). `mover` renumera **a coluna inteira** (`actions.ts:74-78`). Basta um arraste para todos os cartões da coluna ganharem `ordem`. Daí em diante, uma entrega nova criada pelo formulário (sem `ordem`) vai para o **fim**, mesmo vencendo amanhã. A criação rápida também vai para o fim (`Quadro.tsx:40`). Editar a data de um cartão não o reposiciona. A renumeração também atinge entregas ocultas de matérias que não estão "cursando" (`actions.ts:74` usa `s.entregas`, não `entregasAtivas`). Os testes cobrem só a renumeração (`actions.test.ts:74`), não esta interação.
- **E2 (alta, regra). Prova não se "entrega".** `estaAtrasada` não olha o tipo (`domain.ts:46`). Uma prova já feita continua "atrasada há N dias" no quadro, no calendário e no aviso de atrasadas, até o aluno arrastá-la para "Entregue". Exemplo real hoje (04/12/2026): o seed `e3` "Prova 2 · MFO" (`seed.ts:40`) amanhece "atrasada" em 05/12. Também não há ligação entre "fiz a prova" e "lançar a nota".
- **E3 (média).** Quando a matéria sai de "cursando", as entregas pendentes ou atrasadas somem sem aviso do contador "N pendentes" e do aviso de atrasadas (`Quadro.tsx:111`, `selectors.ts:16`).
- **E4 (baixa).** Teclado e toque não conseguem reordenar dentro da coluna; "Mover para" sempre joga para o fim (`Quadro.tsx:187`, `antes = null`). O próprio documento registra isso como atalho (`docs/fronts/entregas.md:23`).
- **E5 (baixa).** Datas sem ano ("Seg 30/11", `domain.ts:44`, `lib/datas.ts:33`) ficam ambíguas quando entregas de outro ano reaparecem (ver §2).

### 1.4 Notas (`features/notas`)

**Problema que resolve:** "quanto preciso tirar para passar". A **ação principal** é lançar a nota; a segunda é cadastrar avaliações com peso no início do semestre.

| Visão | O que faz | Incompleto / mal resolvido |
|---|---|---|
| **Tabela (A)** (`Tabela.tsx`) | Abas por matéria cursando; peso e nota editáveis com vírgula; pontos; situação; remover; resumo (média até agora, garantido, barra, Tranquilo/Atenção/Em risco); aviso quando os pesos não somam 100%; cartão "Regra de aprovação". | A avaliação **não tem data**: a data da Prova 2 está só na entrega vinculada, e Notas não a mostra. Frequência é só texto (`:92-95`). Não há nota final, situação nem exame/recuperação. [Hipótese] A instituição pode ter exame ou arredondamento a uma casa; hoje `MEDIA_MINIMA = 6` é fixo (`types.ts:80`). |
| **Simulador (B)** (`Simulador.tsx`) | Um cartão por matéria, com garantido, média parcial e um controle deslizante "E se eu tirar X no que falta". | A visão geral de todas as matérias é útil e o controle também. Mas os cartões repetem o resumo da Tabela. Com 0% restante, o controle aparece sem efeito ("no que falta (0%)", `:41`). |
| **+ Lançar nota** (`LancarNota.tsx`) | Escolhe uma avaliação pendente de qualquer matéria e grava a nota. | Lista também avaliações futuras. Não prioriza as que já aconteceram, porque não há data. |

**Bugs e bordas**
- **N1 (média). Avaliação de peso 0 vira "Em risco".** Matéria cuja única avaliação veio de "Nova avaliação…" em Entregas (peso 0, nota vazia): `tw=0`, `rw=0`, `need=null` (`domain.ts:38`). O resumo diz "Média final 0,00, abaixo de 6,0" com o selo **Em risco** (`:40-43`), sem nada avaliado ainda. O mesmo vale quando as avaliações com peso já têm nota e sobra uma de peso 0 pendente: a média aparece como final. Se os pesos já somavam 100, o aviso de soma (`Tabela.tsx:78`) **não aparece**, e a nova avaliação vale 0% em silêncio.
- **N2 (média). Pesos diferentes de 100 produzem conclusões erradas.** Com soma 120, uma nota 10 em peso 60 dá `need ≤ 0`, ou seja, "Você já garantiu a média 6,0". Com soma 80 e tudo lançado, a média final aparece sem normalizar. Existe aviso, mas o selo e a frase continuam afirmando o resultado (`domain.ts:38-49`).
- **N3 (alta, ver §2).** As notas ficam indexadas só por matéria (`types.ts:76`). Numa nova tentativa, as notas da tentativa anterior entram no cálculo da nova.
- Nota vazia e nota 0 são tratadas corretamente (vazia = pendente, `domain.ts:72`). Remover uma avaliação desvincula as entregas (`actions.ts:18-21`) e pede confirmação (`Tabela.tsx:65-67`).

---

## 2. Fluxos entre módulos

Regra atual: tudo é filtrado por `status === 'doing'`. Aulas: `semana/domain.ts:42-44`. Entregas: `selectors.ts:16`. Notas: `notas/index.tsx:17` via `materiasCursando` (`store.tsx:51`). **Nada é apagado e nada é arquivado: só fica oculto.**

| Transição | Mapa | Semana (aulas) | Entregas | Notas |
|---|---|---|---|---|
| **Cursando → Cursei** (aprovado) | Ganha créditos; as dependentes podem liberar. | Somem, mas continuam no estado e **continuam acusando conflito** (S3). | Somem todas, inclusive as pendentes. O contador cai sem aviso (E3). | A aba some. **A média final não é guardada em lugar nenhum** e nenhuma tela mostra as notas de novo. |
| **Cursando → Não cursei** (trancou ou reprovou) | Volta a "pode cursar". A tentativa não deixa rastro (M5). | Iguais ao caso acima. | Iguais ao caso acima. | Iguais ao caso acima. |
| **Reprovou e volta a "Cursando"** em outro semestre | Sem diferença entre "desfazer clique" e "nova tentativa" (`mapa/index.tsx:24`). | **Voltam as aulas antigas**, com horário e sala de 2026/2, misturadas às novas. | **Voltam as entregas antigas**: as pendentes como "atrasada há 200 dias" em "A fazer", as entregues lotando "Entregue". As datas não têm ano (E5). | **Voltam as avaliações antigas com notas** (ex.: P1 = 6,5) e **entram na nova média**. Para recomeçar, é preciso apagá-las e perder o registro. |
| **Não cursei → Cursando** (nova) | Sem checar pré-requisito (M3). | Precisa cadastrar as aulas. | Nada. | Aba vazia; cadastrar avaliações. |
| Clique por engano (sai e volta no mesmo dia) | Funciona bem: os dados voltam. É o único caso que o desenho atual atende. | Idem. | Idem. | Idem. |

**Onde o usuário perde informação ou vê dado incoerente:**
1. A média final e a situação de cada disciplina nunca são registradas. O histórico só existe enquanto a matéria está "cursando".
2. Na reprovação, notas e prazos do semestre passado contaminam o semestre novo (tabela acima).
3. "Matérias em 2026/2" continua dizendo 2026/2 para sempre (`Agenda.tsx:82`, rótulo não editável).
4. A confirmação do Mapa omite as notas e não aparece quando a matéria só tem notas (M1).
5. Pendências reais (prova final ainda por fazer) somem se o aluno marcar "Cursei" antes da hora (E3).
6. Excluir entrega preserva a avaliação; excluir avaliação desvincula a entrega. Esse ponto está coerente (`entregas/actions.ts:65-66`, `notas/actions.ts:18-21`).

---

## 3. Teste "início do próximo semestre" (2027/1)

Cenário: o aluno passou em MFO e COM, reprovou em EDA II e vai cursar EDA II (de novo), TEG, CAL, REC e uma optativa (ex.: "Aprendizado de Máquina").

**O que ele precisa fazer hoje no app:**
1. **Mapa:** selecionar MFO, clicar "Cursei" e confirmar o aviso (`mapa/index.tsx:19-27`). Repetir para COM. Em EDA II não há opção "reprovado": ele clica "Não cursei" e logo depois "Cursando". **Neste ponto, aulas, entregas e notas de 2026/2 de EDA II voltam a aparecer** (§2).
2. **Mapa:** marcar TEG, CAL e REC como "Cursando". Para a optativa, marcar "OP I": ela aparece em toda parte como "OP I · Optativa I" e não há como dar nome.
3. **Semana:** abrir o cartão "Adicionar aula" e, no fim dele, mudar o "Período do semestre" para mar–jul/2027 (`FormAula.tsx:96,102-125`). O título "Matérias em 2026/2" **não muda**, porque não há campo para isso.
4. **Semana:** cadastrar cerca de 10 aulas, uma por vez, redigitando sala (obrigatória) e professor em cada uma. Vão aparecer **falsos avisos de sobreposição** com as aulas ocultas de MFO e COM (S3). Em EDA II, as aulas antigas aparecem junto com as novas: ele precisa notar e apagar as antigas.
5. **Notas:** em EDA II, apagar uma a uma as avaliações antigas (com confirmação, porque têm nota). As notas de 2026/2 se perdem de vez. Nas outras matérias, cadastrar as avaliações e os pesos do plano de ensino.
6. **Entregas:** em EDA II, a "Prova 2 (10/12)" antiga, se não foi movida, está "atrasada"; "Lista 5" e "Lista 6" lotam as colunas. É preciso excluir à mão. Depois, cadastrar as entregas novas.
7. Se for **conta nova**, antes de tudo apagar os dados de exemplo das três matérias fictícias (não existe "começar vazio").

**O que quebra ou se perde:**

| Item | Destino |
|---|---|
| Notas de MFO e COM (2026/2) | Ficam no estado, **sem nenhuma tela** para vê-las. Média final não registrada. |
| Notas de EDA II (reprovação) | Reaparecem e **contaminam a nova média**. Para limpar, é preciso apagá-las. |
| Grade antiga | Oculta, mas **gera falsos conflitos**. Só dá para apagar remarcando a matéria como "Cursando" temporariamente. |
| Entregas antigas | Ocultas (aprovadas) ou reaparecem atrasadas (reprovada). |
| Nota final, situação, semestre em que cursou | **Não existem** no modelo. |
| Histórico e CR | Impossíveis de calcular. |
| Rótulo do semestre | Fica "2026/2" para sempre. |
| Período | Um só. Mudá-lo esconde as aulas das semanas passadas e reescreve o passado. |

**Conclusão:** o app funciona para **um** semestre. A virada exige cerca de 30 a 50 cliques de faxina, perde o histórico e, na reprovação, produz dados errados.

---

## 4. Lacunas de produto, priorizadas por valor para o estudante

Critério: frequência de uso × dor evitada ÷ custo, aproveitando o que já existe.

### P0: fundação (sem isso o app não chega ao segundo ano)

**P0.1 Semestres com encerramento e histórico.**
- *Problema:* §2 e §3 inteiros.
- *Menor funcionalidade:*
  1. Trocar `semestre` por `semestres: {id:'2027/1', inicio, fim}[]` + `semestreAtual`.
  2. Gravar `semestre` em cada `Aula` e `Entrega` e indexar `notas` por `semestre|materia`.
  3. Os filtros atuais passam a ser "cursando **e** do semestre atual": `aulasDoDia` (`semana/domain.ts:38`), `entregasAtivas` (`selectors.ts:16`) e `materiasCursando` (`store.tsx:51`).
  4. Um assistente **"Encerrar 2026/2"**: para cada matéria cursando, mostra a média de `calc()` e propõe a situação (≥ 6,0 = aprovado), editável para aprovado / reprovado / trancado. Grava `historico.push({materiaId, semestre, media, situacao})`, define `status` (aprovado = `done`, os demais = `none`) e cria 2027/1.
  5. Migração v1→v2 em `validar` (`store.tsx:11`): tudo o que existe recebe a marca "2026/2".
- *Ligação com o existente:* reaproveita `calc`, `status` e o Mapa. Reprovar e cursar de novo passa a gerar dados novos automaticamente. O rótulo vira o `id` do semestre. Resolve S3, N3, M5 e E5.
- *Custo:* médio. Mexe no contrato `types.ts`, que é do orquestrador.

**P0.2 Backup: exportar/importar JSON + corrigir a sincronização com a nuvem.**
- *Problema:* anos de dados num `localStorage` (`store.tsx:37`). Limpar o navegador apaga tudo.
- *Risco no modo nuvem:* o estado remoto sempre ganha da cópia local, mesmo quando a local é mais nova (`EstadoNuvem.tsx:23-24`). Mudanças feitas nos 0,8 s antes de fechar ou sair são canceladas (`:36`) e depois sobrescritas. O aviso "serão enviadas na próxima edição" (`:42`) só vale se o aluno editar de novo na mesma sessão. Se a leitura falhar, o app mostra a cópia local ou o exemplo e o salvamento automático do carregamento (`store.tsx:36-39`) pode **gravar isso por cima da nuvem**. [Hipótese] Isso exige uma falha de leitura seguida de uma escrita bem-sucedida; o mecanismo está no código.
- *Menor funcionalidade:* botão "Baixar backup" (`JSON.stringify(state)`) e "Restaurar" (passa por `validar`). Na nuvem: não salvar no carregamento, comparar `atualizado_em` com um carimbo local antes de escolher entre remoto e local, e salvar ao esconder a página (`visibilitychange`).
- *Custo:* baixo.

**P0.3 Tela "Hoje" como página inicial.**
- *Problema:* o app é de uso diário, mas abre no Mapa (`App.tsx:22`). Para saber "o que tenho hoje", o aluno passa por duas telas.
- *Menor funcionalidade:* rota `/hoje` com quatro blocos:
  1. aulas de hoje com sala e professor (`agendaDoDia(state, hoje)`, `semana/domain.ts:79`);
  2. atrasadas + vencendo hoje e amanhã (`atrasadas`, `proximos7Dias`, `entregas/domain.ts:48-51`);
  3. provas dos próximos 7 dias com "precisa de X" de `calc()`;
  4. "provas que já passaram sem nota lançada", com atalho para lançar (resolve E2).
- *Ligação:* é quase só composição de funções que já existem. `grupoDe` (hoje sem uso) volta a ter função.
- *Custo:* baixo.

### P1: alto valor, depende pouco de P0 ou é barato

| # | Lacuna | Problema | Menor funcionalidade | Ligação |
|---|---|---|---|---|
| P1.1 | **Corrigir os bugs de regra** | E1, E2, S1, S3, N1, M1 produzem dados errados todo dia. | E1: ordenar sempre por data (**remover a ordem manual** dentro da coluna e manter o arraste entre colunas). E2: prova com data vencida vira "aguardando nota", não "atrasada". S1: domingo entra na semana (ou "Dom" aparece quando houver item). S3: conflito só contra aulas visíveis. N1: com `tw=0` ou peso pendente 0, não declarar média final. M1: contar as notas e usar a sigla. | Mudanças locais em `domain.ts`/`actions.ts` de cada módulo. |
| P1.2 | **Frequência / faltas** | Reprovar por falta é a outra metade da regra de aprovação, hoje só texto (`Tabela.tsx:94`). | Por matéria-semestre: `faltas: number` com botões −/+ e "máx. de faltas" = 25% das aulas previstas. Previsto = aulas semanais × semanas do período (`aulasDoDia` já sabe contar). Alerta em "Hoje" quando faltar ≤ 2. | Botão "faltei" no bloco da Grade e na Agenda. [Hipótese] A carga horária oficial pode diferir das aulas cadastradas; permitir digitar o total. |
| P1.3 | **Dados da disciplina no semestre** (professor, e-mail, sala, links: Moodle, plano de ensino, Drive) | Professor e sala repetidos em cada aula (`types.ts:25-26`). Links ficam espalhados no campo observação das entregas. | `disciplinas[semestre\|materia] = {professor, email, sala, links:{rotulo,url}[]}`. Um painel "Disciplina" acessível pela aba de Notas e pelo bloco da Grade. Sala da aula opcional, herdando da disciplina. | Remove a duplicação em `FormAula`; a sala obrigatória (`domain.ts:143`) passa a ser opcional. |
| P1.4 | **Optativas com nome e disciplinas fora do currículo** | "OP I · Optativa I" em todas as telas; eletivas e extracurriculares não cabem. | (a) dar nome à vaga da optativa (`apelido` por OP, exibido no lugar de "Optativa I"); (b) `materiasExtras: Materia[]` no estado, incluídas em `materia()` (`selectors.ts:4-5` deixa de ser estático). Extras aparecem no Mapa por fase numa coluna "Fora da grade". | A visão por área **não** acomoda extras, um argumento para fundi-la (§5). |
| P1.5 | **Histórico e média ponderada (CR)** | "Como estou no curso?", útil para bolsa, estágio e intercâmbio. | Com P0.1: tabela de histórico por semestre (matéria, créditos, média, situação) + média ponderada por créditos (Σ média×créditos / Σ créditos). No Mapa, o detalhe mostra "Cursei em 2026/2 · 7,8". | [Hipótese] A fórmula oficial do CR/IAA varia (se conta reprovações, arredondamento); rotular como "média ponderada" e deixar escolher se inclui reprovações. |
| P1.6 | **Notas ↔ datas** | Notas não mostra quando é cada avaliação; "Lançar nota" não prioriza o que já aconteceu. | Mostrar a data da entrega vinculada na Tabela e em "Lançar nota" (busca por `avaliacaoId`, que já existe); ordenar as pendentes por data passada. "Nova avaliação…" em Entregas pede o peso. | Usa o vínculo `Entrega.avaliacaoId`. |

### P2: valor real, mas menor ou mais caro

| # | Lacuna | Menor funcionalidade | Por que P2 |
|---|---|---|---|
| P2.1 | **Materiais e anotações por disciplina** | Lista de links + um campo de texto livre por disciplina e semestre (junto de P1.3). Sem upload de arquivo. | O aluno já usa Drive ou Notion; o ganho é ter os links à mão, não ser um editor. |
| P2.2 | **Planejamento de estudo, versão leve** | (a) Tipo de cartão "Estudo/Tarefa" no Quadro, **sem nota e com data opcional** (`validar` exige data hoje, `entregas/domain.ts:95`); (b) no Mapa, "Simular aprovação no semestre atual": calcular com as cursando tratadas como cursei, para planejar a matrícula (M4). | (a) reaproveita o quadro inteiro; (b) é uma linha sobre `calcular`. Um planejador com blocos de horário e pomodoro não vale (§5). |
| P2.3 | **Exportar .ics** (aulas recorrentes + entregas) | Arquivo para importar no Google Agenda ou no calendário do celular. | É a forma barata de ter **lembretes no celular** sem push nem service worker. |
| P2.4 | **Exceções de aula** (feriado, cancelada, reposição) | `aulasCanceladas: {aulaId, data}[]` + "cancelar só neste dia" no bloco. | Melhora "Hoje" e a contagem de faltas; incômodo moderado. |

### P3: só depois do histórico existir

| # | Lacuna | Avaliação |
|---|---|---|
| P3.1 | **Busca global** | Com um semestre, são cerca de 30 itens visíveis: busca não paga o custo. Com 4 ou 5 anos de histórico, um Ctrl+K sobre disciplinas, entregas e avaliações passa a valer. Fazer depois de P0.1. |
| P3.2 | **Outra grade/matriz curricular** | Raro (mudança de currículo ou de curso). Importar o currículo como JSON validado; **não** construir um editor visual de pré-requisitos. |

### Avaliação explícita dos temas pedidos

| Tema | Prioridade | Veredito curto |
|---|---|---|
| Tela "Hoje" | **P0.3** | Maior ganho diário com o menor custo; as peças já existem. |
| Semestres (criar, encerrar, arquivar, histórico, nota final, aprovado/reprovado) | **P0.1** | Causa raiz. Sem isso, todo o resto se acumula sobre dados incoerentes. |
| Frequência e faltas | **P1.2** | Metade da regra de aprovação; um contador simples basta. |
| Professor, sala e links por disciplina | **P1.3** | Elimina retrabalho e centraliza links. |
| Materiais e anotações | **P2.1** | Links + texto; sem arquivos. |
| Planejamento de estudo | **P2.2** | Tarefas sem nota no quadro + simulação de matrícula; nada de agenda de estudo. |
| Busca global | **P3.1** | Só depois do histórico. |
| Disciplinas fora do currículo | **P1.4** | Começar pelo nome da optativa (barato); extras em seguida. |
| Exportar e importar backup | **P0.2** | Barato e protege anos de dados. |
| Médias e CR do histórico | **P1.5** | Depende de P0.1; alto valor percebido. |

---

## 5. O que não vale a pena e o que simplificar ou fundir

### Não fazer (e por quê)
- **Notificações push, service worker ou app instalável com lembretes:** custo alto (permissões, agendamento, iOS). Um `.ics` (P2.3) entrega lembretes pelo calendário que o aluno já usa.
- **Upload e armazenamento de arquivos (PDFs, slides):** exige storage, cotas e custo no Supabase. Links resolvem (P2.1).
- **Editor rico de anotações (markdown, blocos):** compete com Notion e Obsidian e perde; um campo de texto basta.
- **Editor visual de currículo e pré-requisitos:** caso raro. Importar JSON resolve (P3.2).
- **Motor configurável de regras de aprovação:** basta `mediaMinima` e `frequenciaMinima` por semestre (dados, não regras).
- **Sincronização bidirecional com Google Calendar ou Moodle:** frágil (OAuth, APIs institucionais).
- **Gamificação, pomodoro, estatísticas de tempo de estudo:** não resolvem uma dor que apareça no código ou nos requisitos.
- **Multiusuário, compartilhamento, turmas:** o produto é pessoal (ADR 0001).
- **Sub-notas por lista** (cada lista com nota própria dentro de "Listas 20%"): [Hipótese] útil para alguns professores, mas complica `calc`. Esperar pedido real.

### Simplificar
- **Remover a ordem manual dentro das colunas do Quadro** (`Entrega.ordem`, ramo de `ordenar`, renumeração em `mover`). Ela causa E1 e, para estudante, a ordem certa é o prazo. Manter o arraste **entre** colunas.
- **Remover ou reaproveitar o código sem uso:** `grupoDe`, `agrupar`, `GRUPOS` e `alternarEntregue` (só os testes usam). Reaproveitar `grupoDe` na tela "Hoje".
- **Período do semestre fora do formulário de aula** (`FormAula.tsx:96`), dentro de "Semestre" (P0.1).
- **Sala opcional** (`semana/domain.ts:143`).
- **Contas novas começam vazias** (ou com o botão "apagar exemplo"), em vez das notas fictícias do wireframe (`docs/LOGIN.md:22`).
- **Atualizar `REQUISITOS.md` e `STATUS.md`**: RF-E1–E3 e RF-G4 estão superados, e as pendências de `STATUS.md:19,26` já foram resolvidas.

### Visões duplas A/B: quais se justificam

| Par | Veredito | Por quê |
|---|---|---|
| **Mapa: Fase × Área** | **Fundir em Fase.** Levar para o painel lateral da visão por fase a frase da trilha (`fraseTrilha`, pura) e um botão "realçar trilha completa" (`relacoes(sel, true)` já existe). Aposentar a visão por área. | O valor exclusivo da visão por área é a trilha transitiva, que é barata de levar. O custo dela é alto: geometria fixa para 54 ids (`mapa/domain.ts:98-107`), o que **bloqueia P1.4 e P3.2**, além de rolagem horizontal no celular e alvos menores (`docs/fronts/mapa.md:23`). |
| **Semana: Grade × Agenda** | **Manter as duas.** | Grade = horário visual (desktop). Agenda = lista do dia (celular), e é a base de "Hoje". |
| **Semana: Semana × Mês** | **Remover a visão Mês da Semana.** | Repete o Calendário de Entregas, e as aulas recorrentes em todos os dias úteis são ruído (`Mes.tsx:28`). Quem quer o mês vai ao Calendário. O minicalendário da Agenda deve ficar clicável para pular de semana. |
| **Entregas: Quadro × Calendário** | **Manter as duas, com as mesmas ações.** | Quadro = estado do trabalho; Calendário = tempo. São perguntas diferentes. Mas o Calendário precisa de "marcar entregue" e "excluir" (hoje faltam, `Calendario.tsx:107-111`). O Quadro precisa recuperar a urgência: ordem por data e um separador "Atrasadas / Esta semana". |
| **Notas: Tabela × Simulador** | **Fundir.** O controle "E se eu tirar X" vai para o cartão Resumo da Tabela. Os cartões com todas as matérias viram o bloco "Desempenho do semestre" na tela "Hoje" (ou no topo de Notas). | Os cartões repetem o resumo; o único ganho próprio é o controle deslizante. Uma visão a menos para manter e explicar. |

---

## 6. Ordem sugerida (para o orquestrador)

1. **P1.1 bugs de regra** (pequenos, locais, sem mudar o contrato) + **P0.2 backup e correção da nuvem**: proteger os dados antes de crescer.
2. **P0.3 tela "Hoje"** (composição do que existe) + fusões de §5 (menos superfície para os passos seguintes).
3. **P0.1 semestres e histórico** (contrato v2 + migração + assistente de encerramento); precisa ficar pronto antes da virada para 2027/1.
4. **P1.2 frequência, P1.3 disciplina, P1.4 optativas, P1.5 CR, P1.6 notas↔datas.**
5. P2 conforme o uso real; P3 só com 2 ou mais semestres de histórico.

*Limites desta auditoria:* não executei o app nem os testes. Os bugs vêm da leitura do código; os itens que dependem de rede ou de regra institucional estão marcados como [Hipótese]. Não avaliei visual, acessibilidade nem desempenho, que ficaram fora do escopo pedido.
