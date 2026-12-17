# Regras de negócio — NEST_ANGULAR

## Como citar

- Use identificadores estáveis **`RN-001`**, **`RN-002`**, … no texto e nos prompts ao agente.
- Em implementações e PRs, referencie a RN-* afetada na descrição ou no checklist.

## Módulo: Folha (pagamento simplificado)

### RN-001 — Unicidade da folha capa por competência

- Para cada **cadastro de funcionário** (`funcionarios`), só pode existir **uma** `folha_capa` por combinação **(ano, mês, tipo de folha)**.
- **Mensagem ao usuário (conflito):** operação rejeitada com detalhe de duplicidade retornado pela API.

### RN-008 — Unidade no cadastro do funcionário

- Cada funcionário tem **campo obrigatório `unidade`** no próprio registro (`funcionarios.unidade`).
- Migrações a partir do modelo anterior: se existisse mais de um vínculo funcionário-unidade histórico, a unidade oficial do cadastro torna-se **`MIN(unidade)` em ordem lexicográfica** (determinístico).
- Cadastros sem vínculo herdaram **`INHUMAS`** na migração (revisar dados se necessário).
- **Endpoints de vínculo** (`POST/PATCH …/vinculos`) foram **removidos**; atualização apenas via **`PATCH …/folha/funcionarios/:id`**.
- **`DELETE …/folha/funcionarios/:id`:** só é permitido quando **não** existir **`folha_capa`** para o funcionário. Caso contrário, a API responde `400` listando cada competência com lançamento (**unidade**, **tipo de folha**, **mês/ano**) para orientar a exclusão das capas em **Lançamento de folha** (RN-016) antes de excluir o cadastro.
- **`GET …/folha/funcionarios/lancamento`:** funcionários **`f.unidade = :unidade`**; com **`ano`** e **`mes`**, apenas quem pode **nova capa** nessa competência (mesmos critérios da RN-011). O flag legado **`filtroCompetenciaMensal`** não altera o resultado quando ano/mês estão informados.

### RN-009 — Contato no cadastro do funcionário

- **`telefone`**, **`endereco`** e **`email`** são **opcionais** (colunas nullable; strings vazias convertidas pelo backend quando aplicável).
- **E-mail:** se preenchido, deve ser válido (**validação na API**).
- **`ativo` na UI:** utilizar **lista de opções** (Sim/Não); o significado de negócio permanece **`boolean`** (ativos aparecem em fluxos já descritos nas RN relacionadas).

### RN-010 — Campos obrigatórios e Pix no cadastro do funcionário

- No **cadastro de funcionário** (`POST/PATCH …/folha/funcionarios`), são **obrigatórios**: **nome**, **data de nascimento**, **unidade** e **data de admissão**. Valores monetários da folha vêm dos **eventos/itens** (capa e eventos fixos), não de campo único no funcionário.
- **`tipoPix`** e **`chavePix`** são **opcionais**. Se um for informado, o outro também deve ser (**coerência** na API e na UI).
- **`tipoPix`** aceita apenas valores estáveis da API: **`CPF`**, **`TELEFONE`**, **`EMAIL`**, **`CHAVE_ALEATORIA`** (enum `TipoChavePixFolha`).
- **`chavePix`:** string (até 200 caracteres na persistência); com **tipo** definido, o backend valida **formato conforme o tipo** (CPF com 11 dígitos; telefone com 10–13 dígitos numéricos; e-mail com formato válido; chave aleatória com **32 caracteres hexadecimais**, aceitando UUID com ou sem hífens após normalização).
- **Conta bancária** (`bancoNumero`, `contaBancaria`, `digitoConta`): na **inclusão** (`POST` / `folha-funcionario:create`) podem ser informados livremente; na **edição** (`PATCH`) exigem **`folha-funcionario:update-conta-bancaria`** (UI desabilita e API rejeita sem a permissão).
- **Integração ERP** (`codigoUsuarioErp`, `codigoFuncionarioErp`, `codigoVendedorErp`, `painelContratoRepresentante`, `painelCodigoRepresentante`): idem — livres na inclusão; na edição exigem **`folha-funcionario:update-integracao-erp`**.
- **Mensagens ao usuário:** erros de validação retornados pela API (400) e feedback por campo na UI do formulário; falta das permissões acima na edição retorna **403**.

### RN-002 — Unicidade de verba na capa

- Na mesma `folha_capa`, **não** pode haver dois `folha_item` com a mesma `folha_verba`.
- **Mensagem ao usuário:** indica que a verba já foi lançada na folha.

### RN-011 — Lançamento: Carregar lista de capas na competência

- Na **tela Lançamento de folha**, o fluxo principal **não usa combo de funcionário**. Mantém-se o **primeiro bloco de filtros**: **unidade** (bloqueada e pré-preenchida quando o usuário tem **`usuario.unidade`** no perfil, alinhado à tela Controle/Vendas), **competência** (navegação mês/ano), **tipo de folha** e o botão **Carregar**.
- **Habilitação do Carregar**: exige **unidade** válida para operação (não usar **«Todas»** onde a API exija unidade), **tipo** escolhido e competência com **abertura registrada** em **`folha_fechamento`** (RN-006). Com lote **aberto**, exige permissão **`folha-lancamento:create`**; com lote **fechado**, exige **`folha-lancamento:read`** (somente visualização e recibo — RN-015).
- **Lista automática:** ao mudar **unidade**, **tipo de folha** ou **competência** (voltar/próximo no mês/ano), após consultar o status (**`GET …/folha/fechamento/status`**), se filtros válidos e abertura registrada, a UI carrega as capas automaticamente: lote **aberto** → **`POST …/folha/capas/carregar-competencia`** (perm. create); lote **fechado** → **`GET …/folha/capas?comDetalhe=true`** (perm. read). Se o lote não estiver registrado, **não** há carga automática.
- **Ao clicar em Carregar** com lote **aberto**, a API retorna **todas** as **`folha_capa`** da tripleta **unidade + competência + tipo** (incluindo capas de funcionários hoje inelegíveis, para exclusão — RN-016) e **cria** capa faltante apenas para cada **funcionário elegível** que ainda não tenha registro (unicidade RN-001). Endpoint canônico: **`POST …/folha/capas/carregar-competencia`**. O caminho **`POST …/folha/capas/carregar-mensal`** permanece como **alias** com o mesmo corpo (legado).
- **Ao clicar em Carregar** com lote **fechado**, a UI chama **`GET …/folha/capas?comDetalhe=true`** (somente leitura; **não** cria capas). Botões de **incluir**, **editar**, **congelar**, **liberar**, **remover** (item) e **Excluir** (capa) ficam **ocultos**; **Recibo** e **Enviar recibo** permanecem disponíveis após expandir uma capa (RN-015).
- Na **primeira criação** de cada `folha_capa`, a API inclui automaticamente os **`folha_item`** previstos nos **eventos fixos** do cadastro do funcionário (**RN-013**), respeitando a unicidade de verba por capa (**RN-002**) e ignorando verbas **inativas**.
- **Elegibilidade para incluir um funcionário nesse processamento** (índice de competência = **ano×12+mês** da competência alvo, idem para datas de admissão/demissão a partir do ISO **YYYY-MM-DD**); validação centralizada em `avaliarElegibilidadeNovaCapaNaCompetencia` / `mensagemErroNovaCapaNaCompetencia` (API ao criar capa):
  - funcionário **ativo**;
  - **`participaFolhaPagamento = true`** (default no cadastro; quando **false**, o funcionário permanece no cadastro e na **produção**, mas **não** entra no Carregar nem em `POST …/folha/capas` para **nova** capa);
  - **mês/ano da data de admissão ≤ mês/ano da competência**;
  - se houver **data de demissão**: **mês/ano da competência ≤ mês/ano da demissão** para **nova** capa (ex.: demissão 30/06/2026 → gera capa em **jun/2026**, **não** em **jul/2026**); competências **posteriores** ao mês/ano da demissão **não** recebem nova capa.
- **`POST …/carregar-competencia`** (lote aberto) retorna **todas** as `folha_capa` já gravadas na tripleta, **inclusive** de funcionários hoje inelegíveis (inativo no cadastro, demissão posterior à competência, capa criada antes de informar demissão, etc.), para permitir **visualização** e **Excluir** capa (RN-016); só **cria** capa faltante para quem atende elegibilidade acima. Resposta inclui **`elegivelCarregarCompetencia`** (`false` nesses casos); alteração/congelamento de itens nessas capas é **bloqueada** na API.
- **`GET …/folha/funcionarios/lancamento`** com **`ano`** e **`mes`** devolve apenas funcionários que atendem **estes mesmos critérios** (útil para integrações e consistência com o carregamento em lote).
- O campo **`folhaMensal`** em **`folha_tipo`** pode permanecer no cadastro como **metadado**; **não** restringe mais o uso de **`carregar-competencia`** na API.
- **`POST …/folha/capas`** com um **`funcionarioId`** segue disponível para **obter ou criar** a capa de **um** funcionário, sujeito às mesmas validações de elegibilidade e de lote (RN-005, RN-006).
- **UI:** após Carregar, exibe-se uma **lista** de capas (funcionário + totais resumidos, **banco/conta/dígito**) com **checkbox** (cabeçalho seleciona todos; clique no checkbox seleciona a linha para o arquivo PagBank). No **rodapé da lista**, exibe-se **quantidade de funcionários** e a **soma** das colunas Receitas, Despesas e Líquido. Com permissão **`folha-funcionario:read`**, botão ao lado do nome abre o **cadastro do funcionário em modal** (`nao-clicavel`); com **`folha-funcionario:update`** permite editar; ao fechar, a lista de capas é **recarregada**. **Clique na linha** abre a folha em **modal** (`nao-clicavel`) com receitas/despesas e ações da capa — **edição** somente com lote aberto; com lote fechado, **somente leitura** e ações de **recibo** (RN-015).
- **Relatórios:** botão **Relatórios** (perm. **`folha-lancamento:read`**, com **tipo** preenchido) abre hub modal (`nao-clicavel`) com **Folha geral**, **Folha por Evento**, **Recibo Geral** e **Prévia PagBank** (RN-018 / RN-017). A **unidade** é a do filtro da tela (RN-018). Não há mais relatório dedicado **Folha por Setor**.

### RN-003 — Exclusão de verba no cadastro

- **Não** é permitido excluir `folha_verba` se existir **qualquer** `folha_item` que a referencie (histórico de uso).
- **Tratamento preferencial:** inativar a verba (`ativo = false`); exclusão física apenas sem uso.
- **Mensagem ao usuário:** orientar a inativar em vez de excluir.
- Campo **`ehComissao`** (boolean, default **false**): marca receita usada como **comissão** nos relatórios (RN-018). Em **`tipoMovimento = DESPESA`**, a API e a UI **forçam `false`**.

### RN-004 — Exclusão de item na folha do funcionário

- É permitido **excluir** `folha_item` (remover o evento da capa), desde que o **lote** da competência esteja **aberto** (RN-006) e a **capa não esteja congelada** (RN-012).

### RN-016 — Exclusão da folha capa (funcionário na competência)

- É permitido **excluir** a **`folha_capa`** inteira (e todos os **`folha_item`** vinculados) somente com o **lote aberto** (RN-006) e a capa **não congelada** (RN-012).
- Endpoint canônico: **`DELETE …/folha/capas/:id`** (query **`unidade`** obrigatória). Permissão: **`folha-lancamento:delete-capa`**. Capa congelada retorna erro orientando a **Liberar** antes.
- **UI (Lançamento de folha):** botão **Excluir** (vermelho), **acima** de **Recibo**, visível com capa expandida, lote **aberto**, capa **não congelada** e permissão; confirmação em modal antes de chamar a API.

### RN-005 — Demissão e novas competências

- Se o funcionário possui **data de demissão**, **não** é permitido criar **nova** `folha_capa` cuja competência (índice ano×12+mês) seja **maior** que o índice do **mês/ano da demissão** (o **mês da demissão** ainda pode receber **nova** capa; competências **posteriores**, não).
- Funcionário **sem** data de demissão segue a regra de admissão e ativo conforme RN-011 nas operações de **nova** capa.
- Capas **já existentes** em competências posteriores à demissão (dados legados) podem permanecer **consultáveis** conforme política de leitura; **novas** criações seguem o critério acima.
- **Listagem de funcionários para lançamento (`GET …/lancamento`):** com **ano** e **mês**, retorna apenas quem atende RN-011 (incluindo este critério de demissão).

### RN-006 — Abertura, controle de competências e fechamento do lote

- O registro de abertura usa **`POST …/folha/fechamento/abertura`** (**permissão `folha-fechamento:registrar-abertura`**).
- Sem **linha em `folha_fechamento`** para aquela quadrupla, os lançamentos (`folha_capa` / `folha_item`) **não podem ser criados nem alterados** — a UI orienta usar **Controle das competências** antes do **Lançamento de folha**.
- **`GET …/folha/fechamento/status`** expõe se a competência está **registrada** (`registrada`), **fechada** (`fechado`) e dados de auditoria quando aplicável.
- **`GET …/folha/fechamento/competencias-registradas`:** **`ano`** obrigatório; **`unidade`**, **`mes`** e **`folhaTipoId`** opcionais; retorna competências **já em `folha_fechamento`**, incluindo **`abertaEm`** (data e hora da abertura vigente na API: primeira abertura ou instante da última **`reabrir`**). Omitindo **`unidade`**, o escopo depende do vínculo de unidade do usuário (**sem vínculo** lista **todas** as unidades; com vínculo a uma única unidade atua só nela — não monta grade cartesiana mês×tipo).
- **`POST …/folha/fechamento/fechar`** fecha o lote da competência (**`folha-fechamento:fechar`**). **`POST …/folha/fechamento/reabrir`** volta **`fechado = false`**, limpa `fechadoEm` / `fechadoPor` (**`folha-fechamento:reabrir`**).
- Com lote **fechado** (`fechado = true`), **não** é permitido criar, alterar ou excluir `folha_capa` nem `folha_item` daquele lote.
- **Mensagens ao usuário:** orientação para registrar abertura; erro se lote fechado ao editar; confirmação em modal ao fechar ou reabrir lote na tela de controle.
- Competências já existentes em `folha_capa` antes desta regra recebem linha **`folha_fechamento`** com `fechado = false` na migração de backfill, preservando cenários já em uso.

### RN-012 — Congelamento por capa (folha do funcionário)

- Além do **fechamento do lote** (RN-006), pode-se **congelar** uma **`folha_capa`** específica: flag `congelada` na capa, com auditoria opcional (`congeladaEm`, `congeladaPor`).
- Enquanto a capa estiver **congelada** e desde que o lote permaneça **aberto** na API (RN-006), **não** é permitido incluir, alterar ou excluir **`folha_item`** dessa capa nem excluir a **`folha_capa`** (RN-016). O cadastro do funcionário (`PATCH …/folha/funcionarios/:id`) **pode** ser alterado independentemente de capas congeladas.
- **Congelar** exige permissão **`folha-lancamento:congelar-capa`**; **liberar** exige **`folha-lancamento:liberar-capa`**. Endpoints canônicos: **`POST …/folha/capas/:id/congelar`** e **`POST …/folha/capas/:id/liberar`** (query **`unidade`** obrigatória, alinhada às demais rotas de capa).
- Com lote **fechado**, permanece vedada qualquer alteração de lançamentos (RN-006); **congelar/liberar** também exige lote **aberto** na API.
- **UI (Lançamento de folha):** exibe o estado congelado, botão **Congelar** ou **Liberar** conforme permissões e desabilita inclusão/edição/exclusão de eventos e o botão **Excluir** (capa) na capa congelada.

### RN-013 — Eventos fixos do funcionário

- O cadastro do funcionário (**`POST` / `PATCH …/folha/funcionarios`**) pode enviar opcionalmente **`eventosFixos`**: lista de objetos **`folhaVerbaId`**, **`quantidade`** (referência, &gt; 0; padrão 1 na API quando omitida) e **`valor`**. Os dados ficam na tabela **`folha_funcionario_evento_fixo`**, **uma linha por verba** por funcionário (única combinação funcionário + verba).
- Campo **`participaFolhaPagamento`** (default **true**): quando **false**, não gera **nova** capa via RN-011; **não** impede configuração de etapas de produção (**RN-PCP-003**).
- Em **`PATCH`**, se **`eventosFixos`** vier no JSON, substitui **todo** o conjunto (**lista vazia** remove todos os eventos fixos). Se **`eventosFixos`** não for enviada, os eventos fixos **permanecem** como estão.
- Somente **`folha_verba` ativa** aceita inclusão/atualização na lista (`400` caso contrário).
- Ao **criar pela primeira vez** a **`folha_capa`** (fluxo **`obterOuCriar`** — inclusive **`carregar-competencia`**), a replicação para **`folha_item`** usa **valor e quantidade** salvos nos eventos fixos; não cria segunda linha se já existir item da mesma verba na capa; **verbas inativas** cadastradas no fixo antes de inativação são **ignoradas** na cópia.
- **Alterar** eventos fixos **não altera retroaticamente** capas já criadas nas competências anteriores; só **novas** capas ganham esse autopreenchimento.
- **UI:** tela Novo / Editar funcionário exibe container **Eventos fixos (folha)** com pelo menos uma linha vazia no cadastro novo para já permitir inclusão antes do primeiro salvar.

### RN-007 — Permissões e unidade

- Acesso aos dados da folha considera **usuário com vínculo a uma única unidade** — **`usuario.unidade`** quando preenchido; se estiver **vazio**/nulo mas houver **`vendedor` vinculado**, usa-se **`usuario.vendedor.unidade`** como escopo único — (apenas registros dessa unidade) ou **usuário sem esses vínculos**, que também pode informar/atuar em **qualquer** unidade mediante as permissões de folha (**não** exige vínculo na entidade usuário neste caso).
- Na tela **Controle das competências**, o filtro de unidade segue o mesmo critério da lista de **Vendas**: fica **fixo e bloqueado** somente quando **`usuario.unidade`** existe e não é string vazia; perfis sem essa coluna preenchida mantêm o seletor liberado (incluindo opção “Todas”), alinhado ao comportamento da API para o escopo efetivo de quem tem só `vendedor.unidade`.
- **`GET …/folha/funcionarios` (lista paginada):** query **`unidade`** opcional — omitir lista **todas** as unidades do escopo (RN-007); com **`todos=true`** retorna lista completa (impressão); **`comEventosFixos=true`** inclui eventos fixos.
- **`POST …/folha/capas`:** aceita **`funcionarioId`**; a unidade do body deve **coincidir** com `funcionarios.unidade` desse funcionário (e com o escopo do usuário).
- Permissões do épico (atribuir via perfil): `folha-funcionario:create|read|update|delete|update-conta-bancaria|update-integracao-erp`; `folha-cargo:create|read|update|delete|audit`; `folha-setor:create|read|update|delete|audit`; `folha-verba:create|read|update|delete|audit`; `folha-tipo:create|read|update|delete`; `folha-lancamento:create|read|update|delete|delete-capa|congelar-capa|liberar-capa|enviar-recibo-whatsapp|gerar-arquivo-pagamento`; `folha-fechamento:read`; `folha-fechamento:registrar-abertura`; `folha-fechamento:fechar`; `folha-fechamento:reabrir`; `folha-fechamento:enviar-recibos-whatsapp`. Leituras auxiliares (ex.: listar tipos/verbas/cargos/setores/lista para lançamento) combinam permissões definidas na API.

### RN-008 — Usuário com múltiplos perfis

- Cada usuário pode ter **um ou mais perfis** (`usuarios_perfis`); cadastro/edição exige **`perfilIds`** com ao menos um UUID válido.
- **Permissões efetivas** = **união** das permissões de todos os perfis vinculados (OR). Cada ação exige a permissão explícita correspondente — não há bypass global.
- **`usuario.unidade`** e **`vendedor`** continuam no cadastro do usuário (não vêm do perfil).
- **API:** create/update de usuário usam `perfilIds[]`; login e `/auth/profile` retornam `perfis` e `permissions` (lista unificada).
- **Lista de perfis:** vincular/desvincular usuários ao perfil via `POST /perfil/:id/vincular-usuarios` (`perfil:assign_users`) e `POST /perfil/:id/desvincular-usuarios` (`perfil:unassign_users`); vincular é **adição** idempotente; desvincular remove **somente** aquele perfil; após desvincular o usuário deve manter **≥ 1** perfil — senão API `400`: `O usuário "{nome}" deve permanecer com ao menos um perfil`.
- **Permissões novas** entram no catálogo (enum); atribuição ao perfil ADMIN é **manual** na tela de Perfis (sem migration automática).
- **Mensagem ao usuário:** «Um ou mais perfis informados não foram encontrados»; «perfilIds deve ter ao menos um perfil».

### RN-PERM — Checagem de permissões na API

- **`GET /auditoria`** e **`GET /auditoria/:id`:** exigem **`audit:view`**. A listagem **não** devolve `dadosAnteriores`/`dadosNovos` (carregados só no detalhe).
- **`GET /auditoria?search=`:** busca parcial e **sem acento** em descrição, IP, nome do usuário e `entidadeId`. Com **3+ caracteres** também varre o JSON de **`dadosAnteriores`** e **`dadosNovos`** (ex.: `19756`, `Goiania`/`Goiânia`).
- **`GET /auditoria/entity/:entidade/:id`:** exige permissão **`*:audit`** da entidade correspondente (ou **`folha-lancamento:read`** / **`audit:view`** para `folha_item`).
- Leituras de **vendas** (`GET /vendas`, `GET /vendas/:id`, `GET /vendas/acompanhar`): **`valorCompra`** retorna **null** sem **`venda:view-valor-compra`**.
- Permissões **removidas** do catálogo por não possuírem tela/API: `reports:view`, `reports:export`, `system:config`, `system:logs`, **`admin:full`**, **`audit:manage`** (desfazer alterações na auditoria).

### RN-014 — Atalhos da tela inicial (home)

- Preferência persistida em **`usuarios.atalhos_home`** (JSON array de IDs), até **10** itens, ordem definida pelo usuário.
- IDs válidos são os do catálogo do sistema (ex.: `vendas`, `folha-lancamentos`); a API descarta IDs desconhecidos ou duplicados.
- **Novos menus:** ao adicionar atalho no frontend (`home-shortcuts.registry.ts`), incluir o **mesmo id** em `backend/src/common/constants/home-shortcut-ids.ts` — ver checklist em `docs/GUIA_OPERACAO_AGENTE.md`.
- **`null`** no banco = usuário ainda não personalizou → frontend usa atalhos **padrão** filtrados por permissão.
- **`PATCH /users/:id/atalhos-home`:** apenas o **próprio usuário** pode alterar seus atalhos (JWT).
- Na exibição, só aparecem atalhos para rotas que o usuário **pode acessar** (união de permissões dos perfis, RN-008).
- Login/refresh retornam `atalhosHome` no objeto do usuário.
- A home é um **dashboard**: coluna de atalhos (largura estável ~300–400px) e coluna de **widgets de indicador** (restante). Widgets **não** entram em `atalhos_home` nem contam no limite de 10.
- Permissões de widgets ficam no módulo de Perfis **Tela inicial → Home — Cards** (catálogo; atribuição **manual**). Cada widget usa a própria permissão; ordem fixa no host (ex.: Meu desempenho → resumo da unidade).
- Widgets comerciais: **Meu desempenho** (`comercial-acompanhamento:home`), **resumo da unidade** (`comercial-acompanhamento:home-unidade`) — ver RN-COM-004 — e **análise comercial** (`comercial-analise:home`) — ver RN-COM-009. Enquanto qualquer widget carrega ou atualiza, a tela inicial exibe **modal de status bloqueante** (overlay) até concluir.

### RN-015 — Envio de recibo de pagamento por WhatsApp (folha)

> Especificação completa: **`docs/WHATSAPP_RECIBO_FOLHA.md`**.

- Envio permitido **somente** com **lote fechado** para a competência (unidade + ano + mês + tipo de folha) — alinhado à **RN-006**.
- **Individual:** uma `folha_capa` (tela Lançamento de folha); **em massa:** todas as capas da linha em Controle (unidade + competência + tipo), lote **FECHADA**.
- Mensagem: **um template utilitário** com cabeçalho **Imagem** (PNG do recibo) e corpo com nome, saudação e contato de dúvidas (4 variáveis). No cabeçalho do recibo (impressão e PNG), a linha de referência usa a **descrição do tipo de folha** da capa (ex.: `Folha Mensal referente a …` / `Folha 13 Salário referente a …`), **não** o texto fixo “mensal”.
- Exige `funcionario.telefone` normalizado (E.164). Cadastro: **`naoReceberReciboWhatsapp`** (padrão `false`); quando `true`, **individual** e **em massa** não enviam (LGPD/opt-out).
- Permissões: **`folha-lancamento:enviar-recibo-whatsapp`** (botão **Enviar recibo** no Lançamento, individual); **`folha-fechamento:enviar-recibos-whatsapp`** (botão **Enviar recibos** no Controle, em massa).
- Cada tentativa gera **auditoria** (usuário, capa, sucesso/erro, telefone mascarado, **wamid** quando enviado).
- Registro correlacionado em **`whatsapp_mensagem`** (outbound template) para thread de atendimento.

### RN-017 — Arquivo de pagamento PagBank (XLSX)

- Geração do arquivo **somente** com **lote fechado** (unidade + ano + mês + tipo de folha) — alinhado à **RN-006**.
- Formato atual: **XLSX** no layout do modelo PagBank Folha de Pagamento **v2.0** (CNAB240 fica para etapa futura).
- Cadastro do funcionário: **`bancoNumero`**, **`contaBancaria`**, **`digitoConta`** (abaixo do Pix); obrigatórios na geração para cada linha incluída. Nome no arquivo é sanitizado (apenas letras/espaços); CPF só dígitos; valor = **líquido** da capa (receitas − despesas).
- **UI (Lançamento):** checkbox por funcionário + “selecionar todos” no cabeçalho; colunas **banco/conta/dígito** na grade; botão **Arquivo PagBank** exige permissão **`folha-lancamento:gerar-arquivo-pagamento`**, lote fechado e ao menos um selecionado.
- **Avisos em modal:** funcionários selecionados **sem conta completa** (banco/conta/dígito) e/ou com **líquido ≤ 0** (e sem CPF) são listados; se houver válidos, o usuário pode **Gerar apenas válidos**; se nenhum válido, apenas **Fechar**.
- **Prévia PagBank** (hub **Relatórios**, RN-018): modal com modo **Mostrar todos** ou **Somente alertas**, e opção **Não mostrar líquido nos alertas**; usa a unidade da tela; imprime conferência das capas com seções **Entram no PagBank** / **Não entram** (ou só alertas), pelos critérios de validade (banco/conta/dígito, CPF e líquido &gt; 0). Não gera o arquivo XLSX.
- **API:** `POST …/folha/capas/gerar-arquivo-pagamento` com `{ unidade, capaIds[] }`; responde o arquivo binário; rejeita se o lote não estiver fechado ou se algum `capaId` enviado for inválido para o arquivo.

### RN-018 — Relatórios da competência (hub no Lançamento)

- **Hub Relatórios** (modal `nao-clicavel`): **Folha geral**, **Folha por Evento**, **Recibo Geral**, **Prévia PagBank**. Exige **tipo de folha** e permissão de leitura do lançamento.
- **Unidade do relatório:** a mesma do **filtro da tela** de lançamento (fixa se `usuario.unidade` estiver preenchida; senão a escolhida no combo, inclusive **Todas**). Com **Todas**, a UI consulta cada unidade acessível (se o usuário tiver vínculo de unidade/`vendedor.unidade`, só essa) e a **Unidade** é a **quebra master**: cada unidade é uma **página completa** com **logo**, cabeçalho (unidade + competência + tipo) e **rodapé** (data/hora + usuário), no mesmo padrão dos demais relatórios. Unidades sem folha ainda aparecem. Não há seletor de unidade nos modais de emissão.
- **Folha geral:** modal com **formato** (**analítico** / **sintético**), **Ver eventos** (só analítico) e quebras **Setor → Comissão**.
- **Quebra Comissão:** receitas com **`folha_verba.ehComissao = true`** formam o bloco/coluna **Comissão**; demais receitas e **todas** as despesas formam **Não comissão** (despesas abatem **somente** o líquido de não comissão). Líquido total = comissão + (receitas não comissão − despesas).
- **Folha por Evento** e **Recibo Geral:** usam a unidade da tela (quebra master quando Todas). **Prévia PagBank:** **todos** ou **somente alertas** (+ ocultar líquido nos alertas). **Folha por Setor** como relatório separado foi **removida**.

### RN-016 — Atendimento WhatsApp (webhook + inbox)

> Especificação completa: **`docs/WHATSAPP_WEBHOOK.md`**.

- **Canal:** respostas ao **número da API** (Cloud API); webhook Meta (`GET`/`POST` `/api/whatsapp/webhook`).
- **Autenticação webhook:** verify token (GET) + assinatura HMAC `X-Hub-Signature-256` (POST); sem JWT.
- **Persistência:** conversas (`whatsapp_conversa`) e mensagens (`whatsapp_mensagem`); idempotência por **wamid** único.
- **Identificação:** match `from` ↔ `funcionario.telefone` (E.164); sem match ⇒ **não identificado**.
- **Escopo inbox (RN-007):** usuário com unidade vê conversas **identificadas** da unidade + **todas não identificadas** (fila global); **sem vínculo de unidade** vê todas as identificadas.
- **Permissões:** `folha-whatsapp:read` (inbox/thread/marcar lida/baixar mídia); `folha-whatsapp:reply` (enviar texto e anexos); `reply` exige `read`.
- **Resposta manual:** somente na **janela 24h** após última mensagem **inbound** do funcionário; backend e UI bloqueiam fora da janela.
- **Mídia (janela 24h):** envio e recebimento de **imagem** (JPEG/PNG), **áudio** (gravação no navegador, conversão automática no servidor) e **documento** (PDF, DOCX, XLSX); limite **16 MB** por arquivo; binário em **`whatsapp_mensagem.arquivoConteudo`** (bytea) com retenção configurável (`WHATSAPP_MEDIA_RETENCAO_DIAS`, padrão 30 dias) e purge diário; metadados da mensagem permanecem após expiração.
- **MVP:** sem auto-resposta, sem template lembrete, sem IA.
- **Envio recibo (RN-015):** grava **wamid** na auditoria e mensagem outbound para correlacionar status (`delivered`/`read`/`failed`).

### RN-ORC-001 — Orçamentos (listagem)

- Tela **`/orcamentos`** lista orçamentos **aprovados**, **convertidos** e/ou **rejeitados**, conforme permissões e filtro de tipo.
- Rota legada **`/orcamentos/rejeitados`** redireciona para **`/orcamentos`**.
- API: **`GET /orcamentos`** com `status=APROVADO|CONVERTIDO|REJEITADO|TODOS` (padrão conforme permissões do usuário). **`APROVADO`** na query retorna **`APROVADO` + `CONVERTIDO`**.
- Escopo por unidade conforme **RN-007** (`usuario.unidade`; usuário **sem vínculo** vê todas; filtro de unidade na query respeita o escopo).
- Com unidade vinculada, o filtro é aplicado automaticamente, o campo fica desabilitado e a unidade aparece nos chips de filtros aplicados (como na lista de vendas).
- **Filtro padrão de data** ao abrir a tela: **segunda-feira** → orçamentos com `dataOrcamento` **maior que** D-2; **demais dias** → **maior que** D-1 (data local do navegador).
- Usuário com **ambas** permissões de leitura vê abas/filtro **Todos | Aprovados | Convertidos | Rejeitados**; só **`orcamento-aprovado:read`** vê **Aprovados | Convertidos**; só rejeitado, tipo fixo em rejeitados.
- **Convertido** usa a mesma permissão de aprovados (**`orcamento-aprovado:read`**). Em KPIs/% aprovação, convertidos **contam como aprovados**. Rejeitados de visitação/comercial continuam só `status = REJEITADO`.
- Permissões de leitura: **`orcamento-rejeitado:read`** (rejeitados) e **`orcamento-aprovado:read`** (aprovados e convertidos).
- Coluna **Valor** e totais monetários na listagem/relatório exigem **`orcamento:view-valores`** — a API mascara `precoCobrado`, `precoVenda` e `descontoFormula` (zero) quando o usuário não possui a permissão.
- **Filtro por valor** (opcional, independente): query params **`valorMaiorIgual`** (`precoVenda >=`) e **`valorMenorIgual`** (`precoVenda <=`); campos vazios = sem filtro; podem ser combinados em faixa. Valores devem ser **>= 0**; se ambos forem informados e `valorMaiorIgual > valorMenorIgual`, a API retorna erro de negócio. Exige **`orcamento:view-valores`** (UI não exibe os campos sem a permissão; API retorna **403** se os params forem enviados sem ela). Os mesmos filtros aplicam-se à impressão/exportação da listagem.
- **Filtro de motivo registrado** (rejeitados): multi-seleção com checkboxes (**Sem motivo** + motivos ativos). Query: **`motivoRejeicaoIds`** (UUIDs) e, se “Sem motivo” estiver marcado, **`comMotivo=false`** (OR: id nos selecionados **ou** sem motivo). Vazio = todos.
- Impressão e **exportação Excel** da listagem filtrada exigem **`orcamento:print`** — requisições com query **`relatorio=true`** em **`GET /orcamentos`** retornam **403** sem essa permissão.

### RN-ORC-002 — Registro de motivo em rejeitados

- Orçamento rejeitado pode receber **um motivo** (`motivoRejeicaoId`, FK para cadastro global) e **observação** opcional (`observacaoRejeicao`, texto).
- Registro em lote via **`PATCH /orcamentos/rejeitados/em-massa`** com `{ ids[], motivoRejeicaoId, observacaoRejeicao? }`.
- Motivo deve estar **ativo** no cadastro; motivo é **obrigatório** no registro.
- Permissão: **`orcamento-rejeitado:update`**.
- UI destaca linhas **sem motivo** vs **com motivo** (cores distintas em tema claro e escuro) — apenas na visualização de rejeitados.

### RN-ORC-003 — Motivos de rejeição (cadastro global)

- CRUD em **`/orcamentos/motivos-rejeicao`**; campos: `descricao`, `ativo` (padrão `true`).
- Motivos são **globais** (não por unidade).
- Exclusão bloqueada se o motivo já estiver vinculado a orçamentos — usar inativação.
- Permissões: **`orcamento-motivo:create|read|update|delete`**.

### RN-ORC-004 — Sincronização, motivo de rejeição e status Convertido

- O ERP só envia **`APROVADO` | `REJEITADO`** (`QTAPROV`). O status local **`CONVERTIDO`** é derivado na sync:
  - Já era **`CONVERTIDO`** e o ERP manda aprovado → permanece **`CONVERTIDO`** (mesmo se `dataOrcamento` = hoje).
  - Já era **`REJEITADO`** e o ERP manda aprovado → **`CONVERTIDO`** somente se **`dataOrcamento` for menor que a data de hoje** (America/Sao_Paulo), ou seja, pelo menos **1 dia** anterior. Se `dataOrcamento` for **hoje**, grava **`APROVADO`** (flip no mesmo dia não conta como convertido).
  - Já era **`APROVADO`** e permanece aprovado no ERP → **`APROVADO`**.
  - Sem backfill: só a partir da implantação / desta regra de data.
- Ida e volta: **`CONVERTIDO` → `REJEITADO` → aprovado no ERP** → permanece **`CONVERTIDO`**.
- Na sincronização incremental (`processarOrcamento`), o upsert **preserva** `motivoRejeicaoId` e `observacaoRejeicao` em **`REJEITADO`** e **`CONVERTIDO`** (histórico da conversão; **não** limpar ao converter). No caminho que vira **`APROVADO`**, limpa motivo/obs.
- **Princípios ativos:** `orcamentos.principiosAtivos` (texto, nulo). O agente agrega, por fórmula (`cdfil + nrorc + serieo`), os componentes `FC15110` com **`TPCMP = 'C'`** (domínio do ERP; `'A'` não existe nessa tabela), nome preferencial `FC15110.DESCR` com fallback `FC03000` (`descr` / `descrprd`), em subquery escalar no `SELECT` (`LIST DISTINCT`, separados por vírgula, até 4000 caracteres). Match de série por **`TRIM` textual** (há `SERIEO` letra; `CAST … INTEGER` gera -413 e aborta a sync). `FROM`, `JOIN` e `WHERE` da fórmula não mudam — uma linha de `FC15100` continua um orçamento. Vale para a sync geral, o botão **Atualizar orçamentos** e a busca por período (`POST /sincronizacao/orcamentos/importar`). Orçamento já gravado só recebe o texto quando entrar de novo num desses fluxos.
- **Rejeição / “exclusão de fórmula” no orçamento (FC15100 permanece):** o ERP atualiza **`QTAPROV = 0`** (status **REJEITADO**) e **`dtmodificacao`**. A sync incremental já reflete isso no PostgreSQL. Validado (ex.: req. **97875**, fórmula **9**, filial **2**).
- **Exclusão física do orçamento no ERP:** ver **RN-ORC-008** (purge via `FC01M20` / módulo **ORCAMENTO**).

### RN-ORC-008 — Exclusão física de orçamento no ERP (sync e importação)

- **Contexto:** o ERP pode **apagar** o orçamento de `FC15100`/`FC15000` (ex.: Uberaba **19836-0**, auditoria `EXCLUSAO` / `ORCAMENTO`). O upsert incremental **não** remove a linha fantasma no PostgreSQL.
- **Auditoria oficial:** `FC01M20`, `CLASSIFICACAO = EXCLUSAO`, `MODULO = ORCAMENTO`, evento contendo `ORCAMENTO: {cdfil}-{nrorc}-{serieo}` (ex.: `2-19836-0`).
- **Agente:** `POST /api/v1/orcamentos/exclusoes` com `unit`, `start`, `end`; confirma exclusão só se **não** existir linha em `FC15100`.
- **Backend — sync automática:** antes do upsert incremental, janela **watermark − 90 dias → hoje (America/Sao_Paulo)** → `DELETE` físico em `orcamentos` por `unidade + cdfil + nrorc + série`.
- **Backend — importação manual por período:** mesma consulta de exclusões no intervalo `dataInicio`..`dataFim` **antes** do upsert; resposta inclui `removidos`.
- **Persistência local:** remoção física (sem histórico de exclusão no PG); rastreio permanece no ERP (`FC01M20`).

### RN-ORC-005 — Atualização manual de orçamentos (listagem)

- Botão **Atualizar orçamentos** na listagem de orçamentos dispara **`POST /sincronizacao/orcamentos`** (somente orçamentos, não clientes/prescritores).
- Permissão: **`orcamento-rejeitado:sync`**.
- Usuário **com unidade** no cadastro: sincroniza apenas o agente mapeado à unidade, usando `ultimaModificacaoOrcamento` da configuração correspondente.
- Usuário **sem unidade**: sincroniza **todas** as configurações ativas com watermark de orçamentos configurado.
- Enquanto houver sync em andamento (`isRunning`), novas requisições retornam **409**; a UI exibe progresso via **`GET /sincronizacao/progresso`**.
- Ao concluir, o watermark `ultimaModificacaoOrcamento` é atualizado na configuração de sincronização.

### RN-ORC-007 — Importação manual de orçamentos por período (Configuração)

- Endpoint: **`POST /sincronizacao/orcamentos/importar`** com `unidade`, `dataInicio`, `dataFim`.
- Agente: **`POST /api/v1/orcamentos/periodo`** filtrando `dtentr` (data do orçamento) no intervalo.
- Antes do upsert, aplica exclusões do período (**RN-ORC-008**).
- Upsert idempotente via `processarOrcamento`; **não** altera `ultimaModificacaoOrcamento`.
- Disparo pela aba **Configuração → Importação** (modal *Buscar orçamentos por período*).
- Permissão: **`configuracao:access`**.

### RN-ORC-009 — Imagem do orçamento para o cliente

- Tela **`/orcamentos/gerar-imagem`** (menu **Orçamentos → Gerar Imagem**). Permissão **`orcamento-imagem:gerar`**. Alterar o PNG de topo e o de rodapé exige **`orcamento-imagem:update`**. As duas ficam no grupo de perfil **Orçamentos — Imagem**, separado da listagem. Entram só no catálogo; atribuição é **manual** em Perfis.
- Unidade obrigatória. Escopo igual à listagem de orçamentos: `usuario.unidade` e, se vazia, `vendedor.unidade`. Com vínculo, o campo fica travado. Sem vínculo, o usuário escolhe a unidade. A API recusa unidade fora do escopo.
- Número do orçamento (`nrorc`) obrigatório. Fórmula (`serieo`) opcional: preenchida, a imagem leva só essa série; vazia, uma imagem com todas as séries ainda existentes em `FC15100` (inclusive `QTAPROV = 0`).
- Dias de validade: inteiro de 1 a 365, digitado na tela. O rodapé usa a data de hoje em `America/Sao_Paulo`: `Orçamento gerado em: DD/MM/YYYY - Válido por N dias`. `FC15100.DTVAL` não entra.
- A composição é lida na hora no agente da unidade (`POST /api/v1/orcamentos/composicao`), sem gravar fórmula ou componente em `orcamentos`. **Gerar texto** mostra essas linhas num editor. Antes de **Gerar imagem** o texto pode ser alterado, com negrito e sublinhado. O PNG usa o texto editado, sem nova consulta. Alterar unidade, número, fórmula ou dias de validade limpa o texto e a imagem.
- Paciente: `FC15000.NOMEPA`. Número impresso: somente o `nrorc`, sem o código da filial. Valor da fórmula: `FC15100.PRCOBR`. Desconto: soma de `FC15100.VRDSC` das fórmulas incluídas. Total: subtotal − desconto. Valores monetários no texto/PNG usam vírgula decimal (`R$ 110,80`).
- Ativos: `FC15110` com `TPCMP = 'C'`, `INDELICMP <> 'S'`, `INDQSP <> 'S'` e `INDVEICULO <> 'S'`, ordem `ITEMID`. Nome: `DESCR`, senão `FC03000.DESCR`, senão `DESCRPRD`. Linha: `DESCR - QUANT UNIDA`. A **QUANT** preserva até 4 casas decimais (sem forçar 1 casa: `0,75` não vira `0,8`); zeros à direita são removidos.
- Embalagem usa `QTFOR`. Se `UNICONT` começa com `CAP`, ou `UNIVOL` é `CAP` ou `CPS`, e `QTCONT > 0`: `Quant: {VOLUME} doses ({QTCONT} cap/dose) = {VOLUME × QTCONT} caps`. Se `UNIVOL` é `CAP` ou `CPS` e `QTCONT` é 0: `Quant: {VOLUME} caps`. Nos demais casos: `Quant: {VOLUME} {UNIVOL}`.
- Topo e rodapé ficam em `orcamento_imagem_unidade`, um PNG por unidade e tipo (`TOPO`, `RODAPE`), `bytea`. Quem tem `orcamento-imagem:update` abre as prévias num modal, em coluna (topo e depois rodapé), pelo botão na linha dos filtros. Quem só gera não vê esse botão; a geração continua usando as faixas gravadas. Sem as duas faixas, a geração não segue.
- **Gerar imagem** abre um PNG único num modal, largura 800 px, sem escala 2×, tipografia da versão nítida. O modal tem **Baixar PNG** e **Copiar imagem**. A imagem não fica salva no banco. O modal fecha no X ou em Fechar.
- `GET /orcamentos/imagem-faixa` exige `orcamento-imagem:gerar`. `PUT /orcamentos/imagem-faixa` exige `orcamento-imagem:update`. `POST /orcamentos/imagem` exige `orcamento-imagem:gerar`. O mascaramento de `orcamento:view-valores` não se aplica.

---

### RN-ORC-006 — Painel de indicadores (dashboard)

- Tela **`/orcamentos/dashboard`** consolida KPIs e gráficos analíticos sobre **todos** os orçamentos (`APROVADO`, `CONVERTIDO` e `REJEITADO`), respeitando filtros globais.
- **Aprovados** (KPI e colunas de performance) e **Taxa / % Aprovação** = `APROVADO` + `CONVERTIDO`. Card e coluna **Convertidos** = somente `CONVERTIDO` (detalhe dentro dos aprovados).
- Labels de UI: **Taxa de aprovação** / **% Aprovação** (não “conversão”, para não confundir com Convertidos).
- Permissão exclusiva: **`orcamento-dashboard:read`** (independente de `orcamento-rejeitado:read`).
- Visualização de valores monetários no painel exige a permissão **`orcamento-dashboard:view-valores`**.
- Sem a permissão de valores, o painel deve exibir apenas **quantidades** e **percentuais**, ocultando campos monetários.
- Escopo por unidade conforme **RN-007** (usuário com unidade vê apenas a própria; **sem vínculo** vê todas).
- Métrica monetária: **`precoVenda`**. Eixo temporal: **`dataOrcamento`** (`YYYY-MM-DD`).
- Agrupamento de vendedor e médico: **por nome** (`nomeVendedor`, `nomeMedico`).
- Rejeitados sem `motivoRejeicaoId` classificam-se como **`Sem motivo`** na análise de perdas (Pareto).
- Endpoint consolidado: **`GET /orcamentos/dashboard/indicadores`**; opções de filtro: **`GET /orcamentos/dashboard/opcoes-filtro`**.

### RN-VND-001 — Fechamento vs status da venda

- **`dataFechamento`** registra o **pagamento do fechamento** (lado compra/origem: `valorCompra`, `valorPago`). Não altera o `status` da venda.
- **`status`** (`REGISTRADO`, `PAGO_PARCIAL`, `PAGO`) reflete o **pagamento recebido do cliente**, calculado pelas **baixas**.
- Fechar venda: **`POST …/vendas/fechamento-massa`** (perm. **`venda:fechar`**). Cancelar fechamento: **`POST …/vendas/cancelamento-massa`** (perm. **`venda:cancelar-fechamento`**).

### RN-VND-002 — Edição de venda com fechamento registrado

- Com **`dataFechamento`** preenchido, **`PATCH …/vendas/:id`** aceita **somente** o campo **`observacao`**.
- Demais campos (protocolo, cliente, valores, status, `dataFechamento`, etc.) retornam **400** com mensagem funcional informando a data do fechamento.
- A UI (`venda-modal`) exibe aviso, desabilita os demais campos e envia apenas `observacao`.
- **Cancelar fechamento** restaura a edição completa da venda.

### RN-VND-003 — Baixas em venda fechada

- **Baixa individual** (criar, editar, excluir): mantém as validações atuais; **não** bloqueia por `dataFechamento`.
- Após baixa individual, o **status** da venda é recalculado pelas baixas (`updateVendaStatusBasedOnBaixas`), **sem** passar pelo `PATCH` restrito da RN-VND-002.
- **Baixa em massa** (`processarBaixasEmMassa`): continua **bloqueada** para vendas com fechamento registrado.
- **Atualizar valor compra em massa**: continua **bloqueada** para vendas com fechamento registrado.

### RN-VND-004 — Data da baixa (fechamento de caixa)

- Criar, editar ou excluir baixa exige **`dataBaixa` posterior** ao último fechamento de caixa confirmado da unidade (`status = CONFIRMADO`). Se não houver fechamento confirmado, esta regra não bloqueia.
- Validação aplicada em: `POST /baixas`, `PATCH /baixas/:id`, `DELETE /baixas/:id` e `POST /baixas/processar-em-massa`.
- Em violação: **409** com mensagem informando a data do último fechamento da unidade.
- A sequência por data da última baixa da unidade **não** é mais aplicada; o controle de período fechado fica somente no caixa.

### RN-VND-005 — Filtro Data da Baixa na listagem

- Tela **`/vendas`**: o modal **Filtros de Vendas** tem intervalo **Data da Baixa** (início/fim), independente de **Data da Venda** e **Data de Fechamento**.
- API: `GET /vendas` e `GET /vendas/acompanhar` aceitam `dataInicialBaixa` e `dataFinalBaixa` (`YYYY-MM-DD`).
- Critério: a venda **entra** se existir **ao menos uma** linha em `baixas` com `dataBaixa` no intervalo (`EXISTS`). Não altera o valor exibido na grade (`valorPago` da venda).
- Combina com os demais filtros (vendedor, status, unidade, data da venda, etc.). Para conferir o card de terceiros do acompanhamento (RN-COM-003), usar este eixo e **não** Data da Venda.

### RN-VND-008 — Filtros de vendedor e tipo no relatório de baixas

- Tela **`/relatorios/baixas`**: o modal **Filtros de Baixas** tem o campo **Vendedor** (texto parcial, sem distinção de maiúsculas), no mesmo padrão da listagem de vendas, e o campo **Tipo da baixa** (`DINHEIRO`, `CARTÃO/PIX`, `DEPOSITO`; vazio = todos).
- API: `GET /baixas` aceita `vendedor` (nome do vendedor da venda, `vendedores.nome`) e `tipoDaBaixa` (igualdade em `baixas.tipoDaBaixa`). Combinam com data, protocolo, cliente, unidade, origem e valor.
- **Imprimir (Fechamento):** o relatório usa **todas** as baixas que atendem aos filtros aplicados (paginando a API), **não** só a página visível da grade.

### RN-VND-006 — Edição manual de V. Compra / V. Fechamento (grade)

- Tela **`/fechamento-vendas`**: com permissão **`venda:editar-valor-compra`** (e visualização **`venda:view-valor-compra`**), o usuário pode editar **inline** as colunas **V. Compra** (`valorCompra`) e **V. Fechamento** (`valorPago`) em vendas **sem** `dataFechamento`.
- Persistência: **`PATCH …/vendas/:id/valores-fechamento`**. Grava `tipoAtualizacao = MANUAL`. Não altera `status`.
- Venda com fechamento registrado permanece bloqueada (RN-VND-002); a UI não oferece edição nessas linhas.
- Os dois campos são independentes (não recalcula 65% automaticamente).

### RN-VND-007 — Importação de RPS para V. Fechamento

- Tela **`/fechamento-vendas`**: botão **Importar RPS** exige permissão **`venda:importar-rps-fechamento`**. Aceita **um ou mais** PDFs textuais de RPS.
- Fluxo: upload → **preview obrigatório** (Gravar / Cancelar) → gravação.
- Extração: protocolo no padrão `…/NNNNNN-D` da discriminação + **Valor Total** do item → atualiza **`valorPago`** (V. Fechamento).
- Se **`valorCompra`** da venda estiver `null` ou `0`, preenche com **`valorCliente`**. Se `valorCliente` também estiver vazio/`0`, **não falha**: grava só o `valorPago`.
- Preview exibe **V. Compra** / **V. Compra Novo** e **V. Fechamento** / **V. Fechamento Novo**.
- Status do preview: **Pronto**, **Não encontrado**, **Já fechada**, **Ambíguo**. Só **Pronto** é gravado. Escopo por origem do usuário (quando houver unidade vinculada).
- Endpoints: **`POST …/vendas/importar-rps/preview`** (multipart) e **`POST …/vendas/importar-rps/confirmar`**. Grava `tipoAtualizacao = RPS`.
- Em cada venda atualizada, concatena na **`observacao`** o trecho `RPS: {nomeDoArquivo}` (se já existir observação, usa ` | ` como separador; não duplica o mesmo trecho).
- Após gravar com sucesso, a UI pergunta (modal) se deseja **visualizar os protocolos atualizados**; se sim, limpa os filtros da tela e aplica filtro multi-protocolo apenas nesses protocolos.

### RN-VND-008 — Filtro multi-protocolo

- API `GET /vendas` e `GET /vendas/acompanhar` aceitam **`protocolos`** (lista de strings exatas, OR via `IN`). Quando informado, tem precedência sobre o filtro parcial **`protocolo`**.
- Nas telas de **Fechamento de Vendas** e **Vendas**, o campo Protocolo aceita **vários** valores separados por vírgula, ponto e vírgula ou espaço.
- Os modais de filtro dessas telas **não** fecham ao clicar fora: só no **X** do topo ou ao **Aplicar Filtros**.

---

## Visitas de campo

### RN-CAMPO-001 — Tipos de visita

- Tela **`/visita-medica/tipos-visita`** (menu **Visitas Médicas → Tipos de Visita**); permissão **`tipos-visita:read`**. As telas de acompanhamento da visita em campo entram neste menu. O menu **Visitação** permanece o acompanhamento comercial (painel, metas, análise e comissão). Incluir, editar e excluir exigem **`tipos-visita:create`**, **`tipos-visita:update`** e **`tipos-visita:delete`**. O histórico do registro (botão Auditoria) exige **`tipos-visita:audit`**. Inclusão, alteração e exclusão entram na trilha global quando a configuração de auditoria correspondente está ligada. Novas permissões só no catálogo; atribuição **manual** em Perfis.
- Cadastro **por unidade**: nome (até 80 caracteres, único por unidade sem diferenciar maiúsculas), unidade e ativo. Tipo inativo permanece no histórico de visitas e sai da lista usada para iniciar uma visita. A carteira/app só lista tipos ativos da unidade do funcionário. Na web, o filtro de unidade segue o padrão do sistema (travado se `usuario.unidade` preenchida).
- Exclusão física enquanto o tipo não estiver em nenhuma visita. Tipo referenciado por visita não excluída só pode ser inativado.

### RN-CAMPO-002 — Visita em campo

- Canal da primeira versão: aplicativo Android em `mobile/`. Sem tela web de execução e sem offline. Layout **adaptativo**: em telas ≥ 768px o menu fica em `ion-split-pane`; listas e formulário da visita mantêm **um item/campo por linha** (igual ao celular), com largura limitada.
- Visitante é o usuário logado. A lista de médicos usa a **unidade do funcionário** vinculado (`usuario.funcionarioId`). Sem funcionário (ou com unidade incompatível com `usuario.unidade`), a lista não abre.
- Escopo (**RN-VIS-003**): prescritores da unidade do funcionário, **somente com CRM e UF preenchidos**. A tela mostra profissão (PFCRM) e se o médico está **no painel** ou **fora do painel** do representante (`painelContratoRepresentante` + `painelCodigoRepresentante` do funcionário — **RN-VIS-005**). No menu **Visitas** (`/visitas`), o filtro fica em **card** (mesmo padrão de Pendências): **Todos / No painel / Fora** junto da busca por nome/CRM (`GET /visitas/carteira?filtroPainel=`). Sem o par de painel no funcionário, só **Todos** fica disponível. A lista é **paginada** (`page`/`limit`, padrão 40) com **Carregar mais** no app.
- Dias sem visita: diferença de calendário em `America/Sao_Paulo` entre hoje e `dataHoraFim` da última visita não excluída. Sem visita concluída: **Nunca visitado**.
- Início (`POST /visitas`): ao tocar o médico no app, o usuário **confirma**; em seguida captura GPS e abre a visita. Exige `visitas:create`, tipo ativo (provisório no início; editável no formulário), prescritor da unidade do funcionário, latitude e longitude. Sem coordenada a visita não começa. A localização registrada é **única** (início). Uma visita **ABERTA** por usuário.
- Com a visita **ABERTA**, a tela principal é o **painel do prescritor** (`GET /visitas/:id/painel?competencia=YYYY-MM`), em cards **expansíveis** nesta ordem: (1) médico/visita, (2) pendências, (3) histórico de visitas (12 meses), (4) competência (“Agosto de 2026”), (5) orçamentos do mês (só totais qtd + valor + % aprovação), (6) ativos top 10 em **tabela com posição** (aprovados e rejeitados; `orcamentos.principiosAtivos`), (7) mapa do início (Google Maps JS com `GOOGLE_MAPS_API_KEY` via `GET /config/google-maps-key`, padrão OMNI; se a chave bloquear o referrer do Capacitor `https://localhost`, o app usa mapa alternativo OSM + botão Abrir no Google Maps). Ao abrir, ficam expandidos só **médico**, **competência** e **localização**; pendências, histórico, orçamentos e ativos começam recolhidos. Títulos de orçamentos/ativos incluem o mês selecionado. **A própria visita aberta não entra** no histórico. As pendências em aberto vêm da tabela **solicitacoes** (status ABERTA, REABERTA ou RESOLVIDA daquele médico), com ou sem visita. Clique em uma pendência **com visita** abre **modal** (overlay `nao-clicavel`) com dados completos e mídias em somente leitura; **Excluir** / **Trocar médico** só se houver permissão. Pendência sem visita mostra só o texto. No histórico de 12 meses, a linha tem **Ver mais** e o mesmo modal abre **sem** Excluir e **sem** Trocar médico.
- Menu **Histórico** (`/visitas/historico`, mesmo `visitas:read` do menu Visitas; item separado no menu lateral): `GET /visitas/minhas` com filtros em **bloco único “Filtros”** (fechado por padrão; toque no cabeçalho abre/fecha; fechado mostra resumo dos filtros ativos) em **cards** — **Médico** (Todos / No painel / Fora + nome ou CRM), **Período** (**Ano**, **Mês**, **Personalizado** com datas `AAAA-MM-DD`, no máximo 366 dias, e **Limpar**) e **Dias desde a visita** (**Mais de**, **Menos de** e **Limpar**), com texto explicando que o número é o tempo decorrido desde o encerramento (ou o início, se ainda aberta). Sem filtro de período nem de dias, as 100 visitas mais recentes do usuário. Com período ou com filtro de dias, até 300. **Mais de** X mostra visitas com mais dias que X; **Menos de** X, com menos dias que X. Pode ser usado junto com Ano, Mês ou Personalizado. O número de dias é o dia civil de hoje menos `COALESCE(dataHoraFim, dataHoraInicio)` em `America/Sao_Paulo`. Cada linha mostra os dias desde essa data (**Hoje**, **1 dia**, **N dias**) num chip no rodapé do card e se o médico está **No painel** ou **Fora do painel** (mesmo critério da carteira). A cor do chip vem das faixas ativas de **Cores dos dias** (`GET /visita-cores-dias/ativas`): a faixa vale quando os dias são **maiores** que `diasAcimaDe`; se mais de uma servir, vale a de maior número. Sem faixa, o chip fica neutro. **Ver mais** abre o modal com **Excluir** e **Trocar médico** quando houver permissão (`visitas:delete`/`visitas:update` ou `visitas:gerir`). Depois de trocar ou excluir, a lista é atualizada. O **Ver mais** do histórico de 12 meses dentro da visita permanece sem esses dois botões.
- Cadastro **Visitas Médicas → Cores dos dias** (`/visita-medica/cores-dias`). Permissões **`visita-cor-dias:read`**, **`create`**, **`update`**, **`delete`** e **`audit`** (catálogo; atribuição **manual** em Perfis). Cada faixa tem **unidade**, **mais de N dias**, cor `#RRGGBB` e ativo. O limite é único **por unidade**. Faixa inativa não colore o app. O aplicativo lê as ativas da unidade do visitador (`GET /visita-cores-dias/ativas`) com `visitas:read` ou `visitas-agenda:read`, sem a permissão do cadastro. Na web, o filtro de unidade segue o padrão do sistema.
- Botão **Finalizar** abre o formulário de registro: tipo, **descrição** (obrigatória no encerramento), pendência, material e anexos. Rodapé: **Excluir** (se autorizado) e **Encerrar a visita** à esquerda; **Voltar** é sempre o primeiro botão à direita, em todas as telas do app que navegam de volta (fora da home e do login).
- Ao tocar **Encerrar a visita**, o app oferece (alert formatado): **Salvar** (`PATCH`, permanece) ou **Salvar e Encerrar** (finaliza e volta à lista). Cancelar fecha o alert.
- Encerramento (`POST /visitas/:id/encerrar`) exige `visitas:update`, ser o autor e **descrição** preenchida. **Não** captura nem grava nova localização — a coordenada da visita é **somente a do início** (`latitudeInicio` / `longitudeInicio`). Texto de pendência preenchido grava status **PENDENCIA_ABERTA** e exige **tipo de pendência**; vazio grava **CONCLUIDA**. No formulário da visita, o tipo fica abaixo do campo de solicitação e só é obrigatório se o texto estiver preenchido. No mesmo ato, o texto preenchido cria uma solicitação **ABERTA** (ou volta para **ABERTA** se a linha da visita já estava **CONCLUIDA**) ligada à visita, ao médico, ao visitador e ao tipo, com histórico. Texto vazio só conclui a solicitação se ela ainda estiver **ABERTA**. Não desfaz **RESOLVIDA** nem **REABERTA**. Material é texto livre. Os dois entram na contagem de dias.
- Cadastro web **Visitas Médicas → Tipos de Pendência** (`/visita-medica/tipos-pendencia`). Permissões **`tipos-pendencia:read|create|update|delete|audit`** (catálogo; atribuição **manual**). Campos: unidade, nome (único por unidade), descrição, usuário responsável e ativo. Tipo inativo sai do select de registro. O app e o encerramento da visita só usam tipos ativos da **mesma unidade**. O responsável é **referência** de quem deve tratar; **não** filtra a fila e **não** bloqueia a resolução — qualquer um com `pendencias-web:update` resolve. Na web, o filtro de unidade segue o padrão do sistema.
- Pendência fora da visita (`POST /solicitacoes`, permissão **`pendencias:create`**): texto e **tipo** obrigatórios. O visitador é sempre o usuário que registra. Médico é opcional (label **Médico**, sem “(opcional)”) e usa a mesma busca da lista (**Todos / No painel / Fora**, só com CRM e UF). Não altera o status da visita e não aparece na tela de Visitas. No app, o menu **Pendências** fica depois de **Visitas** (`pendencias:read` ou `pendencias:create`; atribuição **manual** em Perfis). A tela abre em **pesquisa** (sem formulário de registro), com filtros em **bloco único “Filtros”** (fechado por padrão; toque no cabeçalho abre/fecha; fechado mostra resumo dos filtros ativos) em **cards**: **período** (Ano, Mês, Personalizado e Limpar), **médico** (busca por nome/CRM junto de Todos / No painel / Fora — só prescritores com **CRM e UF** preenchidos; o recorte de painel vale só nesta busca, `GET /solicitacoes/medicos?filtroPainel=`), **situação** (**Abertas**, **Resolvidas**, **Concluídas**, **Reabertas** ou **Todas**) e **tipo** em botões. A lista paginada (`GET /solicitacoes`) usa período, médico escolhido, situação e tipo. O botão **Nova pendência** fica na barra inferior da própria tela de Pendências, no mesmo layout de **Encerrar a visita** (sólido, à esquerda; **Voltar** à direita). Ele abre o formulário nessa tela; **Registrar** ocupa o mesmo lugar no rodapé. **Voltar** no formulário retorna à lista. O card exibe o tempo desde o registro (Hoje / N dias). Em **ABERTA** ou **REABERTA**, o próprio visitador que registrou pode **Resolver** no app (`PATCH /solicitacoes/:id/resolver`, `pendencias:read` ou `pendencias:create`): abre **modal** `nao-clicavel` (fecha no X, **Cancelar** ou ao confirmar) com o texto da pendência e descrição obrigatória do que foi feito → **RESOLVIDA**, com linha no histórico. A **RESOLVIDA** mostra o que foi feito e o botão **Concluir**: abre **modal** `nao-clicavel` (fecha no X, **Cancelar** ou ao confirmar) com o texto, o que foi feito e descrição obrigatória; só o visitador que registrou conclui (`PATCH /solicitacoes/:id/concluir`, `pendencias:read`). O histórico abre em **modal** `nao-clicavel` pelo botão **Ver histórico** (fecha no X ou em **Fechar**). O card do usuário (home e menu) e o item **Pendências** do menu mostram quantas pendências **Resolvidas** daquele visitador ainda precisam ser concluídas (`GET /solicitacoes/a-concluir`). O número só diminui ao concluir. Ao tocar o card, a tela abre em **Resolvidas**. Excluir a visita não apaga a solicitação (`visitaId` fica nulo). O card de pendências dentro da visita continua só consulta e inclui abertas, reabertas e resolvidas daquele médico.
- Tela web **Visitas Médicas → Pendências** (`/visita-medica/pendencias`). Permissões próprias: **`pendencias-web:read`** abre a lista; **`pendencias-web:update`** resolve ou reabre. Em Perfis ficam cards de **Pendências (app)**, **Pendências (web)** e **Tipos de pendência**. Atribuição **manual**. Fluxo: **ABERTA** ou **REABERTA** → **Resolver** (descrição obrigatória do que foi feito) → **RESOLVIDA**, que aparece no app de quem registrou; o visitador **conclui** → **CONCLUIDA**; **Reabrir** (de resolvida ou concluída, com motivo obrigatório) → **REABERTA**. Qualquer usuário com `pendencias-web:update` resolve; a coluna **Responsável** (do tipo) é só referência. Cada mudança grava histórico (`solicitacao_historicos`: data, usuário, situação e descrição), visível no botão **Histórico**. Filtro de unidade segue o padrão do sistema: usuário com unidade vê só a própria e o select fica travado; sem unidade, escolhe uma ou **Todas**. Situação: Abertas, Resolvidas, Concluídas, Reabertas ou Todas, mais busca por médico, visitador ou texto. Confirmação, histórico e sucesso em modal `nao-clicavel`. Não usa as permissões do aplicativo.
- Troca de médico, tipo e textos (`PATCH /visitas/:id`) exigem `visitas:update` na própria visita, ou `visitas:gerir` na unidade da visita. O médico novo precisa ser prescritor da **mesma unidade da visita**, com CRM e UF. **Trocar médico** fica no card do médico (botão sólido, fora da barra), com `visitas:update` ou `visitas:gerir`. O save grava a FK nova (a relação carregada não pode sobrescrever). A mensagem usa o **médico selecionado**. A lista de destino **não** exige `podeIniciar`. Filtros **Todos / No painel / Fora**, busca no servidor e **Carregar mais**. Após confirmar a troca: loading → alerta de sucesso → **recarrega** a visita (`navigateRoot`). Título de visita encerrada: **Consulta da visita**. Fotos: toque amplia (overlay `nao-clicavel`).
- Exclusão é **física**: apaga as mídias (`visitas_midias`) e a linha em `visitas` (sem `excluidoEm`). Exige `visitas:delete` na própria visita, ou `visitas:gerir` na unidade. Confirmação no app: **Deseja Remover a visita atual?**.
- Permissões novas só no catálogo (`visitas:read`, `create`, `update`, `delete`, `gerir`, `audit`, `visitas-agenda:read|create|update|delete`, `visitas-agenda-web:read|create|update|delete`, `pendencias:read`, `pendencias:create`, `pendencias-web:read`, `pendencias-web:update`, `tipos-pendencia:read|create|update|delete|audit`). Atribuição **manual** em Perfis. O histórico do registro usa `visitas:audit`. Agenda/calendário: **RN-CAMPO-004** (app) e **RN-CAMPO-005** (web).

### RN-CAMPO-004 — Agenda / calendário de visitas (app)

- Tela **`/visitas/agenda`** no app (`mobile/`); grupo de catálogo **Visitas Médicas — Agenda (app)** separado de **Visitas (app)**. Permissão **`visitas-agenda:read`** (atribuição **manual** em Perfis). Create/update/delete: **`visitas-agenda:create|update|delete`**. Acesso pelo menu lateral **Agenda de visitas**. Rota com `authGuard` + `permissionGuard`.
- API: **`GET /visitas/agenda?ano=&mes=`** — visitas e agendamentos do **usuário logado** por dia civil em `America/Sao_Paulo`, mais **`feriados`** da unidade (`producao_feriado`) e **`sabadoDiaUtil`** (`calendario_unidade`, RN-CAL-001). Tabela `visita_agendamentos` (data `YYYY-MM-DD`, **hora obrigatória** `HH:mm`, prescritor, observação). CRUD: **`POST/PATCH/DELETE /visitas/agendamentos`**. Consulta: **`GET /visitas/agendamentos`** (próximos do usuário; `prescritorId` opcional). Checagem de data: **`GET /visitas/agendamentos/checar-data?data=`** (sábado/domingo/feriado → aviso). Chips **verdes** = visitas; **vermelhos** = agendamentos; **rosa** = feriado. Novo agendamento pelo rodapé **Agendar** (não há “+” nos dias). Busca de médico no padrão das pendências (`app-busca-medico` / `GET /solicitacoes/medicos`). Navegação do mês até **12 meses** à frente.
- Ao **encerrar visita**, se o usuário tiver **`visitas-agenda:create`**, o alerta de sucesso oferece **Agendar próxima** (abre a agenda com o médico da visita). Ao salvar agendamento em sábado (exceto se `sabadoDiaUtil`), domingo ou feriado da unidade, o app **avisa** e pede confirmação (não bloqueia).
- Telas separadas: **`/visitas/agenda/agendar`** (`create` ou `update`) — formulário com **médico**, **data** (`input type="date"`), **hora** numérica `HH:mm` e observação; feriado/fim de semana avisados sob a data (feriado em **vermelho**). Clique em agendamento (calendário ou consultar) abre a mesma tela com dados carregados (`PATCH` se `update`). **`/visitas/agenda/consultar`** (`read`) carrega os **próximos** agendamentos ao abrir; filtro opcional por médico. Rodapé da agenda: Agendar / Consultar / Voltar. Visita abre **modal** de consulta. **Excluir** se **`visitas-agenda:delete`**.
- Notificações no card do usuário (home/menu), no lugar de Perfis/Status: bloco **fechado por padrão**; toque no **avatar** abre/fecha. **`GET /visitas/agenda/alertas`** → `{ pendenciasAbertas, pendenciasAConcluir, agendamentosProximos, total }`. **Visitas** (agendamentos da semana) = agendamentos **ainda futuros** de agora até o **próximo domingo** (semana corrente; se hoje=domingo, só o próprio dia; exclui data/hora já passados em `America/Sao_Paulo`); **Pendências abertas** = `ABERTA`; **Resolvidas (aguardando validação)** = `RESOLVIDA`. Badge do avatar = `total`. Toque em **Visitas** (agendamentos da semana) abre **Consultar agendamentos** (`/visitas/agenda/consultar`); toque em pendências abre a lista com o filtro correspondente.

### RN-CAMPO-005 — Agenda de visitas (web)

- Tela **`/visita-medica/agenda`** (menu **Visitas Médicas → Agenda de visitas**). Grupo de catálogo **Visitas Médicas — Agenda (web)**. Permissões **`visitas-agenda-web:read|create|update|delete`** (atribuição **manual** em Perfis). Rota com `authGuard` + `permissionGuard` e `data.permissions` alinhado ao menu.
- **Visitador** = usuário **ativo** com **funcionário** vinculado que tenha **`painelContratoRepresentante` + `painelCodigoRepresentante`** (mesmo universo do painel Representante / RN-VIS-005). Lista: **`GET /visitas/agenda/visitadores`**. Escopo de unidade aplicado **só no backend** (`usuario.unidade`): com vínculo, só visitadores da própria unidade; sem vínculo, todos. A tela **não** exibe seletor nem rótulo de unidade.
- Calendário do mês do visitador selecionado: **`GET /visitas/agenda?ano=&mes=&visitadorId=`** (mesma estrutura da agenda do app: visitas + agendamentos + feriados + `sabadoDiaUtil`). CRUD no calendário do visitador: body/query com **`visitadorId`** em **`POST/PATCH/DELETE /visitas/agendamentos`** e checagem **`GET /visitas/agendamentos/checar-data?data=&visitadorId=`**. Busca de médico no agendamento: **`GET /visitas/agenda/medicos?visitadorId=&busca=&filtroPainel=`**, restrita à **unidade do funcionário do visitador selecionado**. A UF exibida (MG, GO, BA) é a do CRM, não a unidade da loja. **Todos da unidade** lista a unidade inteira; **No painel** / **Fora do painel** recortam o painel desse visitador.
- UI: seletor de visitador, grade mensal (chips verdes/vermelhos/rosa), detalhe do dia, modal **`nao-clicavel`** para criar/editar/excluir agendamento e consultar visita. A consulta da visita mostra descrição, pendência, material, duração, localização do início e mídias. **Trocar médico** exige `visitas:update` ou `visitas:gerir`. **Excluir** a visita exige `visitas:delete` ou `visitas:gerir`: lixeira no card do dia (mesmo padrão do agendamento) e botão no rodapé da consulta, ambos com modal de confirmação. Feedback só em modal (`ErrorModalService`). Tema claro/escuro via tokens.

### RN-CAMPO-003 — Mídias da visita

- Mesma família do registro de irregularidade do Omni: **foto** (câmera ou galeria) e **áudio** gravado no aparelho. **Documento não** entra neste fluxo.
- Foto: JPEG ou PNG, no máximo **5 MB** e **10 fotos** por visita. No app, câmera e galeria passam pelo mesmo fluxo: captura via Capacitor e **compressão no canvas** (lado máximo **1280 px**, JPEG qualidade **~0,72**), mantendo legibilidade.
- Áudio: gravação com overlay no estilo Omni (preparar → timer → parar e salvar / descartar), formatos m4a/mp4/aac/mpeg/ogg/webm, no máximo **15 MB** por arquivo. Vários áudios são permitidos.
- Tipo fora da lista: **Tipo de arquivo não permitido.** Inclusão e exclusão só com a visita **ABERTA**, por quem pode alterar a visita (`visitas:update` na própria ou `visitas:gerir` na unidade). Consulta e download exigem a leitura da visita. O binário fica em `visitas_midias.dadosBytea`, sem prazo de expiração.
- Na tela da visita, anexos ficam **depois** dos campos de texto. Toque na foto abre visualização ampliada (mesmo em visita encerrada / só leitura). Ao excluir a visita, as mídias são apagadas junto (CASCADE / delete explícito).

## Painel médicos × representantes

### RN-REP-001 — Importação do painel médicos × representantes

- Origem: Firebird **FC04200** + **FC04000** + **FC08000** via agente (`GET /api/v1/painel/medicos-representantes`).
- Escopo por agente/unidade: filtro `cdcon` + lista `cdfun` em `sincronizacao_config.painelContratoRepresentantes` (persistido como `9999 1,2`; na UI de configuração, campos separados **Filial do Painel** e **Representantes do Painel (ex 1,2)**).
- Sem filial no ERP: a unidade (**INHUMAS**, **UBERABA**, **NERÓPOLIS**) é gravada no PostgreSQL conforme mapeamento do agente.
- Chave de identificação: `unidade + crm_medico + uf_crm_medico + contrato_representante + codigo_representante`.
- A cada sincronização geral: criar, atualizar e **remover** registros do escopo configurado que não constarem na lista retornada pelo ERP (conforme **RN-REP-002**).
- Sem watermark de data; a configuração de contrato/representantes substitui o filtro temporal.
- Integrada à sync geral (`POST /sincronizacao/executar`), após orçamentos, quando `painelContratoRepresentantes` estiver preenchido.
- Encoding: nomes de médico/representante lidos no agente via **CAST … CHARACTER SET OCTETS** + decode **WIN1252** (evita `U+FFFD` do `node-firebird` e a heurística `ý`→É/Ç que gerava JÉLIA/ÇRABE). No backend: `padronizarNomeDeSistemaLegado()` / `normalizarTextoLegado()` sem re-iconv de texto UTF-8 válido. Identidade de prescritor na sync: **CRM + UF + PFCRM** (default `1` se o ERP não enviar; atualiza nome se divergir na mesma tríade).
- **Nome canônico:** o nome do médico fica em **`prescritores`** com chave **CRM + UF + PFCRM** (profissão do ERP: 1=MEDICO, 6=NUTRICIONISTA, …). Painel ativo, orçamentos e caixa guardam CRM/UF/PFCRM e leem o nome via JOIN **sempre com a tríade** (`sqlOnPrescritores` / `sqlLeftJoinPrescritores` exigem `pfcrmExpr`; `COALESCE(pfcrm,'1')` nos dois lados) — evita duplicar linhas quando o mesmo CRM+UF tem mais de uma profissão. O **retrato** de visitação e o **histórico** do painel **mantêm** o nome (e PFCRM) congelados no fechamento/remoção. Importação de profissão: Config → Importação (dry-run + seleção). **Ordem de apply:** 1) match+default `1` → atualizar PFCRM; 2) match com PFCRM ≠ 1 → criar outra profissão; 3) sem prescritor NEST → criar; 4) CRM+UF com outro nome → criar; 5) pendentes (não apply). Cadastro/lista de prescritores expõem o campo **profissão (PFCRM)**. **Backfill PFCRM em retratos fechados** (`POST /sincronizacao/backfill-pfcrm-retratos`): só referência, sem recalcular valores; filtro pela **unidade do fechamento** (não pela unidade de movimento). Contagens = **linhas** em **todos os meses já fechados** (mesmo CRM em N competências = N). Retorno inclui `medicosTotal`/`carteiraTotal` (universo) além das pendências sem PFCRM. Match: 1) nome exato/contém no cadastro; 2) CRM+UF com um único prescritor; 3) dúvida restante → grava PFCRM padrão **`1` (MEDICO)** (`fallbackPadrao` no retorno). Sem match só quando CRM+UF não existe em `prescritores`. Análise agrega por CRM+UF+COALESCE(PFCRM,'1').
- **Prescritor por unidade:** a identidade do cadastro é **unidade + CRM + UF + PFCRM**. Quem já apareceu em orçamento, caixa, produção, painel, retrato ou venda de terceiro ganha uma linha naquela unidade (`POST /sincronizacao/replicar-prescritores-unidade`, Configuração → Importação, prévia + aplicar; não exclui). O nome da cópia é o `FC04000` da unidade; sem cadastro no ERP da loja, permanece o nome que já estava no NEST. Profissão vazia no movimento não vira médico: se o `FC04000` da unidade tem uma só profissão para o CRM+UF, o uso herda essa profissão e o `pfcrm` vazio é preenchido com ela. Duas ou mais profissões não são escolhidas. Profissão já gravada permanece. Sem nome no ERP e sem nome no NEST, a linha não é criada. Produção, sem profissão na linha, usa a profissão `1` do `FC04000` da unidade quando existe; senão a única outra; com mais de uma, o nome da etapa não é regravado. Quem nunca entrou em movimento fica com `unidade` nula. Usuário com `usuario.unidade` só lista, consulta, altera e cadastra prescritores dessa loja (filtro e campo travados; a API ignora outra unidade). Sem vínculo, vê todas e filtra livremente. JOIN (`sqlOnPrescritores`) usa a **unidade do movimento** (venda de Nerópolis na tela de Inhumas lê o cadastro de Nerópolis). Carteira do retrato usa a unidade do fechamento. Venda de terceiro (`vendas.prescritorId`) é repontada. Pré-cadastro (venda de terceiro) e novo prescritor exigem unidade, CRM e UF. Prescritor sem CRM ou sem UF que só aparece em venda de terceiro recebe a unidade dessa venda; se a mesma ficha tem venda em duas lojas, a original fica na loja com mais vendas e a outra loja ganha uma cópia. Sync do cadastro grava só na unidade do agente e pode atualizar o nome; nome vindo da fórmula/caixa/painel cria a linha da unidade se faltar e **não** sobrescreve o nome. Reparo de nomes e importação de profissão comparam só a unidade do agente.
- **Data de nascimento:** coluna `prescritores.dataNascimento` (`YYYY-MM-DD`, opcional), origem **FC04000.DTNAS**. O agente devolve a data pelos componentes de calendário, sem `toISOString()`. Na sync incremental, data válida e diferente atualiza o prescritor da unidade do agente (CRM + UF + PFCRM); data vazia no ERP **não apaga** a data já gravada; formato inválido não grava e gera aviso. O watermark continua em `dtcad`, então a sync diária só vê cadastros a partir de `ultimaDataPrescritor`. Carga geral: Configuração → Importação → **Atualizar datas de nascimento** (`POST /sincronizacao/atualizar-data-nascimento-prescritores`). Prévia e Aplicar em todos. Cruza unidade do agente + CRM + UF + PFCRM. Não altera nome, CRM, UF nem profissão. Datas diferentes para a mesma chave ficam de fora. Prescritor sem unidade não entra.
- **Reparo de nomes já gravados:** Configuração → Importação → **Reparar nomes de médicos** (`POST /sincronizacao/reparar-nomes-medicos`). Escopo opcional por **unidade** (consulta só o agente correspondente no ERP). Dry-run devolve lista completa `paraCorrigir` (checkbox na UI) e `pendentesRelatorio` (CSV). Apply só nos **itens selecionados** (`itensSelecionados`) ou `aplicarTodos=true`. Sobrescreve **apenas** `prescritores.nome`. Não altera CRM/UF. O nome ERP deve ser o da base para aquele **CRM+UF**; se o cadastro trouxer **nomes distintos** na mesma chave → **pendente** (ambíguo), sem escolher vencedor. Divergência com nome único no ERP → `paraCorrigir` com motivo **Nome diferente**.

### RN-REP-002 — Histórico do painel médicos × representantes

- Toda remoção do painel ativo gera registro em `painel_medicos_representantes_historico` com snapshot completo.
- Motivo **`NAO_CONSTA_ERP`**: médico deixou de constar na carteira do ERP durante sincronização.
- Motivo **`CONFIG_ALTERADA`**: representante ou contrato removido/alterado em `painelContratoRepresentantes` (ao salvar config).
- Campo `configNoMomento` registra a config vigente na hora da exclusão.
- Histórico é append-only (sem update/delete).
- Histórico não é reimportado automaticamente para o painel ativo.

---

## Visitação — Painel Médico

### RN-VIS-001 — Acesso à tela de painel médico (visitação)

- Tela **`/visitacao/painel-medico`**; permissão **`visitacao-painel-medico:read`**.
- Menu lateral **Visitação → Painel Médico** e rota protegidos com a mesma permissão (OR).

### RN-VIS-002 — Fonte de dados da consulta

- Listagem lê **`painel_medicos_representantes`** (dados importados pela **RN-REP-001**).
- A tela **não** consulta o agente/ERP em tempo real.

### RN-VIS-003 — Escopo por unidade do usuário

- Usuário **com** `unidade` cadastrada: vê apenas médicos dessa unidade (backend valida com `resolverEscopoListaFechamentoPorUsuario`; filtro de unidade na UI fica fixo).
- Usuário **sem** `unidade`: escopo global — todas as unidades; filtro opcional na UI.
- Endpoint: **`GET /visitacao/painel-medico`** (paginado; filtros opcionais por nome do médico, CRM, UF, representante e código do representante).

### RN-VIS-004 — Conteúdo exibido

- Exibe **todos** os médicos sincronizados no escopo de unidade permitido.
- Coluna **Representante**: nome do **funcionário** vinculado quando existir par `(painelContratoRepresentante, painelCodigoRepresentante)` no cadastro; caso contrário, nome importado do ERP (`nomeRepresentante`).
- Indicador visual de **vinculado** vs **sem cadastro** na listagem.
- Filtro **Representante** usa funcionários com vínculo ao painel (`GET /visitacao/painel-medico/representantes`); filtro por `funcionarioId` restringe à carteira daquele par filial/código.

### RN-VIS-005 — Vínculo funcionário × painel médico

- Campos opcionais em `funcionarios`: **`painelContratoRepresentante`** (cdcon) e **`painelCodigoRepresentante`** (cdfun).
- Preenchimento **manual** no cadastro de funcionário (seção **Integração ERP**); informar **ambos** ou **nenhum**.
- Unicidade por unidade: `(unidade, painelContratoRepresentante, painelCodigoRepresentante)` quando preenchidos.
- **Não** reutilizar `codigoFuncionarioErp` (produtividade/FC08000) para o representante do painel.

### RN-VIS-006 — Integração ERP no cadastro de funcionário

- Seção **Integração ERP** agrupa: `codigoUsuarioErp`, `codigoFuncionarioErp`, `codigoVendedorErp`, `painelContratoRepresentante`, `painelCodigoRepresentante`.
- Alteração via `POST/PATCH …/folha/funcionarios` com as mesmas validações de par e unicidade do painel (**RN-VIS-005**). Na **edição**, exige **`folha-funcionario:update-integracao-erp`** (**RN-010**).

### RN-VIS-007 — Acesso ao acompanhamento (visitação)

- Tela **`/visitacao/acompanhamento`** (título **Acompanhamento Visitação**); permissão **`visitacao-acompanhamento:read`**.
- Menu lateral **Visitação → Acompanhamento** e rota protegidos com a mesma permissão (OR).
- Impressão, cards e detalhe do movimento usam a mesma permissão de leitura.
- Faixa de comissão e valor em R$ nos cards exigem permissão extra **`visitacao-acompanhamento:comissao`** (catálogo; atribuição **manual** em Perfis). Sem ela, a API **não** envia esses campos.
- **Home do app (`mobile/`):** `GET /visitacao/acompanhamento/meu` (competência corrente SP; opcional `ano`/`mes`). Exige **`visitacao-acompanhamento:read`** ou **`visitas:read`**. Só carrega o quadro (último caixa, úteis/realizados/faltam + card do representante: resultados e metas) se o usuário tiver **funcionário vinculado** com **Filial do painel** e **Código representante painel** preenchidos (**RN-VIS-005**). Sem esse vínculo, a API responde `disponivel: false` e a home **não** exibe o título **Acompanhamento** nem os cards.

### RN-VIS-008 — Fonte e cruzamento do acompanhamento

- **Objetivo oficial:** o PDF analítico Fórmula Certa (visitação) é a **base de confiança do gestor** e o recorte que a tela deve reproduzir. Fonte no NEST: tabelas do **Atualizar Vendas** — `caixa_requisicoes_pagas` (`FC17000`, eixo **DTEFE / DT PAGTO**) + `caixa_requisicao_formula` (uma linha por **série `FC12100.SERIER`**). **Não** parte de `caixa_itens_erp` nem usa órfão por `data_operacao`. Exclusão de cortesia `C`, tipo `N` sem fórmula fora, crédito `valor_rateado` (`PRCOBR` × `LEAST(1, VRLIQ/VRRQU)`). O recorte da **comissão oficial** é a **soma das unidades marcadas** na Configuração Metas (RN-VIS-011) para aquele representante — no card, iguais ao PDF por filial (ex. Nerópolis do 99 inclui Roberta 23287). Sem unidade extra marcada, o recorte continua só a filial do cadastro/filtro (Loja). No ERP, 9999/99 e 9999/199 rodam no **mesmo banco** e misturam filiais; o mesmo CRM pode sair nos **dois** PDFs. O NEST **mostra o conflito** na meta e **não bloqueia** o save; o mesmo real pode entrar na comissão dos dois cadastros até o painel ser corrigido no ERP.
- **Recebido — universo e data:** **`caixa_requisicoes_pagas`** com **`data_pagamento` (FC17000.DTEFE)** no intervalo da competência. Cupom no período com DTEFE fora **não entra** (ex. 97987, paga 03/08). Cupom fora com DTEFE no período **entra** (ex. 96677, parcela 30/06 paga em 03/07). Requisição no cupom **sem paga** **não entra** (visitação só lê `caixa_requisicoes_pagas`; o item de cupom pode existir para o Caixa Detalhado — RN-CXA-003). **Saldo em aberto (`FC17000.VRSDO` > 0)** **não entra** — o PDF “Receitas Recebidas” só traz a receita quitada (ex. 99383/99377/99423 Matheus, 99306 Luiza). Tipo `S` **quitado** (`VRSDO = 0`, ex. Hugo **98842**, Kassiana **99169**) **entra**.
- **Recebido — valor da requisição (card TOTAL / Loja):** `valor_pago_requisicao` (FC17000.VRLIQ **pago**), com teto `valor_formulas` quando o pago supera as fórmulas. **Não** corta pelo item do cupom (parcelamento em dois cupons entra pelo DTEFE de cada paga). **Cortesia** (`tipo_requisicao = C`) **não** entra. **Tipo N** sem fórmula em `FC12100` **não** entra. **Não** usar `valor_liquido_linha` (total do cupom). `valor_formulas` = soma `FC12100.PRCOBR` × `LEAST(1, VRLIQ/VRRQU)` — total da req para caixa detalhado e comercial (ex. 97510 → **281,00**; tipo N com extra, PDF **155,50**, não 415). O **Recebido Loja** do card Total é a loja inteira (RN-VIS-010), **não** o PDF sintético de um visitador.
- **Recebido — crédito por fórmula (`SERIER`):** o prescritor recebe a soma de `caixa_requisicao_formula.valor_rateado` das **séries com o CRM dele**. Requisição com vários médicos (ex. **98112**: Cristian séries 2–3, Matheus série 1) **parte** o valor; **proibido** creditar o VRLIQ/teto inteiro na série `0`. Sem linhas de fórmula (paga anterior à sync da RN-CXA-003), fallback legado: CRM da paga e teto `valor_formulas` da req. Detalhe/impressão analítica listam **série**, não só a requisição. Prescritor da série; se a série não tiver CRM, fallback só `FC17000`. **Não** usar orçamento (`nrorc`) para creditar prescritor.
- **Comissão oficial = unidades configuradas:** o recebido que entra em **% meta, projeção, faixa e comissão** é a **soma das unidades** marcadas na Configuração Metas (RN-VIS-011) para aquele representante. A unidade do cadastro entra sempre. Sem configuração extra, o recorte continua só a filial do filtro (Loja). 99 (Inhumas) e 199 (Nerópolis) são **dois representantes** (RN-VIS-005); o freeze trava a **unidade inteira** (RN-VIS-013), não um `cdfun`. CRM nos dois painéis: o NEST **mostra o conflito** na meta e **não bloqueia** o save; o mesmo real pode aparecer na comissão dos dois cadastros até o ERP/painel ser corrigido. **Uberaba** (outra base ERP) só entra se estiver marcada nas unidades de comissão.
- **Rejeitado:** `orcamentos.precoVenda` com `status = REJEITADO`; eixo de data **`dataOrcamento`**.
- Join do médico: **CRM + UF + PFCRM** (COALESCE → `1`). A **unidade da linha** é a do movimento (caixa ou orçamento), sem duplicar o valor.
- **Indicação / visibilidade:** movimento em **outra filial** só entra na **grade** (e no card) se a filial estiver nas **unidades de comissão** do representante (RN-VIS-011). Sem marcação, a req de outra unidade **não aparece** na grade. Com a filial marcada, o valor entra no total, % meta, projeção e comissão (mesmo com CRM também no painel local dessa filial — ex. Roberta 23287 em Nerópolis no card do 99).
- **Filial no PDF = loja da venda (`cdfil`), não o painel da outra unidade.** 9999/99 (Inhumas) e 9999/199 (Nerópolis) são **dois** visitadores. No card: bloco da **outra** filial = vendas do **mesmo painel** na **outra loja** (99 em `cdfil` 4; 199 em `cdfil` 2). **Não** misturar painel 199 nas vendas de Inhumas do 99, nem o contrário.
- **Aceite consolidado (sintético Fórmula Certa × card do representante):** agosto/2026 9999/99 — Inhumas **R$ 99.605,94** · Nerópolis **R$ 3.899,74** · geral **R$ 103.505,68**; 9999/199 — Inhumas **R$ 4.501,73** · Nerópolis **R$ 18.193,59** · geral **R$ 22.695,32**. 01–09/09/2026 9999/99 — Inhumas **R$ 31.325,75** · Nerópolis **R$ 1.461,60** · geral **R$ 32.787,35**. Cruzamento de filial **fecha exatamente**. Folga residual na **loja do próprio** painel (rateio `valor_rateado` × VALOR do PDF, ordem de R$ 1–200) **não** abre recorte novo. Card **TOTAL Loja** continua a loja inteira (RN-VIS-010), **não** o PDF do visitador.
- Registro **sem CRM ou UF na série (`FC12100`) e na paga (`FC17000`)** não entra no crédito da grade nem no card do representante (ex. req **98656**). **Não** usar orçamento (`nrorc`) para creditar prescritor. Continua no **Recebido Loja** do card Total (RN-VIS-010), que não exige prescritor.
- Endpoints: **`GET /visitacao/acompanhamento`** (grid paginada + totais; query **`ano`** + **`mes`**), **`GET /visitacao/acompanhamento/detalhe`** (intervalo derivado da competência) e **`GET /visitacao/acompanhamento/opcoes-filtro`**. Fechar/reabrir: **RN-VIS-013**.

### RN-VIS-009 — Universo, filtros e período

- Universo: médicos com CRM+UF que tenham **recebido ou rejeitado** no período (não lista a carteira inteira sem movimento).
- Filtros **inline** no mesmo padrão do acompanhamento comercial: **Unidade**, **competência** (mês/ano com setas para o mês anterior e o próximo), **Representante** (combo), **Médico** (texto, busca parcial por nome) e **No Painel**. **Não** há filtro de CRM/UF. A listagem **só carrega depois que a unidade está informada** (usuário com `unidade` no cadastro já entra com o filtro fixo).
- Filtro **Unidade** (rótulo na tela): **painel + caixa daquela filial**. A **comissão oficial** e a **grade de outras filiais** seguem as **unidades de comissão** do representante (RN-VIS-008 / RN-VIS-011). Usuário com `unidade` cadastrada tem o filtro fixo na própria unidade.
- Usuário **sem** unidade: informa a unidade no filtro; uma linha por evento (unidade = onde recebeu/rejeitou), sem duplicar valor.
- **No Painel:** **Todos** (padrão), **Sim** (só médicos da carteira) ou **Não** (movimentos da filial cujo CRM não está no painel). **Todos** = carteira + movimentos locais da filial.
- Filtro **Representante** (combo) restringe à carteira do funcionário vinculado (par filial/código). Movimento em outra unidade na grade só se a filial estiver marcada nas unidades de comissão (RN-VIS-008); o recebido oficial continua a soma dessas unidades.
- Filtro de **médico** por **nome** (parcial, `ILIKE`). Endpoint de listagem: **`GET /visitacao/acompanhamento`**.
- Período: competência **mês + ano** (2026–2033), padrão o mês corrente. Setas à esquerda/direita avançam ou recuam um mês (dezembro → janeiro do ano seguinte; janeiro/2026 e dezembro/2033 desabilitam a seta correspondente). O backend deriva o intervalo civil (`YYYY-MM-01` até o último dia). Ordenação padrão: **Recebido** do maior para o menor. Clique no cabeçalho da coluna reordena a grid (paginação no servidor).
- Durante a busca (listagem ou impressão), overlay no mesmo padrão do painel de retirada bloqueia nova pesquisa até a consulta terminar.
- Escopo de carteira do usuário conforme **RN-VIS-003** / **RN-007**. Outras filiais na grade só com unidade marcada em comissão (RN-VIS-008 / RN-VIS-011).

### RN-VIS-010 — Cards, detalhe e impressão

- Cards abaixo dos filtros, no mesmo padrão: **TOTAL {unidade}** primeiro (ex. `TOTAL INHUMAS`) e em seguida **um card por representante** (não exibe o card **Sem representante**; as linhas da grade sem vínculo continuam visíveis). Faixa operacional nos cards de representante: recebido **nas unidades de comissão** (RN-VIS-011; rótulo = nome da filial), **Total** (soma dessas unidades), **Rejeitado** e **Representatividade**. Meta, faixa, comissão, % meta e projeção usam o **Total**. O card Total exibe no **título** o **Total recebido** e o **Total rejeitado** (Loja + outras filiais). No corpo, só **Loja** e um bloco por **outra filial marcada** (se houver), na mesma linha; **não** repete o Total, **nem** exibe Representatividade, Meta / % da meta / Projeção.
- **Recebido do Total:** o card **TOTAL {unidade}** separa **Loja** e as **outras filiais marcadas** na Configuração Metas (RN-VIS-011; união das unidades de comissão dos representantes da unidade do filtro). **Loja — Recebido:** soma de **todas** as pagas da unidade no eixo **DTEFE** (RN-VIS-008), DISTINCT requisição/cupom, **sem** exigir CRM nem representante — **não** é o PDF sintético de um visitador. **Loja — Rejeitado:** orçamentos `REJEITADO` da mesma unidade. **Outras filiais:** um bloco por unidade marcada (recebido e rejeitado da carteira da loja naquela filial). A soma (Loja + outras) fica só no título do card (**Total recebido** e **Total rejeitado**). Sem nenhuma unidade extra marcada, o card **não** exibe outras filiais. Sem unidade (`ALL`): só o bloco Loja. Independente dos filtros de representante/médico/No Painel. Não entram em representatividade, meta, faixa nem comissão. **Entram no retrato** do fechamento (RN-VIS-013).
- **Representatividade** (cards de representante): recebido **oficial** do representante (soma das unidades de comissão) ÷ **recebido do caixa da unidade do filtro** (Loja, incluindo reqs sem prescritor).
- No cabeçalho dos cards de **representante**: **com movimento** (linhas da grade no filtro), **ativos no painel** (carteira atual em `painel_medicos_representantes`) e **fora do atendimento** (ativos sem recebido/rejeitado na competência **no recorte das unidades de comissão** da loja — filial do filtro + filiais extras marcadas na Configuração Metas; RN-VIS-011). Movimento só em filial **não** marcada não tira o médico de “fora”. O card **Total** não exibe essas contagens.
- Faixa de desempenho **só nos cards de representante** (mesma competência do filtro): **Meta** (`visitacao_meta_representante`), **% Meta** (base oficial ÷ meta) e, se a competência **ainda estiver aberta** (hoje em America/Sao_Paulo dentro do mês), **Projeção** = `(base oficial ÷ dias realizados) × dias úteis do mês` e **% da projeção** (projeção ÷ meta). **Base oficial (única):** recebido de requisições (RN-VIS-008, unidades de comissão) **+** marca própria (RN-VIS-014). O card exibe as duas parcelas **separadas**; meta, % meta, projeção e comissão usam a **soma**. **Dias realizados:** dias úteis da competência com data **≤ último caixa CONFIRMADO** da unidade (mesmo critério do comercial / RN-COM-004), limitado ao fim da competência. Sem caixa confirmado no mês: 0 e não projeta. Sábado = **0,45**; feriado/domingo = 0. Competência futura: 0 e não projeta. Sem meta cadastrada: **Sem meta** (não 0%). O **Recebido** (requisições) já é ao vivo sobre `caixa_requisicoes_pagas` importadas. **Fechar mês de visitação** continua exigindo caixa CONFIRMADO no último DU (**RN-VIS-013**).
- **Faixa e comissão** no card do representante somente com **`visitacao-acompanhamento:comissao`**: faixa vigente em `visitacao_comissao_faixa` pelo **% da meta**; valor = `% da faixa × base oficial` (requisições + marca própria nas unidades de comissão). Com mês **aberto** (RN-VIS-013): também **Faixa proj.** e **Comissão proj.** pelo **% da projeção**, na **mesma linha**. Competência **fechada:** sem projeção; faixa/comissão vêm do retrato. Sem permissão, os campos não vêm na API.
- **Quadro de legenda** à direita da barra de filtros: **Último caixa fechado** + competência + chips **úteis** / **realizados** / **faltam** (mesmo padrão visual do acompanhamento comercial). Calendário pela unidade do filtro.
- Clique na linha ou no link **Detalhes** (coluna **Ações**, após Rejeitado) abre o detalhe: requisições pagas do caixa (com **série** quando houver `caixa_requisicao_formula`) e orçamentos rejeitados **da unidade do movimento**; permitido se a unidade for a do usuário **ou** o CRM estiver na carteira dele **e** a filial do movimento estiver nas **unidades de comissão** desse representante. **Valor Pago** do recebido é o da série/requisição (RN-VIS-008), não o total do cupom. Valores de **Recebido** em verde e **Rejeitado** em vermelho na grid.
- Impressão da listagem abre modal de opções: **Analítico** (detalhado, padrão) ou **Sintético** (resumo por representante/unidade); movimentos **Todos** (padrão), **Recebidos** ou **Rejeitados**. Analítico agrupa **Representante → Unidade** sem cards no topo; o rodapé de cada tabela alinha quantidade de médicos e totais nas colunas Recebido/Rejeitado. Impressão **oficial de comissão** (sintético fechado) usa o **recebido oficial** (soma das unidades de comissão).
- Impressão de **detalhes** (recebidos, rejeitados e totais) somente no modal do médico.

### RN-VIS-014 — Marca própria no acompanhamento de visitação

- **Objetivo:** reproduzir o relatório **Lista de Pacientes** (marca própria / revenda) do FormulaCerta, creditando produtos ao prescritor visitado — **não** ao operador de caixa (diferente do comercial RN-COM-003).
- **Universo:** `caixa_itens_erp` com `tipo_item = PRODUTO`, `pagamento_id` preenchido, **CRM + UF** preenchidos (`crm_medico` / `uf_crm_medico` vindos de `FC31110`, fallback `FC31100`). **Sem filtro de setor** — toda revenda com CRM conta como marca própria na visitação.
- **Valor:** `GREATEST(0, valor_liquido_item − valor_desconto_varejo)`. Eixo **`data_operacao`** na competência.
- **Card TOTAL {unidade}:** soma da loja (todos os produtos com CRM na unidade do filtro). Bloco **Marca própria** separado do Recebido de requisições.
- **Card do representante:** produtos cujo CRM+UF está no **painel** dele (`painel_medicos_representantes`), com venda nas **unidades de comissão** (RN-VIS-011). Bloco separado; entra na **base oficial** (RN-VIS-010).
- **Base única:** meta, % meta, projeção e comissão usam `recebido requisições + marca própria`. Representatividade permanece só sobre requisições ÷ caixa da loja (não inclui MP no denominador nem no numerador).
- Sync: o agente grava CRM/UF do item produto em `caixa_itens_erp` na importação do caixa (Atualizar Vendas). Dias sem reimport após o deploy não têm MP até atualizar o caixa.

### RN-VIS-011 — Metas mensais por representante

- Tela **`/visitacao/configuracao-metas`** (menu **Visitação → Configuração Metas**). Permissões **`visitacao-meta:read`** (visualizar) e **`visitacao-meta:update`** (editar valor da meta e copiar mês anterior). Novas permissões entram só no catálogo; atribuição é **manual** em Perfis.
- Filtros: **Unidade** (fixa se o usuário tem `unidade` cadastrada), **mês** (inclui **Todos**) e **ano** (**2026** a **2033**, padrão 2026). Com **Todos**, a grade lista os **12 meses** de cada representante no ano.
- Grade: somente funcionários da unidade filtrada que sejam **representantes do painel** (RN-VIS-005): **Filial do painel** (`painelContratoRepresentante` / cdcon) **e** **Código representante painel** (`painelCodigoRepresentante` / cdfun) preenchidos e maiores que zero.
- Campo **Meta** exibido como valor em R$. Sem meta: **Incluir**; com meta: **Alterar**; em edição: **Salvar** / **Cancelar**. Persistência em `visitacao_meta_representante` (unique `funcionarioId + anoMes`).
- Coluna **Unidades comissão** (entre Meta e Ações): checkboxes das filiais que entram na **grade**, no card, no total, na % meta, na projeção e na comissão. Só **marca/desmarca em Alterar ou Incluir**. A unidade do cadastro do representante é **obrigatória** (não desmarca). Persistência em `visitacao_representante_unidade_comissao` (**por funcionário**, vale para todos os meses). Sem linhas, o recorte é só a unidade do cadastro.
- Ao marcar/desmarcar unidades, a API **valida o painel** entre as filiais escolhidas: mesmo CRM+UF em **mais de uma** unidade = conflito. **Não bloqueia** o save. Coluna **Ações**: **Alerta (n)** abre o modal (médico, CRM, UF, unidades, representantes do ERP); **Reavaliar painel** recalcula e **some o alerta** se não houver mais conflito (após sync). No modal: **Imprimir** no padrão dos relatórios (logo, título centralizado, rodapé “Gerado em … por …”).
- Ação **Copiar mês anterior**: disponível só com um mês específico selecionado; replica as metas da competência anterior para os representantes ainda vinculados; valores já existentes no destino são substituídos. **Não** copia as unidades de comissão (são do cadastro do representante).
- **% da meta, projeção, faixa e comissão** no acompanhamento: **RN-VIS-010** / **RN-VIS-007**.

### RN-VIS-012 — Faixas de comissão por representante

- Tela **`/visitacao/configuracao-comissoes`** (menu **Visitação → Configuração Comissões**). Cadastro **por representante** (`funcionario_id`). Permissões: **`visitacao-comissao:read`** (visualizar), **`visitacao-comissao:create`** (incluir), **`visitacao-comissao:update`** (editar) e **`visitacao-comissao:delete`** (excluir). Atribuição **manual** em Perfis.
- Escopo: unidade do usuário logado (filtro fixo quando `usuario.unidade` está preenchida). Lista só funcionários **dessa unidade** com **cdcon** e **cdfun** do painel preenchidos (mesmo critério da RN-VIS-011).
- Persistência: `visitacao_comissao_faixa` (FK `funcionarioId`). Intervalos **sem sobreposição** **dentro do mesmo representante**; no máximo **uma** faixa sem teto (`percentualMetaAte` nulo), que deve ser a de maior início.
- Combo do representante: **nome (cdcon/cdfun)** sem rótulos, ex. `MARCOS ROBERTO VIEIRA (9999/99)`.
- Inclusão e edição **na grade**: **Incluir faixa** adiciona uma linha em edição; **Alterar** / **Salvar** / **Cancelar** / **Excluir** na coluna Ações. Botão **Carregar faixas padrão** (permissão **`visitacao-comissao:create`**): aplica 0–79,99% → 0%; 80–89,99% → 1%; 90–99,99% → 1,5%; 100–104,99% → 2%; 105% em diante → 2,5%. **Não** é automático. Se já houver faixas, pede confirmação e **substitui**.
- Visualização da faixa vigente e do valor em R$ no acompanhamento: **RN-VIS-010** (permissão **`visitacao-acompanhamento:comissao`**, distinta das permissões de cadastro).

### RN-VIS-013 — Fechamento mensal da visitação (retrato)

- **Chave:** competência **`ano + mês + unidade`**. Um fechamento trava **todos** os representantes da loja (99 e 199 são cadastros distintos; Inhumas fecha sem fechar Nerópolis). **Não** há freeze por `cdfun`.
- **Pré-condição:** o caixa da **mesma unidade** no **último dia útil da competência** está `CONFIRMADO` (**RN-CXA-009**). Último dia útil = último `YYYY-MM-DD` do mês com peso **> 0** no calendário da unidade (**RN-CAL-001**): seg–sex = 1; sábado só se `sabadoDiaUtil` (0,45 ainda libera o gate); domingo/feriado = 0. **Mensagem:** `Não é possível fechar a visitação: o caixa de {unidade} em {data} ainda não está confirmado.`
- **Exceção (backfill):** com permissão **`visitacao-fechamento:fechar-sem-caixa`** (além de **`visitacao-fechamento:fechar`**), o gate de caixa **CONFIRMADO** é ignorado — uso para competências em que o NEST ainda não era usado. Continua exigindo último dia útil no calendário. A API registra **warn** no log ao fechar sem caixa. Atribuição **manual** em Perfis (não há migração que conceda essa permissão).
- **Pré-condição — fórmulas:** pagas do período (DTEFE, excluídas cortesia `C` e tipo `N` sem fórmula) precisam ter `caixa_requisicao_formula` (RN-VIS-008 / RN-CXA-003). Se menos da metade tiver série, o Fechar **recusa** — senão o retrato congela crédito legado (série `0`). **Mensagem:** complemento de fórmulas incompleto; atualizar as vendas do período e só então fechar.
- **Estados:** competência **aberta** (sem linha em `visitacao_fechamento` ou após reabrir) calcula **ao vivo** o recorte PDF (RN-VIS-008) + projeção (RN-VIS-010). **Fechada:** a tela e a impressão oficial leem **somente o retrato**; sync do painel (`FC04200`) e reimport de caixa **não** alteram o mês fechado.
- **Retrato no fechar (não recalcular depois):** congela o **mesmo recorte da tela aberta** (paga + série = PDF analítico), para consulta, **avaliação posterior** e BI (evolução de representante/prescritor, ranking, queda/oscilação). Inclui: carteira da unidade (`painel_medicos_representantes` naquele instante); **todas** as linhas de médico da grade (unique `fechamento + CRM + UF + unidade do movimento`, com quantidades, `unidadeCarteira` e indicação); totais por representante com **recebido oficial** (soma das unidades de comissão), rejeitado, representatividade, meta, % meta, faixa, comissão, **quantidades** e **breakdown por filial** (`visitacao_fechamento_representante_unidade` + `unidades_comissao`); totais da loja e **blocos de outras filiais** do card TOTAL (`visitacao_fechamento_outra_unidade`). **Não** grava projeção (competência fechada não projeta). **Não** grava o detalhe cupom a cupom (o modal Detalhe **não congela**: continua lendo pagas/fórmulas **ao vivo**). **Não** usar só `painel_medicos_representantes_historico` (RN-REP-002 não registra entrada). Competência já fechada **antes** desta regra precisa **reabrir e fechar de novo** para ganhar o breakdown.
- **Reabrir:** apaga o retrato da competência; volta ao cálculo ao vivo; exige **`visitacao-fechamento:reabrir`**. Trilha de auditoria HTTP. Fechar exige **`visitacao-fechamento:fechar`** (e, se o caixa do último DU não estiver confirmado, também **`visitacao-fechamento:fechar-sem-caixa`**). Ver o status na tela usa **`visitacao-acompanhamento:read`**. Novas permissões só no catálogo; atribuição **manual** em Perfis.
- Persistência: `visitacao_fechamento` (unique `unidade + ano + mes`), `visitacao_fechamento_carteira`, `visitacao_fechamento_representante`, `visitacao_fechamento_representante_unidade`, `visitacao_fechamento_outra_unidade`, `visitacao_fechamento_medico`.

### RN-VIS-014 — Análise de Visitação (valor total + rejeitados)

- Tela **`/visitacao/analise`** (menu **Visitação → Análise**); permissão **`visitacao-analise:read`**. Nova permissão só no catálogo; atribuição **manual** em Perfis. Distinta do Acompanhamento (mês operacional / PDF — RN-VIS-007 a RN-VIS-013).
- **Fonte:** carteira e valores vêm do **retrato** (RN-VIS-013) — **não** usam o painel atual nem o mês corrente aberto.
- **Universo de competências:** todas as competências **fechadas** da unidade (**qualquer ano**). Chave `YYYY-MM` (ex. `2025-12`). Mês aberto **não** entra nas opções nem no filtro.
- **Filtro Ano (UI):** multi-select dos anos que possuem fechamento; **padrão = ano corrente** (se não houver fechamento no ano corrente, usa o ano mais recente disponível). Restringe as opções de Competência 1/2 e do multi-select de ranking — a API continua recebendo competências `YYYY-MM` explícitas.
- **Agregação por médico (todos os modos):** se o mesmo CRM+UF aparecer em **mais de uma unidade** no retrato (ex. INHUMAS + NERÓPOLIS), **soma** recebido e rejeitado de todas as linhas da competência — **não** sobrescreve unidade a unidade. Dimensão fixa desta tela = **médico** (CRM+UF).
- **Filtros comuns:** Unidade (escopo RN-VIS-003), Ano (multi), Representante (`funcionarioId`), Médico (picker multi-select com nomes exatos dos fechamentos da unidade — mesmo componente dos indicadores de orçamento, **somente ordenação alfabética**; vazio = todos; query `nomesMedico`), No Painel (`todos` / `sim` / `nao`).
- **Métrica** (combo; padrão **`valor`**): define o que as grades, Δ, ranking, evolução, gráficos e Excel exibem. Vale para **recebido e rejeitados**. Query `metrica=valor|quantidade|ticketMedio`. Campos da API (`valorMes1/2`, `valorPeriodo`, `serie`, `delta`, …) **carregam a métrica escolhida** (não há campos paralelos). Fonte no retrato: `recebido_loja` / `qtd_recebido` e `rejeitado_loja` / `qtd_rejeitado` (soma por CRM+UF).
  - **`valor`** — `SUM(valor)`; médico entra se valor &gt; 0 na competência/período; UI em R$.
  - **`quantidade`** — `SUM(qtd)`; entra se qtd &gt; 0; UI inteiro.
  - **`ticketMedio`** — `SUM(valor) ÷ SUM(qtd)` quando qtd &gt; 0; senão **null** (não entra como 0). No **período** (ranking/evolução Total): usa soma valor ÷ soma qtd do período — **não** média das médias mensais. Ranking: `valorMedia` fica **null** (ticket não é aditivo). UI em R$.
- **Modo de análise** (campo explícito — o layout **não** é inferido só pela quantidade de competências):
  - **`comparar`** — Δ entre **duas competências** (podem ser de anos diferentes) na métrica selecionada.
  - **`ranking`** — ranking absoluto no **período selecionado** (1 ou N competências fechadas, qualquer ano; **total** e **média** = total ÷ N, exceto ticket médio — só total do período).
  - **`evolucao`** — série mensal (coluna/barra por competência) na métrica; **mínimo 2** competências; ordenado por **Total** desc; ao abrir o modo, seleciona as **2 últimas** fechadas nos anos filtrados.
- **Exibição** (ortogonal ao modo; mesma resposta da API):
  - **`Dados`** — grades/planilhas (padrão) + Excel por card.
  - **`Gráficos`** — barras CSS por card: **Comparar** = par vertical c1/c2 por médico + Δ no rótulo; **Ranking** = barras **horizontais** (Total); **Evolução** = mesmo layout do Comparar (série + seta). Trocar só Exibição **não** refaz a busca se o `top` efetivo for o mesmo.
- **Qnt** (combo: 5 / 10 / 15 / 20 / 50 / Todos; padrão **10**): **limite de linhas** (`top`) — distinto da métrica quantidade. **Todos** omite `top`. Em **Gráficos**, **força no máximo 50** (Todos ou Qnt &gt; 50 → `top=50`; opção Todos fica desabilitada).
- **Endpoints:** `GET /visitacao/analise/opcoes` (competências fechadas de todos os anos + representantes + médicos distintos — resposta **leve**; `comAnalise=true` opcional e desaconselhado no bootstrap da tela) e `GET /visitacao/analise?modo=comparar|ranking|evolucao&metrica=…&…` (`top` opcional; `nomesMedico` opcional). A tela carrega **opções primeiro** (Ano/Competência/Médico) e a análise em chamada separada.
- **Fora de escopo nesta versão:** comparar período×período (N competências de cada lado), presets de trimestre/semestre, meta, comissão/faixa, motivos de rejeição, check-in/roteiro e cards de KPI.

#### Modo `comparar`

- **Objetivo:** evolução do **valor total recebido** e dos **rejeitados (orçamentos)** entre **duas competências fechadas**.
- **Seleção:** **Competência 1** (base) e **Competência 2** (referência); `c1` ≠ `c2` (formato `YYYY-MM`); ambas fechadas → senão **400**. Query: `modo=comparar&c1=2025-12&c2=2026-01` (modo omitido = comparar). Labels na UI: `Dezembro/2025`, `Janeiro/2026`.
- **Recebido:** por médico em cada competência, na **métrica** selecionada. Médico entra se tiver movimento na métrica em **pelo menos uma** das duas (ausente = 0 no Δ; ambos ausentes → fora). **Δ** = métrica(c2) − métrica(c1); **%** = Δ ÷ métrica(c1) × 100 (null se c1 = 0 ou null).
- **Rejeitados:** mesmo padrão na métrica sobre rejeitados; ordenado por **Δ desc** (aumentos **+** primeiro; empate por c2). Colunas: nome, c1, c2, Diferença e %. **Sem** representatividade. **Menos é melhor:** Diferença negativa = faixas de “crescimento” (bom); positiva = faixas de “queda” (ruim). Legenda única por |Diferença| (só em Dados).
- **UI:** filtros em **container** (Modo, Exibição, Métrica, Qnt, …) com botão **Atualizar** (refaz a busca; a análise também dispara ao mudar filtros, como antes). **Três cards na mesma linha** — maior crescimento, maior queda e **Rejeitados** (cabeçalho vermelho): **Dados** = grades + legenda (chips); **Gráficos** = por médico **duas barras verticais na cor do card** (c1 e c2) + **seta** c1→c2 e **Δ**. Cabeçalhos de competência **abreviados** (ex. `Ago/2026`). Limite por **Qnt**/`top`. **Excel** por grade (só em Dados) = lista **visível**.

#### Modo `ranking`

- **Objetivo:** ver **quem mais vendeu** e **quem mais rejeitou** no período escolhido — sem Δ entre competências.
- **Seleção:** multi-select de **1 a N** competências fechadas (qualquer ano). Query: `modo=ranking&competencias=2025-11,2025-12,2026-01` (lista não vazia; todas fechadas → senão **400**).
- **Agregação do período:** **total** = soma das competências selecionadas e **média** = total ÷ quantidade. Resposta: `agregacao: 'soma'`, `competencias: [{key,ano,mes,label}]`, por médico `valorPeriodo` (total) e `valorMedia`.
- **Entrada no ranking:** médico com recebido **ou** rejeitado &gt; 0 em **pelo menos uma** das competências (após agregação CRM+UF).
- **UI — dois cards na mesma linha** (Dados ou Gráficos conforme Exibição):
  - **Maiores vendas** — ordenado por total desc; colunas: nome, **Total**, **Média**. Sem Diferença/%, legenda ou cores de faixa. Gráfico = **barras horizontais** por Total.
  - **Mais rejeitados** — ordenado por total desc; colunas: nome, **Total**, **Média**. Cabeçalho vermelho. Gráfico = **barras horizontais** por Total.
- **Excel** por grade (Dados) = lista visível (nome, CRM, UF, representante, Total, Média).
- Abertura / troca de unidade: carrega **opções** leves e em seguida a análise automaticamente; **Atualizar** refaz a busca com os filtros atuais.

#### Modo `evolucao`

- **Objetivo:** acompanhar a **série** de valor total recebido e de rejeitados ao longo de **2 ou mais** competências fechadas (qualquer ano).
- **Seleção:** multi-select de competências (mín. **2**; senão **400**). Query: `modo=evolucao&competencias=2025-11,2025-12,2026-01`. Default ao entrar no modo / anos: **duas últimas** fechadas nos anos filtrados.
- **Agregação:** por médico (CRM+UF) e competência — **sem** somar meses na série; `serie[]` alinhada a `competencias`; **Total** = soma da série (`valorPeriodo`). Ordenação padrão por Total desc.
- **Entrada:** médico com recebido **ou** rejeitado &gt; 0 em **pelo menos uma** das competências.
- **UI — dois cards:**
  - **Recebido** — colunas: nome + cada competência + Total. Gráfico: mesmo layout do Comparar (valores, barras verticais na cor do card, seta/linha 1ª→última + Total).
  - **Rejeitados** — mesmo layout; cabeçalho vermelho.
- **Excel** (Dados) = lista visível com colunas por competência + Total.

---

## Comercial — Acompanhamento por vendedor

### RN-COM-001 — Vínculo funcionário × vendedor ERP

- Campo opcional em `funcionarios`: **`codigoVendedorErp`** (CDFUN do vendedor no caixa/orçamento).
- Preenchimento **manual** no cadastro de funcionário (seção **Integração ERP**).
- Unicidade por unidade: `(unidade, codigoVendedorErp)` quando preenchido.
- **Não** reutilizar `codigoFuncionarioErp` (produtividade) nem campos do painel médico (representante).
- Cadastro legado `vendedores` permanece para **vendas** (`usuario.vendedorId`); metas/comissões/card comercial usam **funcionário**.
- Campo opcional em `usuarios`: **`funcionarioId`** (FK para `funcionarios`, `ON DELETE SET NULL`). Aceita funcionário da **mesma unidade** do usuário (quando `usuario.unidade` está preenchida) com **`codigoVendedorErp` > 0** (card comercial) **ou** **`painelCodigoRepresentante` > 0** (Visitas Médicas / painel). Preenchimento no cadastro de usuário (combo **Funcionário vinculado**); a lista exibe **cargo — nome** (cargo de `folha_cargo.descricao` quando houver).
- Backfill da migration: `vendedores.cdVendedor` = `funcionarios.codigoVendedorErp` na unidade `COALESCE(usuario.unidade, vendedor.unidade)`. Sem casamento, `funcionarioId` fica nulo. **Não** usa `codigoFuncionarioErp`.

### RN-COM-002 — Escopo por unidade

- Usuário **com** `unidade` cadastrada: escopo fixo na própria unidade (mesmo critério folha/visitação — **RN-VIS-003** / **RN-007**).
- Movimentos considerados: **somente da unidade** do vendedor (caixa importado e orçamentos rejeitados da mesma filial).
- Usuário **sem** unidade: informa unidade no filtro.

### RN-COM-003 — Fonte do acompanhamento

- **Cards de vendedor — Manipulados (requisição):** recorte do relatório **Comissão de Vendedores / Terminal de Caixa** (coluna **VALOR TOTAL** da linha `(REC)`), com filtro **Considera Taxa = Não** por padrão. Se a unidade marcar **Considerar taxas** (`comercial_comissao_politica_unidade.considerarTaxas`), a base **não** abate `valor_taxa` (equivalente a Considera Taxa = Sim). Universo principal = `caixa_itens_erp` (`tipo_item = REQUISICAO`) **com** vínculo a `caixa_pagamentos_erp` (`pagamento_id` preenchido). Valor **por requisição** (todos os cupons da mesma req) = `LEAST(SUM(valor_liquido_item − valor_taxa_item), valor_pago_requisicao − valor_taxa_paga)` (piso 0; taxas zeradas se a flag estiver ligada) — evita creditar duas vezes a mesma paga quando a req aparece em mais de um cupom. Taxa do item vem de `FC31200.VRTXA` (`caixa_itens_erp.valor_taxa`); taxa da paga de `FC17000.VRTXA` (`caixa_requisicoes_pagas.valor_taxa`). O teto pela paga evita estouro quando o líquido dos itens (sem desconto de cupom) supera o pago. Eixo dos itens = **`data_operacao`**, da competência **até hoje** (prévia operacional; America/Sao_Paulo), limitado ao fim da competência — **não** exige caixa CONFIRMADO para entrar no card (**RN-CXA-010**). **Não** aplica teto `valor_formulas`. Exclui cortesia (`tipo_requisicao = C`). Atribuição ao vendedor por `caixa_requisicoes_pagas.codigo_vendedor` (não parte por `SERIER`). Sem paga/`codigo_vendedor`, o item **não** entra no acumulado do mês/projeção/comissão (a sync pode gravar o `nrrqu` no cupom mesmo sem paga, só para o Caixa Detalhado — RN-CXA-003). **Vendido hoje (prévia no dia aberto):** além da regra oficial, se a req do cupom **ainda não** tiver paga útil em `caixa_requisicoes_pagas`, soma o líquido do item (`valor_liquido_item − taxa`) atribuído por `caixa_itens_erp.codigo_vendedor_erp` (FC12100.CDFUNRE série 0, trazido na sync de itens). Assim o card acompanha o movimento do dia **antes** do Fechar Caixa no ERP. Quando a FC17000 nasce, a prévia deixa de contar aquela req (não duplica). **Não** altera visitação, mês, % meta, projeção nem comissão. **Paga sem item com pagamento no cupom:** se `caixa_requisicoes_pagas` tiver baixa do vendedor (não cortesia) e **não** existir item `REQUISICAO` daquela req **com** `pagamento_id` em `caixa_itens_erp`, o valor entra pela paga: `GREATEST(0, valor_pago_requisicao − valor_taxa)`, eixo **`data_pagamento`**, no mesmo teto de prévia (até hoje). Cobre (a) req só na FC17000 sem FC31200 (ex. 99774) e (b) item no cupom **sem** `pagamento_id` **com líquido &gt; 0** (ex. depósito TPPAG=4 / Uberaba — PDF de comissão credita a paga). Se já houver item **com** `pagamento_id`, a req entra só pelo universo principal (não duplica). **Cupom zerado (convênio de funcionário):** se existir item `REQUISICAO` da req e `SUM(valor_liquido_linha) = 0` (líquido da linha do cupom; `valor_liquido_item` pode trazer o bruto), a paga **não** entra nesse caminho na data da venda — evita creditar antecipado (ex. 101623/101617). O crédito ocorre **somente** pelo lote CONVENIO-DINHEIRO. **Convênios (flag da unidade):** se **Considerar convênios** (`considerarConvenios`) estiver ligado, soma também o lote CONVENIO-DINHEIRO de `caixa_pagamento_convenio_item` (origem FC17110 req / FC14200 revenda; valor = VRLIQ da linha, **nunca** SUM VRPAG do lote), eixo **`data_recebimento`**, creditando `codigo_vendedor` do lote. Trava anti-duplicidade: req já presente no lote **não** entra de novo pelo caminho Terminal/paga. Com a flag desligada, cupom zerado **não** entra na comissão (nem pela paga, nem pelo lote). Totais do fechamento de caixa **não** mudam (só enriquecimento — RN-CXA-005). Quantidade no card = **`N Reqs / M Fórmulas`**: Reqs = `numero_requisicao` distintas (incluindo paga sem item com pagamento); Fórmulas = `GREATEST(quantidade_formulas` da paga, linhas de item da req)` — alinhado ao QUANT da linha `(REC)` do PDF (residual possível de poucas linhas). **Revenda em Manipulados:** se a política do vendedor (`comercial_comissao_politica.codigosSetorRevendaManipulados`, tipo Manipulados, RN-COM-006) tiver setores, soma também itens `PRODUTO` desses setores (mesma fórmula da marca própria: pagamento + líquido − desconto varejo; operador de caixa = vendedor). **Lista vazia = não soma revenda**, só requisições. Setor em **Somam em Manipulados** (`codigosSetorRevendaManipulados`) conta **somente** em Manipulados (setor) — **não** entra no total, setores nem **outros** de Marca própria (evita duplicar no card). Se o mesmo código estiver também na lista de Marca própria, permanece só em Manipulados. O card do vendedor mostra as parcelas **requisições**, **setor**, **terceiros** e **total**. **Terceiros do vendedor:** `SUM(baixas.valorBaixa)` das vendas da unidade cujo `vendedores.cdVendedor` = `funcionarios.codigoVendedorErp` (mesmo código do sistema de produção / cdfun), eixo **`dataBaixa`** até **hoje** (prévia; mesmo teto dos manipulados ERP). O card usa o **nome do funcionário**; o cadastro `vendedores` só serve de ponte pelo código. Venda sem esse cruzamento **não** entra no card (continua no TOTAL da loja). Terceiros **entram** no % da meta, na projeção e na faixa; **não** entram no valor da comissão (RN-COM-008). **Não** segue o recorte da visitação (RN-VIS-008). Residual possível vs PDF: req ausente na sync (ex. só no ERP) ou filtros avançados do FormulaCerta ainda não modelados.
- **Cards de vendedor — Marca própria (produtos):** recorte do relatório **Comissão de Vendedores / Terminal de Caixa** com **Tipo de Venda = REVENDA** e **Considera Varejo com Desconto = Sim**. Universo = `caixa_itens_erp` (`tipo_item = PRODUTO`) **com** vínculo a `caixa_pagamentos_erp`. Valor = `GREATEST(0, valor_liquido_item − valor_desconto_varejo)`. Desconto de varejo vem de `FC31110.VRDSCV` (fallback `VRDSCG`), gravado em `caixa_itens_erp.valor_desconto_varejo`. **Não** abate `VRTXAG` (no PDF, Taxa=Não deixa o líquido do item). Atribuição ao vendedor via `codigo_operador_caixa` do pagamento, vinculado a `codigoVendedorErp` do funcionário. Sem operador, o valor **não** gera card. O card exibe **três** parcelas sempre: **setor(es)** (`comercial_comissao_politica.codigosSetor` — lista vazia = parcela **0**), **outros** (produtos fora da lista de MP **e** fora de `codigosSetorRevendaManipulados`) e **total** (setores + outros). Produtos dos setores que **somam em Manipulados** ficam **fora** do universo de Marca própria. O **total** define o **% da meta** e a **projeção**. A **comissão** usa a base dos **setores configurados**; sem lista, a base da comissão = **total**. Quantidade = soma de `quantidade` (unidades). Sem reimport do caixa após as colunas `codigo_setor` / `valor_desconto_varejo`, filtro e desconto não aplicam.
- **Total da loja (meta da loja):** eixo **`data_operacao`**, da competência **até hoje** (prévia; America/Sao_Paulo), limitado ao fim da competência — **inclui dias ainda sem Fechar Caixa** quando a sync já trouxe movimentos (**RN-CXA-010**). O card TOTAL de Manipulados exibe **quatro** parcelas: **requisições** (soma dos vendedores, mesma regra dos cards); **setor** da unidade (`codigosSetorRevendaManipulados` — lista vazia = 0); **terceiros** = `SUM(baixas.valorBaixa)` das vendas da unidade (`vendas.unidade`), eixo **`dataBaixa`**, até o mesmo teto de prévia; quantidade de terceiros = vendas distintas com baixa. **Total** = as três. Terceiros **entram** no % da meta, na projeção e na **faixa** da comissão; **não** entram no valor pago de comissão (RN-COM-008). A revenda extra do TOTAL usa a lista da **unidade**, não a soma das listas dos vendedores. **Marca própria** no card TOTAL = mesmas três parcelas do vendedor (setores da unidade / outros / total), com item `PRODUTO` **com** `caixa_pagamentos_erp` e `GREATEST(0, valor_liquido_item − valor_desconto_varejo)`. Setores em `codigosSetorRevendaManipulados` da unidade **não** entram na Marca própria (só em Manipulados setor). Sem setores na unidade, a parcela de setores fica **0** e o total = produtos de revenda com pagamento **exceto** os que somam em Manipulados. O **total** entra no % da meta e na projeção; a comissão (quando incidência loja) usa os setores se houver lista. O título do card (**TOTAL {unidade} R$ …**) soma Manipulados (com terceiros) + Marca própria **total**. Valores de dias sem caixa fechado são **prévia operacional**; o Fechar Caixa continua obrigatório na sequência correta (**RN-CXA-012**).
- **Rejeitados:** `orcamentos` com `status = REJEITADO` e **`codigoVendedor` preenchido**; eixo de data `dataOrcamento`. Sem vendedor no orçamento, **não entra**.

### RN-COM-004 — Acesso e cards

- Tela **`/comercial/acompanhamento`**; permissão **`comercial-acompanhamento:read`** (todos os cards da unidade + TOTAL).
- **Widgets na tela inicial** (módulo Perfis **Tela inicial → Home — Cards**; atribuição **manual**; independentes de `:read` — RN-014):
  - **Meu desempenho** — **`comercial-acompanhamento:home`**. Exige `usuario.funcionarioId`. Endpoint **`GET /comercial/acompanhamento/meu`** resolve **somente** o funcionário do JWT; não aceita `funcionarioId` na query; não devolve total nem colegas. Competência: omitida = mês corrente (America/Sao_Paulo); query opcional **`ano`/`mes`** (2026–2033, **sem** mês futuro) com setas ◀ ▶ no cabeçalho do widget (mesmo intervalo da tela). Comissão no widget só com **`comercial-acompanhamento:comissao`**. Cabeçalho com **Último caixa fechado**; ícones **i** e botão **Detalhes**; movimentos em **`GET /comercial/acompanhamento/meu/detalhe`** (mesma competência; fecha só no X). Link **Acompanhar** só com `:read`. Sem vínculo de funcionário, a seção explica cadastro incompleto.
  - **Resumo da unidade** — **`comercial-acompanhamento:home-unidade`**. Endpoint **`GET /comercial/acompanhamento/unidade`**: com escopo de unidade no usuário → **1** card; sem unidade (gestão) → **um card por unidade** do enum, em **linha** (min-width ~300px). Card resumido: nome da **unidade** (sem prefixo TOTAL) + último caixa + **Total geral** (meta / realizado / projetado; anel junto de cada valor). Botão **Ver mais** abre modal com o card total completo (Resultados / Metas / Análise, sem bloco de vendas do dia) e **Detalhes** via **`GET /comercial/acompanhamento/unidade/detalhe?unidade=`** (mesma permissão; fecha só no X). **Não** libera colegas nem a tela `:read`. Comissão **não** aparece no card total. `:home` **não** implica `:home-unidade` e vice-versa.
- Filtros: **Unidade**, **competência** (mês/ano 2026–2033, com setas para o mês anterior e o próximo, no mesmo padrão da visitação — RN-VIS-009) e **Vendedor** (multi-select com checkboxes).
- Cards: **TOTAL {unidade}** (ex. `TOTAL INHUMAS`) + **um card por vendedor vinculado** (funcionário da unidade com **`codigoVendedorErp` > 0** no cadastro). Movimento de caixa/orçamento **sem** esse vínculo **não** gera card nem linha. No card da loja, o valor no título (`TOTAL INHUMAS R$ …`) é a **soma de Manipulados (com terceiros) + Marca própria** (RN-COM-003). Layout: **um card por linha**, centralizado (max-width ~1360px), no desktop e no celular (mesmo tamanho, inclusive o TOTAL). No TOTAL, as três bases de Metas (**Total geral**, Manipulados e Marca própria) ficam na **mesma linha** no desktop. Manipulados em **quatro** parcelas (requisições, setor, terceiros e total; em telas estreitas grade 2×2). No card do vendedor, **quatro** parcelas (requisições, setor, terceiros pelo código ERP do funcionário e total). **Marca própria** em **três** parcelas (setor(es), outros e total — sem lista, setor = 0). Abaixo: rejeitado. Em **Metas**, a barra de progresso de Manipulados é **verde escuro**; a de Marca própria **azul escuro** (verde ao atingir 100%); rejeitado em **vermelho escuro** (tons sóbrios). **Legenda** no filtro: **último caixa fechado** da unidade (`dataUltimoCaixaFechado`, status CONFIRMADO), competência, **dias úteis** (mês civil inteiro com peso RN-CAL-001, feriados/domingo = 0), **dias realizados** (início da competência até o **último caixa CONFIRMADO** da unidade, descontando feriados; sem caixa = 0) e **dias que faltam** (`diasUteisMes − diasRealizados` = após o último caixa até o fim do mês, descontando feriados). **Não** usa “hoje” como teto desses três indicadores. O card da loja usa a **meta da loja** (RN-COM-007); se não cadastrada, soma as metas dos vendedores. Sem meta: **Sem meta** (não 0%). O filtro **Vendedor** é multi-select (**TOTAL {unidade}** + vendedores, com Marcar/Desmarcar todos). **Vazio** ou **todos marcados** = TOTAL + todos os vendedores. Recorte parcial: só as opções marcadas (TOTAL e/ou vendedores). Cards, Excel e **relatório de comissão** respeitam o mesmo filtro (comissão só lista vendedores marcados). Cabeçalho do card: **nome da unidade/vendedor em destaque**, bloco **Último caixa fechado** da unidade (dataUltimoCaixaFechado, DD/MM/YYYY; sem caixa = —), badges de ranking nos vendedores (**1º Lugar**, **2º Lugar**… por Manipulados e Marca própria, critério da unidade — RN-COM-005), **Total vendido** (Manipulados com terceiros + Marca própria) e botão **Detalhes** (também no card TOTAL da unidade). O clique no card **não** abre o modal; só o botão. O modal de detalhe **só fecha no X** (não fecha no overlay nem no Esc) e **não** replica o resumo do card (Resultados/Metas/Análise) — só as seções de movimentos. No modal, filtro opcional por **dia ou intervalo** (dataInicial / dataFinal, YYYY-MM-DD) **dentro da competência**; vazio = mês inteiro. Datas fora da competência ou início > fim → erro de negócio. Cabeçalhos das seções, total vendido, impressão e Excel usam o recorte filtrado. Endpoints: **GET /comercial/acompanhamento/detalhe**, **…/meu/detalhe** e **…/unidade/detalhe**. A linha da grade continua abrindo o detalhe. O card separa **Resultados**, **Metas** e **Análise e desempenho** em blocos **recolhíveis** (na tela de acompanhamento: Resultados, Metas e Análise **fechados** por padrão; no card da tela inicial: só **Análise e desempenho** aberto; o título com chevron expande/recolhe). Em Análise (loja e vendedor): **falta no mês** e **meta do dia** (ritmo restante = falta ÷ `diasRestantes`, `diasRestantes = diasUteisMes − diasRealizados`) para **100%** e para o **topo da faixa** (maior `percentualMetaDe` do vendedor; na loja **105%** fixo). No dia corrente da competência aberta: **vendido hoje** (`data_operacao` = hoje) e **falta hoje** (`max(0, metaDoDia − vendidoHoje)`), com destaque visual quando &gt; 0. No card **TOTAL** da unidade, o bloco Metas exibe ainda um terceiro card **Total geral** na **mesma linha** que Manipulados e Marca própria (à esquerda): **Realizado** = recebido Manipulados + Marca própria; **Projetado** = soma das projeções (só com competência aberta); **Meta** = soma das metas das duas bases quando ambas estão cadastradas; se só uma existir, mostra essa meta como **parcial**; se nenhuma, **Sem meta**. % realizado e % projetado = valor ÷ meta × 100. Sem comissão/bônus no Total geral (nem no card TOTAL). Cada base em Metas (Manipulados e Marca própria) mostra a **meta** no cabeçalho e duas colunas: **Realizado** (valor, % da meta e comissão do realizado) e, com competência aberta, **Projetado** (valor projetado, % da meta e comissão da projeção; base de dias = últimos caixa CONFIRMADO). No **Projetado**, ícone **i** detalha a conta: realizado, dias realizados, valor médio/dia, dias úteis do mês, dias restantes e o projetado (`(realizado ÷ dias realizados) × dias úteis`). Com `comercial-acompanhamento:comissao`, o título de cada coluna traz a **% da faixa** ao lado (**Realizado (0%)**, **Projetado (1,25%)**). Comissão só com essa permissão e fora do card TOTAL. Competência fechada omite a coluna Projetado. O detalhe do TOTAL usa o recorte da loja (requisições dos vendedores vinculados, setor e marca própria da unidade, terceiros da loja). Ícone **i** em Manipulados detalha as parcelas; em Marca própria do TOTAL, os setores da unidade. O resumo do modal replica o layout do card (Manipulado requisições / setor com código / terceiros / total, marca própria, rejeitado, meta e comissão). **Manipulado (Requisições)**, **Manipulado (Setor {código})**, **Manipulado (Terceiros)**, **Marca própria (setor(es))**, **Marca própria (outros)** e **Orçamentos rejeitados** abrem **fechados**, com quantidade e total no cabeçalho; o clique expande as linhas. Setor de Manipulados = itens `PRODUTO` dos códigos da política de Manipulados. Marca própria no detalhe separa itens dos setores configurados e os demais (mesmo critério do card; sem lista, setor fica vazio e outros = total). Terceiros: uma linha por baixa (data da baixa, protocolo, data da venda, cliente e **valor da baixa no período** — não o `valorPago`). **Imprimir** pede **Resumido** (só totais) ou **Detalhado** (totais + linhas). Excel e impressão usam o mesmo recorte (RN-COM-003).
- **Exportar Excel:** botão com ícone após o filtro **Vendedor** (permissão de leitura). Gera planilha da grade visível (vendedores + linha Total), incluindo comissão/bônus só com **`comercial-acompanhamento:comissao`**.
- **Relatório de comissão:** botão **Fechamento Comissão** ao lado do Excel, só com **`comercial-acompanhamento:comissao`**. Abre modal largo com **duas** listas dos **vendedores filtrados**: (1) **Comissões** — Vendedor, Comissão/Bônus Marca própria, Comissão/Bônus Manipulados e Total; (2) **Classificação e %** — por base (**Marca própria** / **Manipulados**), com subcolunas Posição (badges RN-COM-005), % Meta e % Comiss. (faixa). Rodapé com totais monetários na 1ª lista. Se o **último dia** da competência ainda **não** tiver caixa CONFIRMADO (`dataUltimoCaixaFechado` &lt; fim do mês), o badge **Mês ainda não fechado** aparece após o título (modal e impressão). **Imprimir** e **Excel** (duas abas) no modal. Não inclui o card TOTAL da loja (sem comissão no TOTAL — RN-COM-004).
- Faixa, comissão e bônus (manipulados e marca própria separados) exigem **`comercial-acompanhamento:comissao`**. Comissão percentual = `% da faixa × valor da incidência` (RN-COM-008). Bônus = `valorBonus` da faixa atingida, zerado se a trava da loja não for cumprida. Sem permissão, esses campos não vêm na API.

### RN-COM-005 — Metas mensais por vendedor (duas bases)

- Tela **`/comercial/configuracao-metas`**; permissões **`comercial-meta:read`** / **`comercial-meta:update`**.
- Grade: funcionários da unidade com **`codigoVendedorErp` > 0**.
- **Duas metas** por vendedor/competência: **Manipulados** (`REQUISICAO`) e **Marca própria** (`MARCA_PROPRIA`), persistidas em `comercial_meta_vendedor` (unique `funcionarioId + anoMes + tipoBase`).
- **Meta da loja** (RN-COM-007) no topo da mesma tela, na competência filtrada.
- **Critério de ranking** da unidade (combo no painel Meta da loja): **% da meta** (default) ou **Valor (R$)**. Persistido em `comercial_comissao_politica_unidade.criterioRanking`. Ranqueia só vendedores com meta na base; empates compartilham a mesma posição (próximo pula). Badge no acompanhamento exibe só **Nº Lugar**.
- Ação **Copiar mês anterior**: replica metas da loja e ambas as bases dos vendedores ainda vinculados. No diálogo, informa **% de aumento de Manipulados** e **% de aumento de Marca própria** (0 = copia o valor). Destino já cadastrado é substituído. Fórmula: `valorOrigem × (1 + % / 100)`, arredondado em 2 casas.

### RN-COM-006 — Faixas de comissão por vendedor e tipo

- Tela **`/comercial/configuracao-comissoes`**; permissões **`comercial-comissao:read/create/update/delete`**.
- Cadastro **por vendedor** nas duas bases (Manipulados e Marca própria). Ao selecionar o vendedor, a tela exibe **os dois cards ao mesmo tempo**, com **resumo** das faixas e da regra. O botão **Configurar faixas** abre o modal com a tabela (incluir, alterar, excluir e carregar padrão). Inclusão e alteração de uma faixa usam o modal **Incluir faixa** / **Alterar faixa**. Persistência: `comercial_comissao_faixa`.
- Cada faixa tem **% de comissão** e **bônus em R$** (`valorBonus`, default 0). Ao atingir a faixa no acompanhamento, o bônus é **somado** ao valor da comissão daquele tipo.
- Mesmas regras de intervalo da **RN-VIS-012** (sem sobreposição dentro do mesmo vendedor+tipo). Botão **Carregar faixas padrão** (permissão **`comercial-comissao:create`**) **não** é automático; se já houver faixas do tipo, pede confirmação e **substitui**. Faixas padrão nascem com bônus **R$ 0,00**.
- Botão **Carregar faixas pendentes** (dentro do modal **Configurar Comissões**; mesma permissão **`comercial-comissao:create`**) aplica o padrão de **Manipulados** e **Marca própria** a todos os vendedores da unidade que **ainda não** tiverem faixa naquela base. **Não substitui** faixas já cadastradas. Endpoint `POST /comercial/comissoes/carregar-padrao-pendentes`.
- Botão **Relatório** (ao lado de **Configurar Comissões**; permissão **`comercial-comissao:read`**) abre o relatório das configurações da **loja** e de cada **vendedor** (setores, incidência, trava, convênios/taxas e contagem de faixas). Endpoint `GET /comercial/comissoes/relatorio-config?unidade=`. Impressão pelo botão **Imprimir** do modal.
  - **Manipulados:** 0–79,99% → 0%; 80–89,99% → 1%; 90–99,99% → 1,25%; 100–104,99% → 1,35%; 105% em diante → 2%.
  - **Marca própria:** 0–79,99% → 0%; 80–89,99% → 1,5%; 90–99,99% → 2%; 100–104,99% → 2,5%; 105% em diante → 3,5%.
- **Setores da marca própria (vendedor):** no modal **Configurar regra** de Marca própria, campo **Setores da marca própria** — lista de códigos do FormulaCerta (ex. `276, 330` = HEALTHLINE e ARTESANAL). Persistido em `comercial_comissao_politica.codigosSetor` (só `tipoBase = MARCA_PROPRIA`). **Vazio** = o card do vendedor soma **todos** os produtos de revenda. **Preenchido** = filtra `caixa_itens_erp.codigo_setor` (RN-COM-003). Salvamento pelo botão **Salvar regra**.
- **Setores da marca própria (unidade):** ao selecionar a unidade em **`/comercial/configuracao-comissoes`**, botão **Configurar Comissões** abre o modal. Campo **Marca própria**. Persistido em `comercial_comissao_politica_unidade.codigosSetor` (unique por unidade). **Preenchido** = o card **TOTAL** exibe só essa marca própria; o **% da meta** e a projeção da loja nessa base usam o mesmo valor. Ícone **i** lista os setores. **Vazio** = todos os produtos de revenda. Salvamento pelo botão **Salvar** no modal. A tela exibe um **resumo** desses setores abaixo da unidade. O botão **Aplicar aos vendedores** grava a unidade e copia as listas para os vendedores vinculados (confirmação: **todos**, substituindo listas já cadastradas, ou **somente quem não tem**, preenchendo lista vazia/sem política). Não altera incidência nem trava da loja.
- **Setores de venda de marca própria que somam em Manipulados (vendedor):** no modal **Configurar regra** de Manipulados, campo **Setores de venda de marca própria que somam em Manipulados**. Persistido em `comercial_comissao_politica.codigosSetorRevendaManipulados` (`tipoBase = REQUISICAO`). **Vazio** = o card soma **somente requisições**. **Preenchido** = soma também `PRODUTO` desses setores no Manipulados (RN-COM-003) e **retira** esses setores do total/outros de Marca própria. Salvamento pelo botão **Salvar regra**.
- **Setores de venda de marca própria que somam em Manipulados (unidade):** no mesmo modal **Configurar Comissões**, campo **Setores de venda de marca própria que somam em Manipulados**. Persistido em `comercial_comissao_politica_unidade.codigosSetorRevendaManipulados`. **Vazio** = o TOTAL de Manipulados é só a soma das requisições dos vendedores. **Preenchido** = soma a revenda desses setores no Manipulados do TOTAL e **exclui** esses setores da Marca própria do total. Ícone **i** no rótulo Manipulados detalha as parcelas. Salvamento pelo botão **Salvar setores** no modal. O **Aplicar aos vendedores** copia essa lista para `tipoBase = REQUISICAO` de cada vendedor, no mesmo critério de alcance da marca própria.
- **Considerar convênios / Considerar taxas (unidade):** no mesmo modal **Configurar Comissões**, checkboxes persistidos em `comercial_comissao_politica_unidade.considerarConvenios` e `considerarTaxas` (default **false**). **Convênios** inclui o lote CONVENIO-DINHEIRO no acompanhamento e no card de unidade da home (RN-COM-003) — mesmos totais. **Taxas** deixa de abater `valor_taxa` na base de Manipulados. Não alteram totais do fechamento de caixa. O **acompanhamento** (e a home) usa as flags da **unidade** só no cálculo; **não** exibe chips Sim/Não nos cards.
- **Considerar convênios / Considerar taxas (vendedor):** mesmos campos em `comercial_comissao_politica` (as duas bases ficam alinhadas). O botão **Aplicar aos vendedores** copia setores **e** essas flags. Também editáveis no modal **Configurar regra** de cada base. Servem de cópia/configuração do vendedor (relatório); o cálculo do acompanhamento continua pela unidade.

### RN-COM-007 — Meta mensal da unidade (loja)

- Mesma tela **`/comercial/configuracao-metas`** (bloco **Meta da loja** acima da grade de vendedores), visível quando um **mês** está filtrado.
- **Duas metas** por unidade/competência: Manipulados e Marca própria, persistidas em `comercial_meta_unidade` (unique `unidade + anoMes + tipoBase`).
- **Copiar mês anterior** também replica as metas da loja, com os mesmos % de aumento.
- No acompanhamento, o card **Total** usa a meta da loja cadastrada. Se ainda não houver, cai na soma das metas dos vendedores. O **% da meta da loja** de manipulados usa o total com terceiros (RN-COM-003); o de marca própria usa o **total** (setores + outros). A projeção do Total segue a mesma base.

### RN-COM-008 — Incidência e trava da loja na comissão

- Configurada na **Configuração Comissões**, por vendedor e tipo de base, no modal **Configurar regra**. O card exibe um resumo (incidência, trava e setores) do que está salvo. Persistência: `comercial_comissao_politica` (unique `funcionarioId + tipoBase`). Sem cadastro: incidência **próprias** e **sem trava**.
- **Incidência:** **Vendas próprias** (requisições + setor do vendedor — RN-COM-003, **sem** terceiros; em marca própria, **setores configurados** ou o **total** se a lista estiver vazia) ou **Vendas da loja** (requisições + setor da loja, **sem** terceiros; em marca própria, setores da unidade se houver, senão o total).
- **Trava:** campo **Só pagar se a loja atingir (%)**. Vazio = paga sempre. Preenchido (ex.: 100) = zera comissão e bônus daquela base se o % da meta da **loja** (RN-COM-007; manipulados = total da loja **com** terceiros, marca própria = **total** setores + outros) for menor que o informado.
- A faixa (RN-COM-006) continua definindo o % e o bônus. O % comparado à faixa usa o **total** da base (manipulados **com** terceiros; marca própria = setores + outros). Comissão = `% da faixa × valor da incidência` (manipulados **sem** terceiros; marca própria = setores configurados, ou o total se não houver lista). Terceiros e “outros” de marca própria mudam a faixa; não entram no valor pago quando há setores configurados.

### RN-COM-009 — Análise comercial (vendedor ou unidade)

- Tela **`/comercial/analise`** (menu **Comercial → Análise**); permissão **`comercial-analise:read`**. Nova permissão só no catálogo; atribuição **manual** em Perfis. Sem migration em `perfil.permissoes`. Atalho da home segue o checklist (id `comercial-analise`).
- **Widget na home** (módulo Perfis **Tela inicial → Home — Cards**): **`comercial-analise:home`**. Independente de `:read` (`:home` **não** implica `:read` e vice-versa). Endpoint enxuto **`GET /comercial/analise/home`**: reusa o cálculo do modo **`semanas`** (base **Total vendido**, métrica **valor**, dimensão **vendedor**). Escopo de unidade no usuário → **1** card; **sem** unidade (gestão) → **um card por unidade** do enum, em linha (mesmo padrão visual compacto do resumo da unidade / desempenho, ~390px). Compara as **duas últimas semanas fechadas** (segunda–domingo **completas**; a semana corrente em andamento **não** entra), **sem** cortar no mês — evita pedaços tipo `1 a 1`. Rótulo padronizado: `19 a 25 Out vs 26 Out a 01 Nov` (dias com zero; mês abreviado). Se não houver semana anterior, **não inventa Δ** (crescimento/queda em branco) e ainda mostra rejeitado da semana foco. Em cada card: nome da loja, comparativo (crescimento / queda / rejeitados) e botão **Abrir análise** só com `:read` → `/comercial/analise?unidade={loja}&modo=semanas&leitura=comparar&competencia=YYYY-MM&s1=&s2=` (mesmo recorte das **duas semanas fechadas** do card; base Total vendido / métrica valor / dimensão vendedor). Na gestão a tela já abre com essa unidade e todos os vendedores marcados; com escopo fixo a unidade continua travada. **Não** traz meta, projeção, comissão, ranking, evolução mensal, ticket, quantidade, grade de vendedores, gráficos, Excel nem filtros.
- **Interação** alinhada à análise de visitação (RN-VIS-014): modos `comparar` | `ranking` | `evolucao` | `semanas`; exibição `Dados` | `Gráficos` (trocar exibição não refaz a busca); filtros em container com **Atualizar**; abrir a tela ou trocar unidade carrega `/opcoes` e depois a análise. Enquanto `/opcoes` ou a análise carrega: **modal de status bloqueante** (`nao-clicavel`), filtros e **Atualizar** desabilitados — impede disparar a busca várias vezes. **Sem** combo Qnt, **sem** `top` e **sem** teto de linhas ou de gráfico. Excel só em Dados, da lista completa do recorte (nome do vendedor ou rótulo `TOTAL {unidade}`).
- **Escopo de unidade (filtro):**
  - Usuário **com** `usuario.unidade` (ou vínculo único): unidade **já setada e travada**; ordem **Unidade → Ano → Modo → Dimensão → …**; carrega o padrão em seguida.
  - Usuário **sem** unidade (gestão; futuro N unidades): ordem **Ano → Modo → Dimensão → Unidade(s) → …**. Em **Dimensão = Unidade**, o filtro vira **multi-select** (marcar lojas; padrão = todas do escopo; nenhuma = lista vazia). Em **Dimensão = Vendedor**, continua select **único** (obrigatório). Calendário (`/opcoes`) carrega sem unidade; vendedores só após escolher a loja.
- **Dimensão** (combo exclusivo; padrão **Vendedor**; depois do Modo): `vendedor` | `unidade`. As duas análises **não** misturam linhas na mesma grade.
  - **Vendedor:** funcionário da **uma** unidade selecionada com **`codigoVendedorErp` > 0**. A linha nunca é prescritor, médico, CRM ou UF. O card **TOTAL** da loja **não** entra. Filtro **Vendedor** (multi-select) aparece; ao carregar as opções, todos vêm marcados e a análise dispara em seguida. Só os marcados entram (nenhum marcado = lista vazia). Números via `listarItensVendedoresNoIntervalo`.
  - **Unidade:** **uma linha por loja marcada** = card **TOTAL** daquela loja (RN-COM-003: setor/terceiros da unidade — **não** é a soma dos vendedores). Filtro **Vendedor** some. Query `unidades=` (vazio = nenhuma; omitido = todas do escopo). Números via `obterItemTotalLojaNoIntervalo` em paralelo. **Sem** linha “TOTAL geral” somando lojas.
- **Números:** os mesmos do acompanhamento (RN-COM-003), por competência `YYYY-MM` e pela dimensão escolhida. **Sem** retrato e **sem** fechamento mensal. **Sem** comissão, faixa, meta ou projeção nesta tela.
- **Bases** (combo; padrão **Total vendido**): mesmas parcelas do RESULTADOS do card (RN-COM-003), sem misturar. **Manipulado:** `manipuladosRequisicoes` (`valorRequisicaoPura` / `quantidadeRecebidoRequisicao`) · `manipuladosSetor` (`valorRevendaManipulados` / `quantidadeRevendaManipulados`) · `manipuladosTerceiros` (`valorTerceirosManipulados` / `quantidadeTerceirosManipulados`) · `manipulados` = total (`valorRecebidoRequisicao` / `quantidadeRecebidoRequisicao`). **Marca própria:** `marcaPropriaSetores` · `marcaPropriaOutros` · `marcaPropria` = total. **Total vendido** = Manipulado (total) + Marca própria (total). Códigos de setor no rótulo do card podem diferir por vendedor; o combo usa rótulos genéricos `(setor)`. **Rejeitados** = `valorRejeitado` / `quantidadeRejeitado` do mesmo card, na mesma métrica, **independente** da base.
- **Métrica** (combo; padrão valor em R$): `valor` | `quantidade` | `ticketMedio`. Ticket = valor da base ÷ quantidade da mesma base. Quantidade 0 → **null** (não 0). Não é a média dos tickets dos meses ou das semanas. No ranking e na evolução em ticket, a coluna **Média** fica vazia; o total do período = soma do valor ÷ soma da quantidade. Denominador = a quantidade da base escolhida (acima); Rejeitados = `quantidadeRejeitado`.
- **Competências:** de 2026 até o mês corrente em America/Sao_Paulo, **somente meses com movimento** na(s) unidade(s) do escopo/filtro (itens pagos de caixa, orçamentos rejeitados ou baixas de terceiro). Mês sem informação **não** entra no combo. Mês corrente com movimento entra rotulado como **prévia**. Mês futuro não entra. Ano é multi; padrão = ano corrente (entre os que tiverem competência listada).
- **Modo `semanas`:** analisa as semanas de **uma competência** escolhida (combo **Mês**; lista = competências com movimento, filtradas pelo Ano). **Padrão** = última competência com movimento no escopo (ex.: out/2026 se nov estiver zerado) — não força o mês civil corrente vazio. Query `competencia=YYYY-MM` (omitido = mesma regra do padrão). `/opcoes` devolve `competenciaSemanas` + `semanas` da competência (query opcional `competenciaSemanas`). Semana = segunda a domingo, cortada no mês; a primeira e a última podem ser parciais; o rótulo é o intervalo real (`1 a 4 de Out`). Só no mês corrente a semana que contém hoje vai até hoje e fica **prévia**; competências fechadas não têm prévia. Semanas que começam depois de hoje não entram. Dentro do modo: **comparar** duas semanas (Δ e %; cards maior crescimento, maior queda e Rejeitados) ou **evolução** (série cronológica, uma coluna por semana). O **Total** da evolução semanal é uma chamada do mês inteiro (o mesmo recorte do card), não a média dos tickets das semanas. O widget da home (`:home`) continua nas **duas últimas semanas do mês corrente** (independente do padrão da tela).
- **Fechamento das semanas com o card:** a união das semanas de **venda** é `[dia 1, hoje]` (o teto do acompanhamento). A união dos **rejeitados** é `[dia 1, fim do mês]`, porque o card não corta `dataOrcamento` em hoje — o restante do mês entra na semana prévia. Quantidade fecha com o card. O valor de cada semana passa pelo mesmo `round2` do card; a soma dos valores já arredondados pode diferir centavos do mês arredondado uma vez. O total exibido na evolução semanal usa a chamada única do mês, sem fórmula paralela.
- **Endpoints:** `GET /comercial/analise/opcoes` (leve; unidade opcional; devolve `unidadesDisponiveis` + `escopoFixo`) e `GET /comercial/analise?modo=…&dimensao=vendedor|unidade` (`unidade` no vendedor; `unidades` na dimensão unidade).

---

## Calendário (Sistema)

### RN-CAL-001 — Feriados e sábado útil por unidade

- Tela **`/sistema/feriados`** (menu **Sistema → Feriados**). Permissões **`feriado:read`**, **`feriado:update`**, **`feriado:import`**, **`feriado:delete`**. Catálogo antigo `producao-feriado:*` foi retirado; quem gerencia a tela precisa da permissão nova no perfil.
- Feriados continuam **por unidade** na tabela `producao_feriado` (unique `unidade + data`). Produção (tempo útil da RN-PCP-007/010) **continua lendo** esses registros; a aba Feriados saiu de **Produção → Configuração**.
- Inclusão manual, exclusão e importação nacional (Brasil API) reutilizam o painel existente.
- **Sábado é dia útil:** checkbox **por unidade** em `calendario_unidade.sabadoDiaUtil` (default **false**). Independente da jornada de produção. Na **visitação** e no **comercial** (projeção da RN-VIS-010 / RN-COM-004), sábado marcado vale **0,45 dia útil**; feriado no sábado zera o dia.

---

## Etapas de produção (SLA resumo)

### RN-PCP-001 — Importação de etapas de produção (SLA resumo)

- Origem: SQL validado `producao_etapas_sla_resumo.sql` via agente (`POST /api/v1/producao/etapas-resumo`).
- Persistência: tabela `producao_etapas_resumo`; chave upsert: `unidade + filial + requisicao + formula + cod_etapa`.
- Filtro de movimentos: data do evento PCP (`p.data` na FC12500). Alteração só de retirada no ERP (`FC12100.dtret` / `hrret`) **não** inclui a fórmula no lote incremental — `dataRetirada` / `horaRetirada` no PostgreSQL só atualizam quando a fórmula entra no lote (próximo movimento PCP, importação manual no período com movimento, etc.). O filtro (período ou watermark) define **quais fórmulas** entram no lote (`formula_touch`: requisição + série com ao menos um movimento no intervalo); para cada fórmula selecionada, o agente importa **todas** as etapas (`cdetapa`) com movimento na `FC12500`, calculando **1º `01` / 1º `02` / encerramento ≠ `01` entre todos os `tppcp`** da mesma etapa (uma linha por `cod_etapa` no payload). Fila (`emAndamentoFila`): último movimento **por `tppcp`**; merge OR no backend quando houver mais de um ciclo. Série (`serier`): normalização numérica (`9` = `09`) **apenas** em `formula_touch` e coluna `formula` exportada; joins internos usam `serier` bruto (desempenho Firebird).
- **Retirada (painel/acompanhamento):** `dataRetirada` = `COALESCE(FC12100.dtret, FC12100.dtentr)`; `horaRetirada` = `FC12100.hrret`. Ao upsert, replicada em **todas** as linhas da mesma req+fórmula no lote. Remarcação sem movimento PCP: **RN-PCP-012**.
- **Importação manual:** `POST /sincronizacao/producao-etapas/importar` com `unidade`, `dataInicio`, `dataFim`; upsert idempotente; **não** altera `ultimaModificacaoProducaoEtapas`; **não** consulta exclusões FC01M20 (carga em tabela limpa ou reimportação completa). Disparo pela aba **Configuração → Importação** (modal *Buscar etapas por período*). Para remover restos locais antes de reimportar, ver **RN-PCP-011**.
- **Importação automática:** integrada à sync geral quando `ultimaModificacaoProducaoEtapas` estiver configurada; filtra movimentos com **overlap configurável** (`sincronizacao_config.overlapDiasProducaoEtapas`, padrão **5** dias, 0–90) antes do watermark (e limite de hora `>=` no dia do corte) para não deixar lançamentos na borda do ciclo; **antes** do upsert incremental, aplica **RN-PCP-008** e **RN-PCP-012** na mesma janela de lookback; ao concluir, atualiza watermark com hora do processamento (America/Sao_Paulo) **somente se** exclusões e agendamento concluírem sem erro — se 008/012 falharem, o watermark **não** avança (próximo ciclo reprocessa a janela). O intervalo do scheduler **não** é o problema — o corte estrito sem overlap era o que exigia reimportação mês−1.
- **Logs da sync (UI):** registros em `sincronizacao_log_erro` consultáveis em **Configuração → Sincronização** (modal **Logs**, com limpeza). Por agente, **`nivelLogSync`**: **`todos`** (padrão) grava **info** (resumo de sucesso por ciclo), **warn** e **error**; **`alertas`** só warn; **`erros`** só error; **`nao_gravar`** não persiste. Detalhes rotineiros por fórmula (ex. RN-PCP-012) ficam em `debug` no stdout.
- Registros sem **nenhum** `01` na etapa são excluídos (`WHERE EXISTS` entrada); etapas só com saída não são importadas.
- **Usuário entrada/saída:** código **`cdusu`** do movimento na `FC12500` (prioritário). **`funcionarioEntrada` / `funcionarioSaida`:** código **`cdfun`** do mesmo movimento (fallback quando `cdusu` ausente ou inválido). Entrada (`cdopera = 01`, aceita `1` com trim): **primeiro** lançamento cronológico entre **todos os `tppcp`**. **`usuarioSaida`:** **primeiro** `02` (`2`); **`funcionarioSaida`:** `cdfun` desse movimento ou, se não houver `02`, **primeiro movimento com `cdopera ≠ 01`**. **`dataSaida` / `horaSaida`:** **primeiro** `02`; se não houver, **primeiro movimento com `cdopera ≠ 01`** na mesma etapa (todos os `tppcp`) — encerramento operacional. Persistência em `producao_etapas_resumo.usuarioEntrada` / `usuarioSaida` e `funcionarioEntrada` / `funcionarioSaida`. **Mesmo segundo:** desempate preferindo `cdusu` maior. Upsert: chave sem `tppcp`; não sobrescreve códigos preenchidos com `null`.
- **Dados históricos:** após deploy, **reimportar** períodos de fechamento (delete + importação manual ou truncar tabela e reimportar); códigos **`cdusu`** (`codigoUsuarioErp`) e **`cdfun`** (`codigoFuncionarioErp`) no cadastro folha são preenchidos **manualmente** (sem conversão automática entre si).
- **Correções PCP (retorno, relançamento, «LANÇAMENTO ERRADO»):** persistem apenas na **primeira** conclusão da etapa (1º `02`) nos campos de **fechamento** (`dataSaida`, `usuarioSaida`); lançamentos posteriores na mesma fórmula+etapa **não** geram segunda remuneração. **Fila operacional** (`emAndamentoFila`, `dataEntradaFila`, …): último movimento na etapa (`FC12500` por `tppcp`); **em andamento** somente se o último evento for **`01`** (retorno/`02`/demais operações **fecham** o ciclo na fila). Divergências de fechamento vs ERP — **RN-PCP-004**.
- Campo `etapa` (nome da etapa, `FC12540.descricao`): padronizado em **maiúsculas pt-BR** na importação (ex.: `ENCAPSULAÇÃO`, `SACHÊ INHUMAS`, `ROTULAÇÃO`).
- Campo `principios_ativos`: texto livre (`TEXT`), lista separada por vírgula.
- Campo `tempo_etapa`: minutos (inteiro) entre entrada (primeiro 01) e saída (primeiro 02); `NULL` quando saída incompleta.
- Campos do prescritor na requisição (`fc12100` + `fc04000`): `nomePrescritor`, `crf`, `ufCrf`; com **fallback** na mesma `nrrqu` quando a fórmula atual não tiver CRM (prioriza série `0`).
- Campo `codigoCliente` / `cliente`: `req.cdcli` + `FC07000`; com **fallback** do `CDCLI` de outra fórmula da mesma requisição. Nome do cliente: prioriza `FC07000` da **mesma filial** da requisição; se ausente, usa cadastro do mesmo `CDCLI` em **outra filial**.
- Escopo inicial: importação e persistência; painéis/relatórios são demandas posteriores.
- Permissão importação manual: **`configuracao:access`**.

### RN-PCP-011 — Limpeza manual de etapas antigas (reimportação)

- **Objetivo:** remover de `producao_etapas_resumo` registros locais antigos/inconsistentes para permitir reimportação limpa e evitar fórmulas “fantasma” no painel de retirada (RN-PCP-010).
- **Disparo:** aba **Configuração → Importação** → *Limpar etapas antigas* (modal). Permissão **`configuracao:access`**.
- **Parâmetros:** `unidade`, `dataLimite` (`YYYY-MM-DD`), `etapasFinais` (`codEtapa[]` — etapas que definem o fim da produção).
- **Não** altera `ultimaModificacaoProducaoEtapas` (watermark da sync automática).
- **Fluxo obrigatório na UI:** pré-visualizar contagens → confirmar digitando `LIMPAR` → executar. Operação irreversível.
- **Regras (transação, escopo = unidade informada):**
  1. **Abertos:** `dataEntrada IS NOT NULL` + `dataSaida IS NULL` + `dataEntrada <= dataLimite`.
  2. **Fila operacional:** `emAndamentoFila = true` + `dataEntradaFila IS NOT NULL` + `dataEntradaFila <= dataLimite`.
  3. **Fórmulas sem fim:** apaga **todas as linhas** de cada `filial + requisicao + formula` com `MIN(dataEntrada) <= dataLimite` e **sem** `dataSaida` em nenhuma das `etapasFinais` informadas (mesmo critério conceitual da RN-PCP-010, com etapas escolhidas na limpeza).
- **API:** `GET /sincronizacao/producao-etapas/etapas-disponiveis?unidade=`; `POST /sincronizacao/producao-etapas/limpar-antigas/preview`; `POST /sincronizacao/producao-etapas/limpar-antigas/formulas-sem-fim` (lista completa sob demanda); `POST /sincronizacao/producao-etapas/limpar-antigas`.
- **Uso típico:** limpar até data X com etapas finais (ex. ROT) → *Buscar etapas por período* → conferir painel/acompanhamento.

### RN-PCP-008 — Exclusão de fórmula no ERP (sync incremental)

- **Contexto:** quando uma fórmula é **excluída do processo** no ERP (módulo **RECEITAS**), deixa de existir em `FC12100`/`FC12500`; o upsert incremental **não** remove linhas antigas em `producao_etapas_resumo`.
- **Auditoria oficial:** tabela **`FC01M20`**, `CLASSIFICACAO = EXCLUSAO`, `MODULO = RECEITAS`, evento contendo `REQUISICAO: {cdfil}-{nrrqu}-{serier}` (ex.: `2-97875-9`).
- **Agente:** `POST /api/v1/producao/exclusoes-receitas` com `unit`, `start`, `end` (`YYYY-MM-DD`); consulta `FC01M20` na janela; deduplica por fórmula; **confirma** exclusão somente se **não** existir linha correspondente em `FC12100` (fórmula realmente ausente no ERP).
- **Backend (sync automática):** a cada ciclo com `ultimaModificacaoProducaoEtapas` configurada, **ordem:** (1) exclusões na janela **(data do watermark − overlapDiasProducaoEtapas) → hoje (America/Sao_Paulo)** → `DELETE` físico em PG por `unidade + filial + requisicao + formula`; (2) agendamento (**RN-PCP-012**); (3) upsert incremental de etapas (RN-PCP-001). Executa exclusões **mesmo** quando o agente não retorna etapas novas. Se a consulta/aplicação de exclusões **falhar**, o watermark de etapas **não** avança.
- **Importação manual / massa:** **não** chama exclusões; assume tabela limpa ou reimportação idempotente do período.
- **Persistência local:** **sem** histórico de exclusão no PostgreSQL; remoção física (`DELETE`); rastreio operacional permanece no ERP (`FC01M20`).
- **Orçamentos:** fora do escopo desta RN — ver **RN-ORC-004** (rejeição via FC15100 + sync existente).

### RN-PCP-012 — Remarcação de retirada (agendamento) na sync incremental

- **Contexto:** alteração de data/hora de retirada no ERP (`FC12100.dtret` / `hrret`) **não** gera movimento na `FC12500`; o upsert incremental (RN-PCP-001) sozinho **não** atualiza `dataRetirada` / `horaRetirada` no PostgreSQL.
- **Auditoria:** tabela **`FC01M20`**, `CLASSIFICACAO = ALTERACAO`, `MODULO = RECEITAS`, `EVENTO` contendo **`REQUISICAO:`** e **`AGENDAMENTO`** (ex.: remarcação req. **98265-0**).
- **Agente:** `POST /api/v1/producao/alteracoes-agendamento-receitas` com `unit`, `start`, `end`; deduplica por fórmula (evento mais recente); **confirma** se a fórmula **existe** em `FC12100` e retorna `data_retirada` = `COALESCE(dtret, dtentr)`, `hora_retirada` = `hrret`.
- **Backend (sync automática):** na mesma janela **(watermark − overlapDiasProducaoEtapas) → hoje** da RN-PCP-008 (padrão **5** dias; configurável na sync), **após** exclusões e **antes** do upsert FC12500: `UPDATE` em `producao_etapas_resumo` (`dataRetirada`, `horaRetirada`) em **todas** as linhas da `unidade + filial + requisicao + formula`. Executa **mesmo** quando o incremental não retorna etapas novas. Se falhar, o watermark de etapas **não** avança (mesmo critério da RN-PCP-008).
- **Importação manual / massa:** **não** chama este fluxo (mesmo critério da RN-PCP-008 para exclusões).
- **Escopo:** apenas eventos com **AGENDAMENTO** no texto; outras `ALTERACAO` RECEITAS ficam de fora.

### RN-PCP-002 — Remuneração por etapa (config permanente)

- Tela **`/producao/config`**: lista etapas distintas do histórico (`producao_etapas_resumo`) por unidade, ordenadas por `posicaoEtapa`. Linha do histórico **sem nome** não entra na lista e é ignorada no salvamento em lote.
- Persistência: `producao_etapa_remuneracao`; chave `unidade + cod_etapa`.
- Campos: `recebe` (boolean) e `valor` (unitário por etapa concluída). Se `recebe = false`, valor deve ser zero. Se `recebe = true`, **valor obrigatório e maior que zero**.
- Filtro na UI: exibir **Todas**, **Recebe** ou **Não recebe**.
- Configuração **sem período**; etapas antigas permanecem na lista (não excluir).
- Permissões: **`producao-config:read`** / **`producao-config:update`**.

### RN-PCP-003 — Etapas por funcionário (config permanente)

- Mesma tela: lista funcionários do cadastro folha da unidade **com `codigoUsuarioErp` preenchido**; modal marca etapas que o funcionário recebe.
- Persistência: `producao_funcionario_etapa`; chave `funcionario_id + cod_etapa`.
- Só é permitido marcar etapas com `recebe = true` na config global da unidade (RN-PCP-002).
- Modal exibe **apenas** etapas remuneradas na unidade; etapas sem «Recebe» global não aparecem.
- Funcionário com **`dataDemissao`** preenchida exibe badge **Desligado** + data na listagem (config ainda editável).
- Vínculo ERP: campos **`codigoUsuarioErp`** (`cdusu`) e **`codigoFuncionarioErp`** (`cdfun`) no cadastro de funcionário (`funcionarios`), únicos por unidade; produtividade tenta **`cdusu` primeiro**, depois **`cdfun`**. Preenchimento manual no cadastro folha ou no **modal de etapas** da config de produção (`PUT /producao/config/funcionarios/:id/codigo-usuario-erp`), permissão **`producao-config:update-codigo-usuario-erp`** (independente de editar etapas).
- **Relatório** (barra superior da tela): imprime etapas remuneradas (nome + valor) e, em seguida, funcionários com código ERP e etapas configuradas de cada um (`GET /producao/config/relatorio`).
- **Aplicar / remover etapas** (card Funcionários): seleção por **checkbox** na lista (com «Selecionar todos» nos funcionários visíveis no filtro); botões **Aplicar etapas** e **Remover etapas**; modal de confirmação exibe apenas a **quantidade** selecionada. Aplica etapas com `recebe = true` já **salvas** (`POST /producao/config/funcionarios/aplicar-etapas-remuneradas` com `funcionarioIds[]`); remove todas as etapas configuradas (`POST /producao/config/funcionarios/remover-etapas`). Requer **`producao-config:update`**.

### RN-PCP-005 — Consulta de produtividade (contabilização)

- Tela **`/producao/produtividade`**: consulta por **uma ou mais unidades** e **período** (`dataSaida` em `producao_etapas_resumo`). Vínculo de **vendedor** não restringe produtividade.
- **Resolução do funcionário na linha:** 1) `usuarioSaida` → `funcionarios.codigoUsuarioErp`; 2) se ausente, `funcionarioSaida` → `funcionarios.codigoFuncionarioErp`.
- **Escopo duplo (resumo × funcionários):**
  - **`unidadesResumo`:** unidades cujo resumo importado e remuneração por etapa entram na contabilização (inclui total da etapa base para **GESTÃO** — RN-PCP-006).
  - **`unidadesFuncionarios`:** unidades de **cadastro** consideradas na grade, vínculos `producao_funcionario_etapa` e resolução de `codigoUsuarioErp` / `codigoFuncionarioErp` (**por unidade**).
- **Filtro na tela e parâmetro `unidades` na API:**
  - Usuário **sem** `usuario.unidade`: multi-select conforme permissão; escopo resumo e funcionários = unidade(s) selecionada(s) na query.
  - Usuário **com** `usuario.unidade`: filtro **fixo** na própria unidade de cadastro (única opção); a API deriva `unidadesResumo` do perfil (`unidades_produtividade` + unidade principal quando preenchido; senão só a unidade principal) e `unidadesFuncionarios` = **apenas** a unidade de cadastro.
- Contabiliza linha do resumo quando:
  1. `usuarioSaida` ou `funcionarioSaida` corresponde a `funcionarios.codigoUsuarioErp` ou `codigoFuncionarioErp` do escopo de cadastro (`unidadesFuncionarios`). Se o resumo inclui **unidades extras** (`unidades_produtividade`), credita também linhas dessas unidades no cadastro local com o mesmo código (**sem** usar cadastro de funcionário da outra unidade). Se o filtro inclui **várias unidades de cadastro** (usuário sem vínculo), exige cadastro na **mesma unidade da linha**;
  2. `codEtapa` está remunerada na **unidade da linha** (`producao_etapa_remuneracao.recebe = true`);
  3. etapa está configurada para o funcionário na **unidade de cadastro** (`producao_funcionario_etapa.recebe = true`).
- **Demissão:** funcionário **não aparece** na grade quando possui `dataDemissao` e o mês/ano da demissão é **anterior** ao mês/ano de `dataInicio` do filtro (ex.: desligamento 30/06/2026 não listado em consulta de julho/2026). Linhas do resumo desse código no período também **não** entram na contabilização nem em Gestão desse cadastro.
- Valor: `quantidade × valor` da etapa remunerada **da unidade da linha**; agrupamento por `codigoUsuarioErp` e etapa na grade do escopo de cadastro.
- **Rodapé da grade (totais por coluna de etapa):** quantidade = conclusões **remuneradas** no escopo **`unidadesResumo`** (etapas ERP), **sem** restringir ao cadastro de funcionários da grade; coluna **GESTÃO** = soma das quantidades GESTÃO dos gestores listados (`unidadesFuncionarios`). Pode ser **maior** que a soma das células da coluna (produção de outras unidades / sem cadastro local).
- Linhas ignoradas (sem cadastro ERP na unidade da linha): exibidas na consulta com **nome** e **código ERP** agrupados (até 50 funcionários distintos), **somente** para usuários com **`producao-produtividade:read-alertas`**.
- Linhas ignoradas (cadastro ERP ok na unidade da linha, etapa remunerada, mas **sem vínculo** em `producao_funcionario_etapa`): exibidas com **nome**, **código ERP**, unidades e **etapas** do resumo não vinculadas (até 50 funcionários distintos), para apoio ao fechamento, **somente** com **`producao-produtividade:read-alertas`**.
- Demais etapas não remuneradas na unidade **não** geram alerta na tela (volume alto, baixa ação imediata).
- API: `GET /producao/produtividade?unidades=&dataInicio=&dataFim=` (parâmetro `unidades` repetido por unidade; resposta `unidades` = escopo **resumo** efetivo); permissão **`producao-produtividade:read`** (independente de `producao-config:read`); alertas detalhados exigem **`producao-produtividade:read-alertas`**.
- Menu **Produção**: Configuração de produção (`producao-config:read`/`update`), **Acompanhamento** (`producao-acompanhamento:read`), Produtividade (`producao-produtividade:read`) e alertas de produtividade (`producao-produtividade:read-alertas`) — permissões independentes no perfil.

### RN-PCP-006 — Cálculo Gestão (etapa manual consolidada)

- **Etapa manual GESTÃO** (`codEtapa = GESTAO`, `tipo_calculo = gestao`): única etapa remunerada fora do ERP; valor unitário configurado em **Etapas remuneradas** da unidade.
- **Configuração por funcionário (modal):** checkbox «Recebe gestão» + seleção da **etapa ERP base** (`cod_etapa_referencia` em `producao_funcionario_etapa`). Gestão é **independente** das etapas ERP do mesmo funcionário (ex.: pode ter PESAGEM própria e GESTÃO pelo total da base).
- **Produtividade:** para cada gestor com GESTÃO ativa e etapa base definida na **unidade de cadastro do gestor** (escopo `unidadesFuncionarios` — RN-PCP-005):
  - `quantidade` = total de conclusões (`dataSaida`) da **etapa base** no período e **`unidadesResumo`** da consulta em que a etapa está **remunerada** na unidade da linha, **sem exigir** vínculo em `producao_funcionario_etapa` (inclui produção de quem só recebe GESTÃO e não a etapa base individualmente, e de quem ainda não tem cadastro/vínculo);
  - **não** precisa coincidir com a soma das células da coluna da etapa base na grade (rodapé usa total remunerado no resumo — RN-PCP-005; células só funcionários contabilizados);
  - `valor` = `quantidade × valor unitário` da etapa GESTÃO na unidade do cadastro do gestor;
  - vários gestores podem receber o **mesmo total inteiro** × valor (não rateio).
- **Aplicar etapas** (ação em lote): replica apenas etapas ERP remuneradas; **não** inclui GESTÃO.
- **Relatório de configuração:** exibe vínculo como `Gestão → {nome da etapa base}`; tela de produtividade e demais relatórios operacionais mostram apenas a coluna **GESTÃO** com quantidade/valor (sem expor a etapa base).
- **Contagem** `qtdEtapasConfiguradas`: inclui GESTÃO somente quando `cod_etapa_referencia` estiver preenchido.
- **Demanda futura:** relatório de detalhamento por etapa/funcionário e bloco de **etapas órfãs** na Gestão (conferência entre total da coluna base, total GESTÃO e linhas não contabilizadas) — ver `docs/anotacoes.md` (Pendente).

### RN-PCP-013 — Remuneração por certificado de análise

- **Fonte:** Firebird `FC21000` (tela FórmulaCerta — Certificado de Análise). Não usa a tabela PostgreSQL `certificados` nem o módulo de laudo de fornecedor. `NRLAUDO` não entra na chave nem na quantidade.
- **Grão:** 1 linha por certificado (`NRCER`). Outubro/2026 em `bancofc.ib`: **120** registros (`cdfil` 2 = 119, `cdfil` 4 = 1). `NRCER` é único na base. Tipos (`TPCER` nulo, `1` e `2`) entram todos. `INDRESULT` não filtra (na amostra, todos `0`).
- **Campos:** número `NRCER`, data do filtro e da produtividade `DTCER` (DATE, dia inclusivo), filial `CDFIL`, tipo `TPCER`, produto `CDPRO` (+ nome em `FC03000.DESCRPRD`), fabricação `DTFAB`, validade `DTVAL`. Pessoa: só `CDFUN`. Não há `CDUSU`. `CDCON` não credita.
- **Configuração** (`/producao/config`, `producao-config:read` / `update`): linha fixa **Certificados** (`codEtapa = CERTIFICADOS`, `tipo_calculo = certificado`), fora do `FC12500`. `recebe = false` zera o valor; `recebe = true` exige valor > 0. No funcionário, checkbox sem etapa base; só marca se a unidade estiver com `recebe = true`. Conta em `qtdEtapasConfiguradas` quando o vínculo existe. **Aplicar etapas** não cria e não apaga esse vínculo. **Remover etapas** apaga. Relatório: nome + valor na unidade e, no funcionário, o rótulo Certificados.
- **Sync:** mesmo ciclo da produção, fluxo separado do `FC12500`. Watermark próprio `ultimaModificacaoProducaoCertificados` (dia do corte até hoje, America/Sao_Paulo; o dia do corte é reprocessado). Busca vazia com sucesso avança. Erro de consulta ou gravação não avança e não altera o watermark das etapas. Por filial do agente (`cdfil`). Texto do produto: `CAST … CHARACTER SET OCTETS` + WIN1252 no agente; no backend, `padronizarNomeDeSistemaLegado()`.
- **Chave:** `unidade + filial + numero_certificado`. Upsert idempotente.
- **Exclusão:** `FC01M20` do módulo `CERTIFICADOS` só tem `ALTERACAO` e o texto não traz `NRCER` (não há `EXCLUSAO` para reconciliar como a RN-PCP-008). A exclusão local é a substituição do conjunto na janela de `DTCER`: o que a consulta não devolve é apagado (`DELETE` físico) e o retorno é gravado. Falha da consulta não apaga. Certificado cuja data saiu da janela só sai na reimportação do período antigo.
- **Importação manual:** `POST /sincronizacao/producao-certificados/importar` (`configuracao:access`). Não move o watermark. Reimportar o período deixa o conjunto local igual ao retorno.
- **Log:** lidos, criados, atualizados, removidos e ignorados.
- **Produtividade** (`GET /producao/produtividade`, escopo da RN-PCP-005): coluna **Certificados** depois de GESTÃO. Eixo = `dataCertificado`. Quantidade do funcionário = certificados do período cujo `CDFUN` bate com `codigoFuncionarioErp` (não há `CDUSU` para tentar antes) e o vínculo Certificados está marcado. Valor = quantidade × valor unitário da **unidade da linha**. Vários certificados do mesmo funcionário somam. Demissão segue a RN-PCP-005.
- **Sem CDFUN:** não remunera; entra no alerta da consulta (até 50), só com `producao-produtividade:read-alertas`. `CDFUN` preenchido sem cadastro ou sem vínculo usa os alertas já existentes (sem cadastro / sem etapa).
- **Rodapé:** quantidade distinta de certificados remunerados da unidade no período, sem somar as células.
- **Fora:** cálculo das etapas PCP e da GESTÃO; permissão nova; overlap de vários dias das etapas.

### RN-PCP-007 — Acompanhamento da fila de produção (operacional)

- Tela **`/producao/acompanhamento`** (título **Acompanhamento Produção**), menu **Produção → Acompanhamento**; permissão **`producao-acompanhamento:read`** (independente de produtividade e config).
- **Escopo de unidades:** idêntico à produtividade (RN-PCP-005): `unidadesPermitidasProdutividade` / campo **`usuarios.unidades_produtividade`** + unidade principal; API valida com `assertUnidadeProducao`.
- **Somente fila (MVP):** não há filtro de período histórico; exibe etapas com **`emAndamentoFila = true`** e `dataEntradaFila` preenchida (não usa `dataSaida IS NULL` do fechamento).
- **Em andamento na etapa:** último movimento PCP na etapa (`tppcp`) é **`01`**; retorno/correção com operação posterior **`≠ 01`** remove a fórmula da fila naquela etapa.
- **Resumo (cards):** uma card por `codEtapa` distinto **com ao menos uma requisição-fórmula em andamento** (`totalRequisicoesFormulas > 0`), ordenadas por **`posicaoEtapa`** ascendente; etapas sem fila **não** aparecem no resumo; **tempo médio** = média dos minutos desde entrada até `consultadoEm` (**corrido** se a unidade não tiver jornada de produção com faixas ativas; **tempo útil** dentro das faixas e exc. feriados quando configurado — jornada em **Configuração de produção → Horários** e feriados em **Sistema → Feriados**, mesma tabela `producao_feriado`).
- **Detalhe (clique na card):** abre em **modal** (não inline; fecha só em **Fechar** ou **×**, sem clique no overlay); lista analítica das linhas da etapa (req, fórmula, unidade, filial, **funcionário** — nome via `funcionarios.codigoUsuarioErp` na unidade da linha, **cliente/paciente** — um nome se iguais ou só um preenchido; `cliente / paciente` se diferentes, retirada); **tempo** = minutos por fórmula com a mesma regra corrido/útil acima.
- **Dados:** snapshot PostgreSQL pós-import/sync (RN-PCP-001); não substitui fila ao vivo do ERP; divergências possíveis (RN-PCP-004) — mensagem informativa na tela.
- **Atualização automática:** mesma regra da RN-PCP-010 (`ProducaoEtapasRefreshService` + polling de sync).
- API: `GET /producao/acompanhamento/resumo?unidades=` e `GET /producao/acompanhamento/detalhe?codEtapa=&unidades=`.

### RN-PCP-010 — Painel de retirada (operacional)

- Tela **`/producao/painel`**; requisições-fórmulas **não concluídas** (sem `dataSaida` em etapa final configurada por unidade).
- **Prazo até retirada** e faixas de alerta usam a mesma regra **corrido vs tempo útil** da RN-PCP-007 (jornada/feriados por unidade).
- **Legenda:** coluna **Status** na grade (rótulo da faixa de alerta por req-fórmula; «No prazo» ou «Sem data de retirada» quando neutro).
- **Resumo:** card **Total em produção** (primeiro na faixa de cards) + cards por etapa; contadores de fórmulas (e atrasadas no total).
- **Cliente/paciente:** exibir um nome se iguais ou só um preenchido; `cliente / paciente` se diferentes.
- **Grade:** req-fórmula sem filial; etapa atual só o nome; retirada data e hora na mesma linha; coluna **Prescritor** após cliente/paciente (`nomePrescritor` do resumo de etapas).
- **Atualização automática:** com a tela aberta (`/producao/painel` ou `/producao/acompanhamento`), recarregar após conclusão da **sincronização agendada ou manual** que tenha executado a etapa **producao_etapas** (`GET /sincronizacao/status`, polling); também após importação manual ou limpeza de etapas (RN-PCP-011).

### RN-PCP-004 — Reconciliação ERP × fechamento de produtividade (decisão com gestão)

**Status:** critério de fechamento oficial **pendente de alinhamento com gestão** (2026-07). **Reavaliação jul/2026:** caso **97414** expõe limite da regra «sempre 1ª saída» quando o **1º lançamento foi o erro** e a correção PCP só relança uma etapa. Implementação atual em **RN-PCP-001** permanece até decisão formal.

#### Como o sistema trata correções de etapa (implementação atual)

| Aspecto | Regra em `producao_etapas_resumo` |
|---------|-----------------------------------|
| Entrada | 1º movimento `01` (data, hora, funcionário) |
| Saída | 1º movimento `02` (data, hora, funcionário — mesmo lançamento) |
| Granularidade | **1 linha** por `unidade + filial + requisicao + formula + cod_etapa` |
| 2º/3º `02` (correção, relançamento) | **Ignorados** no resumo; histórico completo permanece no Firebird/ERP |
| Filtro típico de fechamento mensal | `dataSaida` + `funcSaida` no período |

**Interpretação:** produtividade por **fórmula concluída na etapa** (primeira conclusão no PCP), **não** por cada saída lançada no mês.

#### Como o relatório ERP trata (observado na validação jun/2026)

| Aspecto | Comportamento ERP |
|---------|-------------------|
| Contagem | **Cada saída (`02`)** no período, com data e funcionário **daquele movimento** |
| Mesma fórmula + etapa com 2+ saídas no mês | **Soma cada saída** (possível “duplicidade” no fechamento) |
| Correção PCP | Não há regra única documentada; varia por caso (1ª saída, pós-correção ou movimento no mês) |

#### Dois tipos de divergência (validação jun/2026)

1. **Saídas repetidas** — ERP > PG quando há 2+ saídas do mesmo funcionário na mesma fórmula+etapa no mês (ex.: INGRIDHY ROT: PG 1312 fórmulas × ERP 1318 movimentos = +6 relançamentos).
2. **Atribuição data/funcionário** — ERP credita movimento no mês; PG credita **1ª saída** (ex.: JESSICA PESO: 1ª saída em maio com outro func.; movimento dela em 01/06 no ERP; PG 1 × ERP 11).
3. **Correção PCP sem efeito no fechamento ERP** — o relatório de produtividade credita **1ª saída (`02`)** da etapa; correção operacional posterior **não substitui** no fechamento. Ex.: **97414** ENCAPS: 1ª saída LADSON; 2ª BYANCA (correção) **ignorada** no relatório ERP — **PG alinhado** (LADSON × 1 ENCAPS, INGRIDHY × 1 PESO MEDIO).

#### Correção parcial entre etapas (req. 97414 / fórmula 0 — jul/2026)

Sequência observada no PCP (filial 2):

| Hora 17/07 | Evento | Quem |
|------------|--------|------|
| 10:41:30 | Entrada ENCAPS INH | BYANCA |
| **14:57:53** | **Saída ENCAPS INH** + Entrada PESO MEDIO | **LADSON** ← 1º `02` ENCAPS (erro) |
| 14:58:10 | Entrada ENCAPS + Retorno PESO MEDIO | LADSON |
| — | **LANÇAMENTO ERRADO P.C.P — Filial/Func.: 2/131** | |
| **14:58:23** | **Saída ENCAPS INH** + Entrada PESO MEDIO | **BYANCA** ← correção |
| 16:51:26 | Saída PESO MEDIO / Entrada ROT | INGRIDHY |

**O que o PG grava e o que o ERP credita (RN-PCP-001 — fechamento por `funcSaida`):**

| Etapa | PG (`funcSaida`) | ERP produtividade (jul/2026) | Alinhado? |
|-------|------------------|------------------------------|-----------|
| **ENCAPS INHUMAS** | **LADSON** (1ª saída 14:57:53) | **LADSON** × 1 | **Sim** |
| **PESO MEDIO** | **INGRIDHY** (saída 16:51:26) | **INGRIDHY** × 1 | **Sim** |

A correção PCP (retorno + saída BYANCA 14:58:23) corrige o **fluxo operacional**, mas o fechamento ERP **mantém a 1ª saída** em ENCAPS. Entrada em PESO (LADSON/BYANCA) **não entra** no relatório — só a saída (INGRIDHY).

**Conclusão 97414:** importação e fechamento PG **espelham o ERP** nesta requisição. BYANCA não recebe crédito apesar da correção — comportamento do ERP, não divergência de importação.

**Outros casos:** a regra «1ª saída» falha quando o ERP credita movimento **diferente** da 1ª (ex.: **96172** — ERP INGRIDHY, PG NATAN).

#### Casos de referência documentados

| Requisição | Etapa | Padrão | PG vs ERP |
|------------|-------|--------|-----------|
| 96771 / fórmula 0 | FORMULA ESPECIAL | Data 1ª saída (30/06); correção em jul | Alinhado após ajuste de data |
| 96252 / fórmula 3 | ENCAPS INHUMAS | 1ª saída INGRIDHY; 2ª NATAN (correção) | Alinhado (1ª saída) |
| 96172 / fórmula 0 | PESO MEDIO | 1ª saída NATAN (137); 2ª INGRIDHY (correção) | ERP credita INGRIDHY; PG credita NATAN |
| **97414 / fórmula 0** | **ENCAPS + PESO MEDIO** | Correção PCP BYANCA; fechamento ERP **1ª saída** ENCAPS | **Alinhado:** LADSON × 1 ENCAPS, INGRIDHY × 1 PESO |
| 26197, 96690, etc. | ROT INHUMAS | Múltiplas saídas INGRIDHY no mês | ERP +1 por saída extra |

#### Perguntas para fechamento com gestão (decisão pendente)

Responder formalmente antes de alterar importação ou fechamento oficial:

1. **Remuneração:** paga por **fórmula concluída na etapa** ou por **cada saída lançada no mês**?
2. **Correção PCP:** o 2º lançamento é **ajuste de erro** (não remunerar de novo) ou **trabalho novo** (remunerar)? Quando há 2 saídas na mesma etapa em minutos (97414), credita-se o **1º** ou o **último** após correção?
3. **Relatório oficial:** o fechamento continuará pelo **ERP** por um período ou migrará para o **sistema novo**?
4. **Correção encadeada:** ao corrigir ENCAPS, deve **reprocessar** etapas seguintes (PESO MEDIO) que foram abertas pelo lançamento errado?

#### Caminhos conforme resposta da gestão

| Resposta da gestão | Ação técnica |
|--------------------|--------------|
| **Ajuste de erro; uma conclusão por fórmula** | Manter **RN-PCP-001**; reconciliar totais com ERP via documentação de exceções; **não** “corrigir” importação para igualar ERP. |
| **Última saída quando houver correção na etapa** | `funcSaida`/`codFuncSaida` = **último** `02`; `dataSaida` = **primeiro** `02` (ou último — definir). Resolve 97414/96172; **quebra** 96252 se último func for NATAN. **Exige critério de detecção de correção.** |
| **Igualar totais ao ERP** | Nova camada: relatório/tabela de **movimentos de saída no período** (1 linha por `02` no mês) ou regra híbrida; `producao_etapas_resumo` permanece para SLA. |
| **Híbrido** | Resumo para SLA + relatório de fechamento espelhando ERP até migração oficial. |

#### Reconciliação operacional

- Scripts SQL de conferência: `docs/sql/producao_etapas_conferencia_erp.sql` (filiais INHUMAS `cdfil=2` + NERÓPOLIS `cdfil=4`; comparar movimentos × fórmulas × PostgreSQL).
- Diferença pequena e **100% explicada** (lista de requisições + motivo) → aceitável na validação do administrador.
- Diferença grande **sem** motivo mapeado → investigar importação (não assumir bug por divergir do ERP).

#### Posicionamento sugerido para apresentação

> O sistema registra **quando a etapa foi concluída pela primeira vez** (uma linha por fórmula), evitando remunerar duas vezes a mesma produção por relançamento PCP. O ERP soma **cada saída do mês**; divergências em meses com correções são **esperadas** até a gestão definir o critério oficial de fechamento.

---

## Caixa ERP (Firebird → PostgreSQL)

### RN-CXA-001 — Separação caixa ERP vs vendas de terceiro

- **Caixa local ERP** persiste em `caixa_pagamentos_erp`, `caixa_itens_erp`, `caixa_requisicoes_pagas` e `caixa_requisicao_formula` — **não** na tabela `baixas`.
- **Vendas de terceiro** continuam em `vendas` + `baixas` (cadastro manual); fluxo de fechamento interunidades (RN-VND-001) **não** é alterado por import ERP.

### RN-CXA-002 — Importações de caixa ERP (manual + sync)

- **Manual (fechamento):** `POST …/fechamento/importar-caixa-erp` (perm. **`venda:fechar-caixa`**) — ver **RN-CXA-006** e **RN-CXA-011**.
- **Automática (sync agendada/geral):** etapa de caixa ERP por agente/unidade — ver **RN-CXA-010**.
- Backend consulta o agente (`POST /api/v1/caixa/*`).
- **Não** usar FC31000 como gate ou condição de import.
- Tabela `baixas` (terceiro) **não** é alterada por estes fluxos (**RN-CXA-001**).

### RN-CXA-010 — Sync periódica de caixa ERP (baixas + detalhes)

- **Objetivo:** alimentar **comercial** e **visitação** com baixas do ERP **antes** do Fechar Caixa, alinhado à loja baixar no ato do recebimento (e cobrir o atraso histórico “baixa na manhã seguinte”).
- **Disparo:** integrada à sincronização agendada/manual do agente (`POST /sincronizacao/executar` e job do scheduler), **após** as demais etapas do agente (clientes/orçamentos/painel/etapas), por unidade mapeada ao agente.
- **Janela (por unidade):**  
  - `dataInicio` = **último** `caixa_fechamento.data_operacao` com `status = CONFIRMADO` **menos 5 dias**; se não houver fechado, `dataInicio = hoje`.  
  - `dataFim` = **hoje** (America/Sao_Paulo).  
  - O lookback cobre a FC17000 que só preenche depois do Fechar do dia seguinte. **Não** substitui o **Atualizar Vendas** (esse continua limpando o dia aberto — RN-CXA-011).
- **Processamento dia a dia** no intervalo `[dataInicio, dataFim]`:
  | Situação do dia | Modo | Grava |
  |-----------------|------|--------|
  | **FECHADO** (`CONFIRMADO`) | `somente_detalhes` | Só upsert `caixa_requisicoes_pagas` + `caixa_requisicao_formula`. **Não** apaga nem regrava `caixa_pagamentos_erp` / `caixa_itens_erp` (preserva financeiro oficial do fechamento). |
  | **Aberto** (sem confirmação) | `upsert` completo | Upsert pagamentos + itens + pagas + fórmulas. **Não** usa `substituirDia` no job (evita apagar o dia se o agente falhar no complemento). |
- **Complemento incompleto na sync:** se pagas vierem incompletas frente a `nrrquCupomComPaga`, **grava o que veio** (upsert, sem apagar o dia), registra warn e segue o próximo dia. O **Atualizar Vendas** continua **recusando** o dia incompleto antes de limpar (RN-CXA-003 / RN-CXA-011).
- **Fórmula vazia:** na sync e na busca por período, se o agente não devolver série, **não** apaga `caixa_requisicao_formula` já gravada. A série só é substituída quando o payload traz fórmula, ou quando o **Atualizar Vendas** limpa o dia.
- **Retrato visitação fechado (RN-VIS-013):** a sync **pode** gravar PG, mas a tela/impressão oficial do mês fechado continua lendo só o retrato.
- **Agente:** mesmos endpoints `pagamentos`, `itens`, `requisicoes-pagas` (com fórmulas).

### RN-CXA-011 — Atualizar Vendas (UI Fechamento de Caixa)

- **Caixa aberto** (`podeEditar` / status exibição **Aberto**):
  - Botão **Atualizar Vendas** visível.
  - Modo **`substituirDia`:** apaga pagamentos + itens + pagas do dia e regrava o snapshot do agente (limpeza/correção + financeiro do dia). Inclui detalhes (pagas + fórmulas) na mesma chamada.
  - Dia sem movimento no ERP → dia fica vazio no NEST após substituir.
- **Caixa FECHADO:**
  - Botão **Atualizar Vendas** **oculto** (não substitui financeiro fechado pela UI).
  - Detalhes do dia fechado entram pela **sync** (**RN-CXA-010**, modo `somente_detalhes`) ou, se precisar substituir o dia inteiro: **Reabrir** → Atualizar Vendas → Fechar.
  - API sem `reimportacaoHistorica` **recusa** importar dia já `CONFIRMADO` (mensagem orientando reabrir).
- Fechar o caixa **não** dispara importação automática.

### RN-CXA-012 — Gate ao confirmar fechamento (dias anteriores com movimento)

- **Quando:** no **Fechar Caixa** do dia **D** (`POST …/fechamento/confirmar`), **antes** de gravar `CONFIRMADO`.
- **Intervalo:** todos os dias `d` com `ultimoConfirmado < d < D` (se não houver confirmado, `d < D` com movimento no NEST). Domingo e feriado **contam** — não filtrar por dia útil do calendário.
- **Tem movimento** no dia `d` se existir ao menos uma linha em:
  - `caixa_pagamentos_erp` com `data_operacao = d`, **ou**
  - `caixa_requisicoes_pagas` com `data_pagamento = d`.
- **Dia sem movimento → não bloqueia** esse dia.
- **Regra:** se existir `d` no intervalo com movimento e **sem** `caixa_fechamento` `CONFIRMADO` → **recusar** o Fechar de **D** com lista das datas.
- **Mensagem:** `Não é possível fechar o caixa de {D}: existem vendas sem caixa fechado em {datas}. Feche esses dias ou corrija os movimentos no ERP e use Atualizar Vendas no dia aberto correspondente para limpar, e tente novamente.`
- **Exemplo:** último fechado 08; sync gravou 09 e 10; tentar fechar 12 → bloqueia citando 09 e 10. Dia 11 sem movimento → não entra na lista.
- **Correção:** (1) fechar cada dia listado (mesmo domingo/feriado), ou (2) corrigir no ERP + Atualizar Vendas no dia aberto (substituir) para limpar o NEST, depois fechar D.
- Pode-se fechar o dia que se quiser **desde que** não haja buraco com movimento entre o último CONFIRMADO e D.

### RN-CXA-006 — Escopo da busca de caixa ERP

- **Fechamento de Caixa (Atualizar Vendas):** importa **apenas o dia** selecionado na tela (`dataInicio` = `dataFim` = data do caixa), usando a unidade já informada. Com caixa **aberto**, **substitui** o dia (RN-CXA-011). Pagamentos, itens e **requisições pagas** vêm na **mesma** chamada; se o complemento vier incompleto, a API **recusa** a gravação **antes** de apagar (RN-CXA-003). A visitação lê essas pagas/`caixa_requisicao_formula` (eixo **data_pagamento** / DTEFE) — **não** há payload separado de visitação.
- **UI Atualizar Vendas:** ver **RN-CXA-011**. Dias anteriores bloqueados / histórico: **Buscar caixa ERP por período** (`reimportacaoHistorica`).
- **Sync automática:** ver **RN-CXA-010**.
- **Configuração → Importação (Buscar caixa ERP por período):** abre modal com **intervalo de datas** (início e fim) e unidade; ao concluir, exibe resumo da importação no modal. **Só atualiza/insere** por `chave_erp` (não limpa o período). Complemento incompleto **grava o que veio** e não apaga fórmula já gravada se a série não vier. Permite reimportar períodos **anteriores** ao último fechamento confirmado (`reimportacaoHistorica: true`; exige **`configuracao:access`**). Exclusão no ERP **não** some por este caminho — use Atualizar Vendas no dia **aberto** (após Reabrir, se necessário).
- Logs de tempo (backend e agente): cada etapa da importação (pagamentos, itens, **requisições pagas**, snapshot, upsert) registra duração em ms e quantidade de linhas. Acima de **15 s** gera `warn` `[lento]` para localizar gargalo (ex. complemento `FC17000` num dia específico).
- **Configuração → Importação (Buscar etapas por período):** abre modal com unidade e intervalo de datas (mesmo padrão do caixa ERP); ao concluir, exibe resumo da importação no modal.
- **Configuração → Importação (Limpar etapas antigas):** modal com unidade, data limite e etapas finais; preview + confirmação; remove abertos/fila/fórmulas sem fim (**RN-PCP-011**).
- Usuário **com** unidade no cadastro: importação **somente** na própria unidade (campo bloqueado na UI e validado na API).
- Usuário **sem** unidade no cadastro: pode escolher qualquer unidade na UI (acesso global conforme permissões).
- Exige **`venda:fechar-caixa`**.

### RN-CXA-003 — Upsert idempotente por `chave_erp`

- Pagamentos: `{unidade}-{codigo_terminal}-{data_operacao}-{id_operacao}-{numero_cupom}-{codigo_erp_fmpag}` (código FMPAG só na chave, não persistido).
- Itens: `{unidade}-{codigo_terminal}-{data_operacao}-{id_operacao}-{numero_cupom}-{sequencia_item}`. Grava `codigo_setor` (`FC03000.SETOR`) e `valor_desconto_varejo` (`FC31110.VRDSCV` / `VRDSCG`) nos itens `PRODUTO` (nulo/0 em requisição) — usados no card de marca própria (RN-COM-003 / RN-COM-006).
- Requisições pagas: `{unidade}-{numero_requisicao}-{numero_cupom}-{data_pagamento}`.
- Reimportar o mesmo dia **não duplica** linhas (`chave_erp` unique). **Atualizar Vendas** apaga o dia e insere de novo. **Buscar caixa ERP por período** só faz upsert (RN-CXA-006).
- **Não** altera baixas de terceiro. Filhas em `caixa_requisicao_formula` saem por **CASCADE** quando a paga é apagada no Atualizar Vendas.
- **Proteção do complemento:** se o snapshot de **requisições pagas** vier **incompleto** frente às requisições do cupom **já presentes em `FC17000`** (`nrrqu` pagas < `nrrqu` já baixadas no cupom), a importação **aborta** — **não** apaga o dia nem grava pagamentos, itens nem pagas. Mensagem: detalhe incompleto do ERP; atualizar vendas de novo antes de fechar. Cupom ainda **sem baixa** (`FLAGBXA` vazio / sem linha em `FC17000`, típico Uberaba no mesmo dia) **não** dispara a trava: o item `REQUISICAO` **é gravado** com `nrrqu` e `codigo_vendedor_erp` (FC12100.CDFUNRE) para o Caixa Detalhado e a prévia de **Vendido hoje** (RN-COM-003). Visitação (RN-VIS-008) e o acumulado do mês/projeção/comissão **não** creditam item sem paga.
- **`caixa_requisicoes_pagas`:** orçamento (`NRORC`), qtd/valor de fórmulas e prescritor **agregado** em `FC12100` por requisição (prioriza série `0`, depois outras fórmulas e requisição-fonte `NRRQUFON`) — usado no caixa detalhado e no comercial. Considera apenas `NRORC > 0`. Se o CRM não vier da fórmula, usa `FC17000.PFCRM/UFCRM/NRCRM`. A busca inclui `FC17000.dtefe >= dataInicio AND dtefe < dataFim+1 dia` **ou** requisição presente no cupom do dia (`FC31200.dtope BETWEEN`). Recorte exclusivo no `DTEFE` porque o campo pode ser DATE ou TIMESTAMP — `BETWEEN` no mesmo dia só pega meia-noite. Grava `tipo_requisicao` (`TPRQU`), `valor_saldo` (`VRSDO`) e `valor_formulas` = soma `FC12100.PRCOBR` × `LEAST(1, VRLIQ/VRRQU)`. Vendedor: `FC17200` (`TRIM(TPTAR)='R'`) e, se vazio, `FC17000.CDFUN`. **Não altera** totais de `caixa_pagamentos_erp`.
- **`caixa_requisicao_formula`:** uma linha por **paga + `SERIER`** (`FC12100`): CRM/UF/nome da série, `NRORC`, `valor_prcobr` e `valor_rateado` (mesmo rateio `VRLIQ/VRRQU` da paga). Unique `(requisicao_paga_id, serie)`. Substitui as filhas a cada upsert da paga. Fonte do crédito do prescritor na visitação (**RN-VIS-008**). **Não** usar `producao_etapas_resumo` para comissão (eixo PCP, fallback de CRM para série 0). No agente (Firebird 2.5), o SQL de pagas continua sem CTE/`IN` correlacionado pesado; as séries saem do mesmo conjunto de `NRRQU` do dia.

### RN-CXA-004 — Valor líquido e formas de pagamento (ERP)

- Valor líquido: `vrpag - COALESCE(vrtrc, 0)` (dinheiro e convênio-dinheiro).
- Mapeamento FMPAG: `1` → DINHEIRO; `1` + `INDRECCONV = S` → CONVENIO-DINHEIRO (linha no bloco **DINHEIRO**, somada ao total de dinheiro); `4` → DEPOSITO; `6` → CARTAO PRE.
- Totais ERP do dia: agregação sobre `caixa_pagamentos_erp` filtrada por `unidade` e `data_operacao`.
- **Cortesia (`FC17000.TPRQU = C`):** não gera pagamento (`FC31600`). Persistida em `caixa_requisicoes_pagas.tipo_requisicao` + `valor_formulas` (soma FC12100). No **Caixa Detalhado** (impressão) aparece bloco **Cortesias (informativo)** — **não** soma no total do dia nem nos cards. Visitação não credita cortesia (**RN-VIS-008**).

### RN-CXA-005 — Fechamento consolidado

- Tela **Fechamento de Caixa** (`/relatorios/fechamento-caixa`): consolida ERP + baixas terceiro por `(unidade, data)`.
- Bloco **DINHEIRO**: saldo inicial + linhas ERP `DINHEIRO` e `CONVENIO-DINHEIRO` + terceiro por origem + despesas + retirada; total do bloco inclui `CONVENIO-DINHEIRO`.
- Cards exibidos: **DINHEIRO**, **CARTÃO/PIX**, **DEPOSITO** e **Observação** (sem card Convênio ou Outros).
- **Total do dia (baixas):** na barra de meta da tela (Data/Unidade), exibe a soma de `totalForma` das três formas (ERP + terceiro, incluindo `CONVENIO-DINHEIRO` no Dinheiro). **Não** inclui saldo em caixa, despesas nem retirada. Mesmo valor do **Resumo total → Total do dia** do Caixa Detalhado.
- **Relatório Caixa (resumido):** além dos cards de forma e Observação, inclui o card **Resumo total** (mesmo layout dos demais: Total Dinheiro, Total Cartão, Total Depósito e **Total do dia**), à direita abaixo da Observação.
- Permissões: **`venda:fechar-caixa`** (acessar a tela/rota, consultar consolidado/detalhado, importar ERP, salvar rascunho e confirmar) e **`venda:reabrir-caixa`** (reabrir último confirmado). Acesso direto por URL sem a permissão deve ser bloqueado no frontend (`permissionGuard`) e na API (`@Permissions`).
- **Pré-condição ao confirmar:** (1) gate de dias anteriores com movimento sem caixa fechado (**RN-CXA-012**); (2) a conferência da baixa já existente no ERP é a sync (RN-CXA-003). Item `REQUISICAO` no cupom **sem** paga (baixa ainda inexistente no Firebird) **não** impede o Fechar. Se o detalhe **já baixado** não veio na importação, **Atualizar Vendas** de novo — a sync do fechamento recusa gravar o dia incompleto.
- **Caixa Detalhado — coluna Requisição:** `numero_requisicao` do item do cupom (ou `codigo_requisicao_produto` se o tipo for `REQUISICAO` e o número estiver só aí). Sem item, último recurso é a paga pelo cupom da `FC17000` (`nrcpm`). Totais do caixa **não** mudam.
- **Caixa Detalhado — CONVENIO-DINHEIRO (lote):** a sync grava a composição em `caixa_pagamento_convenio_item` (FC17110 requisições + FC14200 revenda; valor por linha = VRLIQ). O detalhado lista o lote (req/cliente/vendedor/valor) **sem** alterar o total do pagamento nem o Total do dia. Em linhas **PRODUTO**, a coluna Requisição exibe o **nome da revenda** (`descricao_item` / FC03000), no mesmo padrão do CARTÃO — não “Cupom N”. Chave única por linha (`chave_erp`); reimport substitui as linhas do pagamento (idempotente).
- Persistência: `caixa_fechamento` + `caixa_fechamento_linha`; despesas, retirada e **observação** manual (opcional, por unidade e data, até 2000 caracteres).
- Saldo inicial: config por unidade (**valor + data de referência**) ou `saldo_final` do fechamento anterior confirmado. O saldo configurado só se aplica a fechamentos com `data >= dataSaldo`; sem fechamento anterior e sem data configurada, usa-se o valor legado (quando `dataSaldo` nulo). Em caixa **aberto** (rascunho), o saldo inicial é **recalculado** a cada consulta a partir do último fechamento confirmado; em caixa **fechado**, permanece o valor gravado na confirmação.

### RN-CXA-007 — Terceiro no consolidado

- Baixas: `v.unidade = unidade do fechamento`; quebra por `v.origem` (Comprado em) e `tipoDaBaixa`.
- Tipos de baixa permitidos: **DINHEIRO**, **CARTÃO/PIX** e **DEPOSITO** (sem Outros).
- Terceiro **não** possui forma CONVÊNIO; `CONVENIO-DINHEIRO` (ERP) compõe o bloco Dinheiro.

### RN-CXA-008 — Último registro editável

- **Fechamento de Caixa:** import ERP do dia, despesas, retirada e observação somente se `data >=` último fechamento confirmado da unidade.
- **Configuração → Buscar caixa ERP por período:** importação histórica permitida (**só upsert**, não substitui o dia), sem bloqueio por último fechamento confirmado.
- Reabrir: somente o último caixa fechado da unidade (`MAX(data)` entre fechamentos confirmados).
- Caixas com data **anterior** ao último fechamento da unidade **não podem ser reabertos**.

### RN-CXA-009 — Status de exibição do caixa

- **Fechado (`FECHADO`)**: caixa confirmado pelo sistema (`status = CONFIRMADO`). Permite emissão dos relatórios **Caixa** e **Caixa Detalhado**.
- **Bloqueado (`BLOQUEADO`)**: data anterior ao último fechamento da unidade e **não** confirmada pelo sistema. Não permite editar, fechar nem reabrir; **permite** emitir relatórios **Caixa** e **Caixa Detalhado**.
- **Aberto (`RASCUNHO`)**: período em aberto (`data >=` último fechamento) ainda não confirmado. Exibido na UI como **Aberto**. Permite editar, fechar e emitir relatórios **Caixa** e **Caixa Detalhado**.
- No relatório **Caixa** (resumido), o status é exibido acima do título com as cores de badge da tela (Fechado/Aberto/Bloqueado); a **observação** (quando houver) aparece em card ao lado dos blocos Dinheiro/Cartão/Depósito.
- Quando o status for **Aberto**, os relatórios **Caixa** e **Caixa Detalhado** exibem marca d'água diagonal **CAIXA ABERTO!** sobre o conteúdo (tela de impressão e PDF). Caixa fechado ou bloqueado **não** recebe a marca d'água.

---

## Módulo: App mobile

### RN-APP-001 — Versão mínima do aplicativo

- O app **Gestão Farma** envia o header `X-App-Version` (semver `x.y.z`) em toda chamada.
- **Configuração → Configurações Gerais → Versão mínima do app** grava `configuracoes.mobileVersaoMinima`.
- Campo **vazio** não bloqueia. Com valor preenchido, request que envia o header com versão **menor** recebe **HTTP 426** e a mensagem **“Atualize o aplicativo para continuar.”** Web e clientes sem o header não são bloqueados.
- `GET /api/configuracao/mobile-versao-minima` é público e devolve a mínima, se o bloqueio está ativo e o catálogo de versões gerado pelo `run-emulator-clean.ps1`.
- A mínima da base local e a do Render são independentes. Grave a mínima só depois que o APK correspondente estiver instalado nos aparelhos.

---

## Demais módulos

Orientação para o time:

1. Documente cada regra com: **identificador (RN-*)**, **módulo**, **descrição**, **critérios de aceite**, **mensagens ao usuário** (erro/sucesso quando aplicável).
2. Ao alterar comportamento funcional na aplicação, **atualize ou crie** a RN-* correspondente antes de dar a tarefa como concluída.
3. Em caso de divergência entre este documento e o código, trate como **dívida**: sinalize no PR e alinhe doc ou implementação.
