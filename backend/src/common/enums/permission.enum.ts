export enum Permission {
  CONFIGURACAO_ACCESS = 'configuracao:access',
  // Usuários
  USER_CREATE = 'user:create',
  USER_READ = 'user:read',
  USER_UPDATE = 'user:update',
  USER_DELETE = 'user:delete',
  USER_PRINT = 'user:print',
  USER_AUDIT = 'user:audit',

  // Fichas Técnicas
  FICHA_TECNICA_CREATE = 'ficha-tecnica:create',
  FICHA_TECNICA_READ = 'ficha-tecnica:read',
  FICHA_TECNICA_UPDATE = 'ficha-tecnica:update',
  FICHA_TECNICA_DELETE = 'ficha-tecnica:delete',
  FICHA_TECNICA_AUDIT = 'ficha-tecnica:audit',

  // Auditoria
  AUDIT_VIEW = 'audit:view',
  // Perfis
  PROFILE_CREATE = 'perfil:create',
  PROFILE_READ = 'perfil:read',
  PROFILE_UPDATE = 'perfil:update',
  PROFILE_DELETE = 'perfil:delete',
  PROFILE_ASSIGN_USERS = 'perfil:assign_users',
  PROFILE_UNASSIGN_USERS = 'perfil:unassign_users',

  // Certificados
  CERTIFICADO_CREATE = 'certificado:create',
  CERTIFICADO_READ = 'certificado:read',
  CERTIFICADO_UPDATE = 'certificado:update',
  CERTIFICADO_DELETE = 'certificado:delete',
  CERTIFICADO_AUDIT = 'certificado:audit',

  // Vendas
  VENDA_CREATE = 'venda:create',
  VENDA_READ = 'venda:read',
  VENDA_UPDATE = 'venda:update',
  VENDA_DELETE = 'venda:delete',
  VENDA_BAIXAR = 'venda:baixar',
  VENDA_REMOVE_BAIXA = 'venda:remove-baixa',
  VENDA_AUDIT = 'venda:audit',
  VENDA_FECHAR = 'venda:fechar',
  VENDA_CANCELAR_FECHAMENTO = 'venda:cancelar-fechamento',
  VENDA_VIEW_VALOR_COMPRA = 'venda:view-valor-compra',
  VENDA_EDITAR_VALOR_COMPRA = 'venda:editar-valor-compra',
  VENDA_IMPORTAR_RPS_FECHAMENTO = 'venda:importar-rps-fechamento',
  VENDA_ACOMPANHAR = 'venda:acompanhar',
  VENDA_ACESSAR_FECHAMENTO = 'venda:acessar-fechamento',
  VENDA_FECHAR_CAIXA = 'venda:fechar-caixa',
  VENDA_REABRIR_CAIXA = 'venda:reabrir-caixa',
  VENDA_ANALISE_VALORES = 'venda:analise-valores',

  // Clientes
  CLIENTE_CREATE = 'cliente:create',
  CLIENTE_READ = 'cliente:read',
  CLIENTE_UPDATE = 'cliente:update',
  CLIENTE_DELETE = 'cliente:delete',
  CLIENTE_AUDIT = 'cliente:audit',

  // Vendedores
  VENDEDOR_CREATE = 'vendedor:create',
  VENDEDOR_READ = 'vendedor:read',
  VENDEDOR_UPDATE = 'vendedor:update',
  VENDEDOR_DELETE = 'vendedor:delete',
  VENDEDOR_AUDIT = 'vendedor:audit',

  // Prescritores
  PRESCRITOR_CREATE = 'prescritor:create',
  PRESCRITOR_READ = 'prescritor:read',
  PRESCRITOR_UPDATE = 'prescritor:update',
  PRESCRITOR_DELETE = 'prescritor:delete',
  PRESCRITOR_AUDIT = 'prescritor:audit',

  // Folha — Funcionários (cadastro + vínculos por unidade)
  FOLHA_FUNCIONARIO_CREATE = 'folha-funcionario:create',
  FOLHA_FUNCIONARIO_READ = 'folha-funcionario:read',
  FOLHA_FUNCIONARIO_UPDATE = 'folha-funcionario:update',
  FOLHA_FUNCIONARIO_DELETE = 'folha-funcionario:delete',
  /** Edição de banco/conta/dígito no cadastro (inclusão livre com :create). */
  FOLHA_FUNCIONARIO_UPDATE_CONTA_BANCARIA = 'folha-funcionario:update-conta-bancaria',
  /** Edição dos campos do bloco Integração ERP (inclusão livre com :create). */
  FOLHA_FUNCIONARIO_UPDATE_INTEGRACAO_ERP = 'folha-funcionario:update-integracao-erp',

  /** Cadastro global — cargos (vínculo no funcionário) */
  FOLHA_CARGO_CREATE = 'folha-cargo:create',
  FOLHA_CARGO_READ = 'folha-cargo:read',
  FOLHA_CARGO_UPDATE = 'folha-cargo:update',
  FOLHA_CARGO_DELETE = 'folha-cargo:delete',
  FOLHA_CARGO_AUDIT = 'folha-cargo:audit',

  /** Cadastro global — setores (vínculo no funcionário) */
  FOLHA_SETOR_CREATE = 'folha-setor:create',
  FOLHA_SETOR_READ = 'folha-setor:read',
  FOLHA_SETOR_UPDATE = 'folha-setor:update',
  FOLHA_SETOR_DELETE = 'folha-setor:delete',
  FOLHA_SETOR_AUDIT = 'folha-setor:audit',

  // Folha — Verbas (eventos receita/despesa)
  FOLHA_VERBA_CREATE = 'folha-verba:create',
  FOLHA_VERBA_READ = 'folha-verba:read',
  FOLHA_VERBA_UPDATE = 'folha-verba:update',
  FOLHA_VERBA_DELETE = 'folha-verba:delete',
  FOLHA_VERBA_AUDIT = 'folha-verba:audit',

  // Folha — Tipos de folha (mensal, férias, etc.)
  FOLHA_TIPO_CREATE = 'folha-tipo:create',
  FOLHA_TIPO_READ = 'folha-tipo:read',
  FOLHA_TIPO_UPDATE = 'folha-tipo:update',
  FOLHA_TIPO_DELETE = 'folha-tipo:delete',

  // Folha — Lançamentos (folha_capa + folha_item)
  FOLHA_LANCAMENTO_CREATE = 'folha-lancamento:create',
  FOLHA_LANCAMENTO_READ = 'folha-lancamento:read',
  FOLHA_LANCAMENTO_UPDATE = 'folha-lancamento:update',
  FOLHA_LANCAMENTO_DELETE = 'folha-lancamento:delete',
  /** Exclui a folha_capa e todos os folha_item (lote aberto — RN-006). */
  FOLHA_LANCAMENTO_DELETE_CAPA = 'folha-lancamento:delete-capa',
  /** Trava edição de itens e cadastro do funcionário para esta capa (lote aberto). */
  FOLHA_LANCAMENTO_CONGELAR_CAPA = 'folha-lancamento:congelar-capa',
  /** Reverte o congelamento da capa (lote aberto). */
  FOLHA_LANCAMENTO_LIBERAR_CAPA = 'folha-lancamento:liberar-capa',
  /** Envia recibo da folha por WhatsApp na tela de Lançamento (individual). */
  FOLHA_LANCAMENTO_ENVIAR_RECIBO_WHATSAPP = 'folha-lancamento:enviar-recibo-whatsapp',
  /** Gera arquivo XLSX de pagamento PagBank (lote fechado — RN-017). */
  FOLHA_LANCAMENTO_GERAR_ARQUIVO_PAGAMENTO = 'folha-lancamento:gerar-arquivo-pagamento',

  // Folha — Controle (competência / folha_fechamento)
  FOLHA_FECHAMENTO_READ = 'folha-fechamento:read',
  FOLHA_FECHAMENTO_REGISTRAR_ABERTURA = 'folha-fechamento:registrar-abertura',
  FOLHA_FECHAMENTO_FECHAR = 'folha-fechamento:fechar',
  FOLHA_FECHAMENTO_REABRIR = 'folha-fechamento:reabrir',
  /** Envia recibos por WhatsApp em massa na tela de Controle das competências. */
  FOLHA_FECHAMENTO_ENVIAR_RECIBOS_WHATSAPP = 'folha-fechamento:enviar-recibos-whatsapp',

  /** Atendimento WhatsApp — visualizar inbox e threads. */
  FOLHA_WHATSAPP_READ = 'folha-whatsapp:read',
  /** Atendimento WhatsApp — responder manualmente (janela 24h). */
  FOLHA_WHATSAPP_REPLY = 'folha-whatsapp:reply',

  /** Orçamentos — motivos de rejeição (cadastro global). */
  ORCAMENTO_MOTIVO_CREATE = 'orcamento-motivo:create',
  ORCAMENTO_MOTIVO_READ = 'orcamento-motivo:read',
  ORCAMENTO_MOTIVO_UPDATE = 'orcamento-motivo:update',
  ORCAMENTO_MOTIVO_DELETE = 'orcamento-motivo:delete',

  /** Orçamentos — listagem (aprovados e rejeitados). */
  ORCAMENTO_REJEITADO_READ = 'orcamento-rejeitado:read',
  ORCAMENTO_APROVADO_READ = 'orcamento-aprovado:read',
  ORCAMENTO_VIEW_VALORES = 'orcamento:view-valores',
  ORCAMENTO_REJEITADO_UPDATE = 'orcamento-rejeitado:update',
  ORCAMENTO_REJEITADO_SYNC = 'orcamento-rejeitado:sync',
  ORCAMENTO_PRINT = 'orcamento:print',

  /** Orçamentos — painel de indicadores (dashboard analítico). */
  ORCAMENTO_DASHBOARD_READ = 'orcamento-dashboard:read',
  /** Orçamentos — visualização de valores monetários no dashboard. */
  ORCAMENTO_DASHBOARD_VIEW_VALORES = 'orcamento-dashboard:view-valores',

  /** Orçamentos — gerar imagem para o cliente. */
  ORCAMENTO_IMAGEM_GERAR = 'orcamento-imagem:gerar',
  /** Orçamentos — alterar topo e rodapé da imagem, por unidade. */
  ORCAMENTO_IMAGEM_UPDATE = 'orcamento-imagem:update',

  /** Produção — configuração de etapas remuneradas e vínculo por funcionário. */
  PRODUCAO_CONFIG_READ = 'producao-config:read',
  PRODUCAO_CONFIG_UPDATE = 'producao-config:update',
  /** Produção — alterar codigoUsuarioErp (cdusu) no modal de etapas do funcionário. */
  PRODUCAO_CONFIG_UPDATE_CODIGO_USUARIO_ERP = 'producao-config:update-codigo-usuario-erp',
  /** Produção — consulta de produtividade (contabilização por etapas). */
  PRODUCAO_PRODUTIVIDADE_READ = 'producao-produtividade:read',
  /** Produção — visualizar alertas da consulta de produtividade. */
  PRODUCAO_PRODUTIVIDADE_READ_ALERTAS = 'producao-produtividade:read-alertas',
  /** Produção — fila operacional em andamento por etapa. */
  PRODUCAO_ACOMPANHAMENTO_READ = 'producao-acompanhamento:read',
  /** Produção — jornada (horários) por unidade. */
  PRODUCAO_JORNADA_READ = 'producao-jornada:read',
  PRODUCAO_JORNADA_UPDATE = 'producao-jornada:update',
  /** Sistema — feriados e calendário por unidade. */
  FERIADO_READ = 'feriado:read',
  FERIADO_UPDATE = 'feriado:update',
  FERIADO_IMPORT = 'feriado:import',
  FERIADO_DELETE = 'feriado:delete',
  /** Produção — painel de retirada (operacional). */
  PRODUCAO_PAINEL_READ = 'producao-painel:read',
  /** Produção — config do painel de retirada. */
  PRODUCAO_PAINEL_CONFIG_READ = 'producao-painel-config:read',
  PRODUCAO_PAINEL_CONFIG_UPDATE = 'producao-painel-config:update',

  /** Visitação — painel médico (médicos × representantes sincronizados). */
  VISITACAO_PAINEL_MEDICO_READ = 'visitacao-painel-medico:read',
  /** Visitação — acompanhamento (caixa recebido × orçamentos rejeitados). */
  VISITACAO_ACOMPANHAMENTO_READ = 'visitacao-acompanhamento:read',
  /** Visitação — ver faixa e valor de comissão nos cards do acompanhamento. */
  VISITACAO_ACOMPANHAMENTO_COMISSAO = 'visitacao-acompanhamento:comissao',
  /** Visitação — fechar competência (retrato da unidade). */
  VISITACAO_FECHAMENTO_FECHAR = 'visitacao-fechamento:fechar',
  /**
   * Visitação — fechar competência sem exigir caixa CONFIRMADO no último DU
   * (backfill / períodos em que o NEST não era usado). Exige também `fechar`.
   */
  VISITACAO_FECHAMENTO_FECHAR_SEM_CAIXA = 'visitacao-fechamento:fechar-sem-caixa',
  /** Visitação — reabrir competência fechada. */
  VISITACAO_FECHAMENTO_REABRIR = 'visitacao-fechamento:reabrir',
  /** Visitação — análise (evolução fechados + mês corrente). */
  VISITACAO_ANALISE_READ = 'visitacao-analise:read',
  /** Visitação — configuração de metas mensais. */
  VISITACAO_META_READ = 'visitacao-meta:read',
  VISITACAO_META_UPDATE = 'visitacao-meta:update',
  /** Visitação — configuração de faixas de comissão por representante. */
  VISITACAO_COMISSAO_READ = 'visitacao-comissao:read',
  VISITACAO_COMISSAO_CREATE = 'visitacao-comissao:create',
  VISITACAO_COMISSAO_UPDATE = 'visitacao-comissao:update',
  VISITACAO_COMISSAO_DELETE = 'visitacao-comissao:delete',
  /** Visitas de campo — cadastro de tipos de visita. */
  TIPOS_VISITA_READ = 'tipos-visita:read',
  TIPOS_VISITA_CREATE = 'tipos-visita:create',
  TIPOS_VISITA_UPDATE = 'tipos-visita:update',
  TIPOS_VISITA_DELETE = 'tipos-visita:delete',
  TIPOS_VISITA_AUDIT = 'tipos-visita:audit',
  /** Visitas de campo — cor do rótulo de dias no histórico do app. */
  VISITA_COR_DIAS_READ = 'visita-cor-dias:read',
  VISITA_COR_DIAS_CREATE = 'visita-cor-dias:create',
  VISITA_COR_DIAS_UPDATE = 'visita-cor-dias:update',
  VISITA_COR_DIAS_DELETE = 'visita-cor-dias:delete',
  VISITA_COR_DIAS_AUDIT = 'visita-cor-dias:audit',
  /** Visitas de campo — execução no aplicativo. */
  VISITAS_READ = 'visitas:read',
  VISITAS_CREATE = 'visitas:create',
  VISITAS_UPDATE = 'visitas:update',
  VISITAS_DELETE = 'visitas:delete',
  /** Alterar ou excluir visita de outro usuário, no escopo da unidade. */
  VISITAS_GERIR = 'visitas:gerir',
  VISITAS_AUDIT = 'visitas:audit',
  /** Agenda/calendário de visitas no app. */
  VISITAS_AGENDA_READ = 'visitas-agenda:read',
  VISITAS_AGENDA_CREATE = 'visitas-agenda:create',
  VISITAS_AGENDA_UPDATE = 'visitas-agenda:update',
  VISITAS_AGENDA_DELETE = 'visitas-agenda:delete',
  /** Agenda/calendário de visitas na web (gestão por visitador). */
  VISITAS_AGENDA_WEB_READ = 'visitas-agenda-web:read',
  VISITAS_AGENDA_WEB_CREATE = 'visitas-agenda-web:create',
  VISITAS_AGENDA_WEB_UPDATE = 'visitas-agenda-web:update',
  VISITAS_AGENDA_WEB_DELETE = 'visitas-agenda-web:delete',
  /** Pendências/solicitações no aplicativo, fora da tela de visitas. */
  PENDENCIAS_READ = 'pendencias:read',
  PENDENCIAS_CREATE = 'pendencias:create',
  /** Tela web de pendências: lista da unidade e tratamento. */
  PENDENCIAS_WEB_READ = 'pendencias-web:read',
  PENDENCIAS_WEB_UPDATE = 'pendencias-web:update',
  /** Cadastro de tipos de pendência/solicitação. */
  TIPOS_PENDENCIA_READ = 'tipos-pendencia:read',
  TIPOS_PENDENCIA_CREATE = 'tipos-pendencia:create',
  TIPOS_PENDENCIA_UPDATE = 'tipos-pendencia:update',
  TIPOS_PENDENCIA_DELETE = 'tipos-pendencia:delete',
  TIPOS_PENDENCIA_AUDIT = 'tipos-pendencia:audit',

  /** Comercial — acompanhamento de vendas por vendedor. */
  COMERCIAL_ACOMPANHAMENTO_READ = 'comercial-acompanhamento:read',
  COMERCIAL_ACOMPANHAMENTO_COMISSAO = 'comercial-acompanhamento:comissao',
  /** Desempenho do Vendedor na home (só o vendedor do JWT). */
  COMERCIAL_ACOMPANHAMENTO_HOME = 'comercial-acompanhamento:home',
  /** Card resumo TOTAL da unidade na home (1 loja ou todas se sem vínculo). */
  COMERCIAL_ACOMPANHAMENTO_HOME_UNIDADE = 'comercial-acompanhamento:home-unidade',
  /** Comercial — análise por vendedor (comparar, ranking, evolução, semanas). */
  COMERCIAL_ANALISE_READ = 'comercial-analise:read',
  /** Resumo da análise comercial (semana atual × anterior) na home. */
  COMERCIAL_ANALISE_HOME = 'comercial-analise:home',
  /** Comercial — configuração de metas mensais. */
  COMERCIAL_META_READ = 'comercial-meta:read',
  COMERCIAL_META_UPDATE = 'comercial-meta:update',
  /** Comercial — configuração de faixas de comissão por vendedor. */
  COMERCIAL_COMISSAO_READ = 'comercial-comissao:read',
  COMERCIAL_COMISSAO_CREATE = 'comercial-comissao:create',
  COMERCIAL_COMISSAO_UPDATE = 'comercial-comissao:update',
  COMERCIAL_COMISSAO_DELETE = 'comercial-comissao:delete',
}

export const PERMISSION_GROUPS = {
  Configuração: [
    {
      key: Permission.CONFIGURACAO_ACCESS,
      label: 'Acessar tela de configuração',
    },
  ],
  Feriados: [
    { key: Permission.FERIADO_READ, label: 'Visualizar feriados' },
    { key: Permission.FERIADO_UPDATE, label: 'Incluir feriados (manual)' },
    { key: Permission.FERIADO_IMPORT, label: 'Importar feriados nacionais' },
    { key: Permission.FERIADO_DELETE, label: 'Remover feriados' },
  ],
  Usuários: [
    { key: Permission.USER_CREATE, label: 'Criar usuários' },
    { key: Permission.USER_READ, label: 'Visualizar usuários' },
    { key: Permission.USER_UPDATE, label: 'Editar usuários' },
    { key: Permission.USER_DELETE, label: 'Excluir usuários' },
    { key: Permission.USER_PRINT, label: 'Imprimir relatórios de usuários' },
    { key: Permission.USER_AUDIT, label: 'Visualizar auditoria' },
  ],
  'Fichas Técnicas': [
    { key: Permission.FICHA_TECNICA_CREATE, label: 'Criar fichas técnicas' },
    { key: Permission.FICHA_TECNICA_READ, label: 'Visualizar fichas técnicas' },
    { key: Permission.FICHA_TECNICA_UPDATE, label: 'Editar fichas técnicas' },
    { key: Permission.FICHA_TECNICA_DELETE, label: 'Excluir fichas técnicas' },
    { key: Permission.FICHA_TECNICA_AUDIT, label: 'Visualizar auditoria' },
  ],
  Auditoria: [
    { key: Permission.AUDIT_VIEW, label: 'Visualizar logs de auditoria' },
  ],
  Perfis: [
    { key: Permission.PROFILE_CREATE, label: 'Criar perfis' },
    { key: Permission.PROFILE_READ, label: 'Visualizar perfis' },
    { key: Permission.PROFILE_UPDATE, label: 'Editar perfis' },
    { key: Permission.PROFILE_DELETE, label: 'Excluir perfis' },
    {
      key: Permission.PROFILE_ASSIGN_USERS,
      label: 'Vincular usuários ao perfil (lista de perfis)',
    },
    {
      key: Permission.PROFILE_UNASSIGN_USERS,
      label: 'Remover vínculo de usuários ao perfil (lista de perfis)',
    },
  ],
  Certificados: [
    { key: Permission.CERTIFICADO_CREATE, label: 'Criar certificados' },
    { key: Permission.CERTIFICADO_READ, label: 'Visualizar certificados' },
    { key: Permission.CERTIFICADO_UPDATE, label: 'Editar certificados' },
    { key: Permission.CERTIFICADO_DELETE, label: 'Excluir certificados' },
    { key: Permission.CERTIFICADO_AUDIT, label: 'Visualizar auditoria' },
  ],
  Vendas: [
    { key: Permission.VENDA_CREATE, label: 'Criar vendas' },
    { key: Permission.VENDA_READ, label: 'Visualizar vendas' },
    { key: Permission.VENDA_UPDATE, label: 'Editar vendas' },
    { key: Permission.VENDA_DELETE, label: 'Excluir vendas' },
    { key: Permission.VENDA_BAIXAR, label: 'Baixar vendas' },
    { key: Permission.VENDA_REMOVE_BAIXA, label: 'Remover baixas' },
    { key: Permission.VENDA_AUDIT, label: 'Visualizar auditoria' },
    {
      key: Permission.VENDA_VIEW_VALOR_COMPRA,
      label: 'Visualizar valor de compra',
    },
    {
      key: Permission.VENDA_ACOMPANHAR,
      label: 'Acompanhar vendas por unidade',
    },
  ],
  'Fechamento de vendas': [
    { key: Permission.VENDA_FECHAR, label: 'Fechar vendas' },
    {
      key: Permission.VENDA_CANCELAR_FECHAMENTO,
      label: 'Cancelar fechamento de vendas',
    },
    {
      key: Permission.VENDA_ACESSAR_FECHAMENTO,
      label: 'Acessar tela de fechamento de vendas',
    },
    {
      key: Permission.VENDA_EDITAR_VALOR_COMPRA,
      label: 'Editar V. Compra e V. Fechamento na grade',
    },
    {
      key: Permission.VENDA_IMPORTAR_RPS_FECHAMENTO,
      label: 'Importar RPS (atualizar V. Fechamento)',
    },
  ],
  Caixa: [
    {
      key: Permission.VENDA_FECHAR_CAIXA,
      label: 'Fechar caixa consolidado (inclui importar ERP)',
    },
    {
      key: Permission.VENDA_REABRIR_CAIXA,
      label: 'Reabrir fechamento de caixa',
    },
  ],
  'Relatório Análise de Valores': [
    {
      key: Permission.VENDA_ANALISE_VALORES,
      label: 'Acessar relatório Análise de Valores',
    },
  ],
  Clientes: [
    { key: Permission.CLIENTE_CREATE, label: 'Criar clientes' },
    { key: Permission.CLIENTE_READ, label: 'Visualizar clientes' },
    { key: Permission.CLIENTE_UPDATE, label: 'Editar clientes' },
    { key: Permission.CLIENTE_DELETE, label: 'Excluir clientes' },
    { key: Permission.CLIENTE_AUDIT, label: 'Visualizar auditoria' },
  ],
  Vendedores: [
    { key: Permission.VENDEDOR_CREATE, label: 'Criar vendedores' },
    { key: Permission.VENDEDOR_READ, label: 'Visualizar vendedores' },
    { key: Permission.VENDEDOR_UPDATE, label: 'Editar vendedores' },
    { key: Permission.VENDEDOR_DELETE, label: 'Excluir vendedores' },
    { key: Permission.VENDEDOR_AUDIT, label: 'Visualizar auditoria' },
  ],
  Prescritores: [
    { key: Permission.PRESCRITOR_CREATE, label: 'Criar prescritores' },
    { key: Permission.PRESCRITOR_READ, label: 'Visualizar prescritores' },
    { key: Permission.PRESCRITOR_UPDATE, label: 'Editar prescritores' },
    { key: Permission.PRESCRITOR_DELETE, label: 'Excluir prescritores' },
    { key: Permission.PRESCRITOR_AUDIT, label: 'Visualizar auditoria' },
  ],
  'Folha — Funcionários': [
    {
      key: Permission.FOLHA_FUNCIONARIO_CREATE,
      label: 'Criar funcionários (folha)',
    },
    {
      key: Permission.FOLHA_FUNCIONARIO_READ,
      label: 'Visualizar funcionários (folha)',
    },
    {
      key: Permission.FOLHA_FUNCIONARIO_UPDATE,
      label: 'Editar funcionários (folha)',
    },
    {
      key: Permission.FOLHA_FUNCIONARIO_DELETE,
      label: 'Excluir funcionários (folha)',
    },
    {
      key: Permission.FOLHA_FUNCIONARIO_UPDATE_CONTA_BANCARIA,
      label: 'Alterar conta bancária (banco, conta e dígito)',
    },
    {
      key: Permission.FOLHA_FUNCIONARIO_UPDATE_INTEGRACAO_ERP,
      label: 'Alterar integração ERP',
    },
  ],
  'Folha — Cargos': [
    { key: Permission.FOLHA_CARGO_CREATE, label: 'Criar cargos (folha)' },
    { key: Permission.FOLHA_CARGO_READ, label: 'Visualizar cargos (folha)' },
    { key: Permission.FOLHA_CARGO_UPDATE, label: 'Editar cargos (folha)' },
    { key: Permission.FOLHA_CARGO_DELETE, label: 'Excluir cargos (folha)' },
    {
      key: Permission.FOLHA_CARGO_AUDIT,
      label: 'Visualizar auditoria de cargos (folha)',
    },
  ],
  'Folha — Setores': [
    { key: Permission.FOLHA_SETOR_CREATE, label: 'Criar setores (folha)' },
    { key: Permission.FOLHA_SETOR_READ, label: 'Visualizar setores (folha)' },
    { key: Permission.FOLHA_SETOR_UPDATE, label: 'Editar setores (folha)' },
    { key: Permission.FOLHA_SETOR_DELETE, label: 'Excluir setores (folha)' },
    {
      key: Permission.FOLHA_SETOR_AUDIT,
      label: 'Visualizar auditoria de setores (folha)',
    },
  ],
  'Folha — Verbas': [
    { key: Permission.FOLHA_VERBA_CREATE, label: 'Criar verbas (folha)' },
    { key: Permission.FOLHA_VERBA_READ, label: 'Visualizar verbas (folha)' },
    { key: Permission.FOLHA_VERBA_UPDATE, label: 'Editar verbas (folha)' },
    { key: Permission.FOLHA_VERBA_DELETE, label: 'Excluir verbas (folha)' },
    {
      key: Permission.FOLHA_VERBA_AUDIT,
      label: 'Visualizar auditoria de eventos (folha)',
    },
  ],
  'Folha — Tipos': [
    { key: Permission.FOLHA_TIPO_CREATE, label: 'Criar tipos de folha' },
    { key: Permission.FOLHA_TIPO_READ, label: 'Visualizar tipos de folha' },
    { key: Permission.FOLHA_TIPO_UPDATE, label: 'Editar tipos de folha' },
    { key: Permission.FOLHA_TIPO_DELETE, label: 'Excluir tipos de folha' },
  ],
  'Folha — Lançamentos': [
    {
      key: Permission.FOLHA_LANCAMENTO_CREATE,
      label: 'Criar capa e itens da folha',
    },
    {
      key: Permission.FOLHA_LANCAMENTO_READ,
      label: 'Visualizar lançamentos da folha',
    },
    {
      key: Permission.FOLHA_LANCAMENTO_UPDATE,
      label: 'Editar valores de itens da folha',
    },
    {
      key: Permission.FOLHA_LANCAMENTO_DELETE,
      label: 'Excluir itens da folha',
    },
    {
      key: Permission.FOLHA_LANCAMENTO_DELETE_CAPA,
      label: 'Excluir folha (capa) do funcionário',
    },
    {
      key: Permission.FOLHA_LANCAMENTO_CONGELAR_CAPA,
      label: 'Congelar folha (capa) do funcionário',
    },
    {
      key: Permission.FOLHA_LANCAMENTO_LIBERAR_CAPA,
      label: 'Liberar folha (capa) para modificação',
    },
    {
      key: Permission.FOLHA_LANCAMENTO_ENVIAR_RECIBO_WHATSAPP,
      label: 'Enviar recibo por WhatsApp (lançamento — individual)',
    },
    {
      key: Permission.FOLHA_LANCAMENTO_GERAR_ARQUIVO_PAGAMENTO,
      label: 'Gerar arquivo de pagamento PagBank (XLSX)',
    },
  ],
  'Folha — Controle': [
    {
      key: Permission.FOLHA_FECHAMENTO_READ,
      label: 'Visualizar controle de competências da folha',
    },
    {
      key: Permission.FOLHA_FECHAMENTO_REGISTRAR_ABERTURA,
      label: 'Registrar abertura de competência',
    },
    {
      key: Permission.FOLHA_FECHAMENTO_FECHAR,
      label: 'Fechar lote da competência',
    },
    {
      key: Permission.FOLHA_FECHAMENTO_REABRIR,
      label: 'Reabrir competência (lote fechado)',
    },
    {
      key: Permission.FOLHA_FECHAMENTO_ENVIAR_RECIBOS_WHATSAPP,
      label: 'Enviar recibos por WhatsApp (controle — em massa)',
    },
  ],
  'Folha — Atendimento WhatsApp': [
    {
      key: Permission.FOLHA_WHATSAPP_READ,
      label: 'Visualizar inbox e conversas WhatsApp (folha)',
    },
    {
      key: Permission.FOLHA_WHATSAPP_REPLY,
      label: 'Responder conversas WhatsApp na janela de 24h',
    },
  ],
  'Orçamentos — Motivos': [
    {
      key: Permission.ORCAMENTO_MOTIVO_CREATE,
      label: 'Criar motivos de rejeição',
    },
    {
      key: Permission.ORCAMENTO_MOTIVO_READ,
      label: 'Visualizar motivos de rejeição',
    },
    {
      key: Permission.ORCAMENTO_MOTIVO_UPDATE,
      label: 'Editar motivos de rejeição',
    },
    {
      key: Permission.ORCAMENTO_MOTIVO_DELETE,
      label: 'Excluir motivos de rejeição',
    },
  ],
  Orçamentos: [
    {
      key: Permission.ORCAMENTO_REJEITADO_READ,
      label: 'Visualizar orçamentos rejeitados',
    },
    {
      key: Permission.ORCAMENTO_APROVADO_READ,
      label: 'Visualizar orçamentos aprovados',
    },
    {
      key: Permission.ORCAMENTO_VIEW_VALORES,
      label: 'Visualizar valores',
    },
    {
      key: Permission.ORCAMENTO_REJEITADO_UPDATE,
      label: 'Registrar motivos de rejeição',
    },
    {
      key: Permission.ORCAMENTO_REJEITADO_SYNC,
      label: 'Atualizar orçamentos',
    },
    {
      key: Permission.ORCAMENTO_PRINT,
      label: 'Imprimir',
    },
  ],
  'Orçamentos — Imagem': [
    {
      key: Permission.ORCAMENTO_IMAGEM_GERAR,
      label: 'Gerar imagem do orçamento',
    },
    {
      key: Permission.ORCAMENTO_IMAGEM_UPDATE,
      label: 'Alterar topo e rodapé da imagem do orçamento',
    },
  ],
  'Orçamentos — Dashboard': [
    {
      key: Permission.ORCAMENTO_DASHBOARD_READ,
      label: 'Visualizar painel de indicadores de orçamentos',
    },
    {
      key: Permission.ORCAMENTO_DASHBOARD_VIEW_VALORES,
      label: 'Visualizar valores monetários no painel de orçamentos',
    },
  ],
  'Produção — Configuração': [
    {
      key: Permission.PRODUCAO_CONFIG_READ,
      label: 'Visualizar configuração de produção (etapas remuneradas)',
    },
    {
      key: Permission.PRODUCAO_CONFIG_UPDATE,
      label: 'Editar configuração de produção (etapas remuneradas)',
    },
    {
      key: Permission.PRODUCAO_CONFIG_UPDATE_CODIGO_USUARIO_ERP,
      label: 'Atualizar código usuário ERP na config de produção',
    },
  ],
  'Produção — Produtividade': [
    {
      key: Permission.PRODUCAO_PRODUTIVIDADE_READ,
      label: 'Visualizar produtividade de produção',
    },
    {
      key: Permission.PRODUCAO_PRODUTIVIDADE_READ_ALERTAS,
      label: 'Visualizar alertas da produtividade',
    },
  ],
  'Produção — Acompanhamento': [
    {
      key: Permission.PRODUCAO_ACOMPANHAMENTO_READ,
      label: 'Visualizar acompanhamento da fila de produção',
    },
  ],
  'Produção — Horários': [
    {
      key: Permission.PRODUCAO_JORNADA_READ,
      label: 'Visualizar horários de produção (jornada)',
    },
    {
      key: Permission.PRODUCAO_JORNADA_UPDATE,
      label: 'Editar horários de produção (jornada)',
    },
  ],
  'Produção — Painel de retirada': [
    {
      key: Permission.PRODUCAO_PAINEL_READ,
      label: 'Visualizar painel de retirada',
    },
  ],
  'Produção — Painel de retirada (config)': [
    {
      key: Permission.PRODUCAO_PAINEL_CONFIG_READ,
      label: 'Visualizar configuração do painel de retirada',
    },
    {
      key: Permission.PRODUCAO_PAINEL_CONFIG_UPDATE,
      label: 'Editar configuração do painel de retirada',
    },
  ],
  'Visitação — Painel Médico': [
    {
      key: Permission.VISITACAO_PAINEL_MEDICO_READ,
      label: 'Visualizar painel médico (visitação)',
    },
  ],
  'Visitação — Acompanhamento': [
    {
      key: Permission.VISITACAO_ACOMPANHAMENTO_READ,
      label: 'Visualizar acompanhamento (visitação)',
    },
    {
      key: Permission.VISITACAO_ACOMPANHAMENTO_COMISSAO,
      label: 'Visualizar faixa e valor de comissão no acompanhamento',
    },
    {
      key: Permission.VISITACAO_FECHAMENTO_FECHAR,
      label: 'Fechar competência da visitação (retrato da unidade)',
    },
    {
      key: Permission.VISITACAO_FECHAMENTO_FECHAR_SEM_CAIXA,
      label:
        'Fechar visitação sem exigir caixa confirmado (backfill / períodos sem uso do NEST)',
    },
    {
      key: Permission.VISITACAO_FECHAMENTO_REABRIR,
      label: 'Reabrir competência da visitação',
    },
  ],
  'Visitação — Análise': [
    {
      key: Permission.VISITACAO_ANALISE_READ,
      label: 'Visualizar análise de visitação (evolução e indicadores)',
    },
  ],
  'Visitação — Configuração Metas': [
    {
      key: Permission.VISITACAO_META_READ,
      label: 'Visualizar configuração de metas',
    },
    {
      key: Permission.VISITACAO_META_UPDATE,
      label: 'Editar metas e copiar mês anterior',
    },
  ],
  'Visitação — Configuração Comissões': [
    {
      key: Permission.VISITACAO_COMISSAO_READ,
      label: 'Visualizar faixas de comissão',
    },
    {
      key: Permission.VISITACAO_COMISSAO_CREATE,
      label: 'Incluir faixas de comissão',
    },
    {
      key: Permission.VISITACAO_COMISSAO_UPDATE,
      label: 'Editar faixas de comissão',
    },
    {
      key: Permission.VISITACAO_COMISSAO_DELETE,
      label: 'Excluir faixas de comissão',
    },
  ],
  'Visitas Médicas — Tipos': [
    {
      key: Permission.TIPOS_VISITA_READ,
      label: 'Visualizar tipos de visita',
    },
    {
      key: Permission.TIPOS_VISITA_CREATE,
      label: 'Incluir tipos de visita',
    },
    {
      key: Permission.TIPOS_VISITA_UPDATE,
      label: 'Editar tipos de visita',
    },
    {
      key: Permission.TIPOS_VISITA_DELETE,
      label: 'Excluir tipos de visita',
    },
    {
      key: Permission.TIPOS_VISITA_AUDIT,
      label: 'Visualizar auditoria',
    },
  ],
  'Visitas Médicas — Cores dos dias': [
    {
      key: Permission.VISITA_COR_DIAS_READ,
      label: 'Visualizar cores dos dias da visita',
    },
    {
      key: Permission.VISITA_COR_DIAS_CREATE,
      label: 'Incluir cores dos dias da visita',
    },
    {
      key: Permission.VISITA_COR_DIAS_UPDATE,
      label: 'Editar cores dos dias da visita',
    },
    {
      key: Permission.VISITA_COR_DIAS_DELETE,
      label: 'Excluir cores dos dias da visita',
    },
    {
      key: Permission.VISITA_COR_DIAS_AUDIT,
      label: 'Visualizar auditoria',
    },
  ],
  'Visitas Médicas — Visitas (app)': [
    {
      key: Permission.VISITAS_READ,
      label: 'Visualizar carteira e visitas',
    },
    {
      key: Permission.VISITAS_CREATE,
      label: 'Iniciar visita',
    },
    {
      key: Permission.VISITAS_UPDATE,
      label: 'Encerrar e alterar a própria visita',
    },
    {
      key: Permission.VISITAS_DELETE,
      label: 'Excluir a própria visita',
    },
    {
      key: Permission.VISITAS_GERIR,
      label: 'Alterar ou excluir visita da equipe',
    },
    {
      key: Permission.VISITAS_AUDIT,
      label: 'Visualizar auditoria',
    },
  ],
  'Visitas Médicas — Agenda (app)': [
    {
      key: Permission.VISITAS_AGENDA_READ,
      label: 'Visualizar agenda/calendário de visitas (app)',
    },
    {
      key: Permission.VISITAS_AGENDA_CREATE,
      label: 'Agendar visita no calendário (app)',
    },
    {
      key: Permission.VISITAS_AGENDA_UPDATE,
      label: 'Alterar agendamento no calendário (app)',
    },
    {
      key: Permission.VISITAS_AGENDA_DELETE,
      label: 'Excluir agendamento no calendário (app)',
    },
  ],
  'Visitas Médicas — Agenda (web)': [
    {
      key: Permission.VISITAS_AGENDA_WEB_READ,
      label: 'Visualizar agenda de visitas na web',
    },
    {
      key: Permission.VISITAS_AGENDA_WEB_CREATE,
      label: 'Agendar visita na web (por visitador)',
    },
    {
      key: Permission.VISITAS_AGENDA_WEB_UPDATE,
      label: 'Alterar agendamento na web (por visitador)',
    },
    {
      key: Permission.VISITAS_AGENDA_WEB_DELETE,
      label: 'Excluir agendamento na web (por visitador)',
    },
  ],
  'Visitas Médicas — Pendências (app)': [
    {
      key: Permission.PENDENCIAS_READ,
      label: 'Visualizar pendências no aplicativo',
    },
    {
      key: Permission.PENDENCIAS_CREATE,
      label: 'Registrar pendências no aplicativo',
    },
  ],
  'Visitas Médicas — Pendências (web)': [
    {
      key: Permission.PENDENCIAS_WEB_READ,
      label: 'Visualizar pendências no web',
    },
    {
      key: Permission.PENDENCIAS_WEB_UPDATE,
      label: 'Tratar pendências no web',
    },
  ],
  'Visitas Médicas — Tipos de pendência': [
    {
      key: Permission.TIPOS_PENDENCIA_READ,
      label: 'Visualizar tipos de pendência',
    },
    {
      key: Permission.TIPOS_PENDENCIA_CREATE,
      label: 'Incluir tipos de pendência',
    },
    {
      key: Permission.TIPOS_PENDENCIA_UPDATE,
      label: 'Editar tipos de pendência',
    },
    {
      key: Permission.TIPOS_PENDENCIA_DELETE,
      label: 'Excluir tipos de pendência',
    },
    {
      key: Permission.TIPOS_PENDENCIA_AUDIT,
      label: 'Visualizar auditoria',
    },
  ],
  'Home — Cards': [
    {
      key: Permission.COMERCIAL_ACOMPANHAMENTO_HOME,
      label: 'Desempenho do Vendedor (comercial)',
    },
    {
      key: Permission.COMERCIAL_ACOMPANHAMENTO_HOME_UNIDADE,
      label: 'Resumo Unidade (comercial)',
    },
    {
      key: Permission.COMERCIAL_ANALISE_HOME,
      label: 'Análise comercial (resumo da semana)',
    },
  ],
  'Comercial — Acompanhamento': [
    {
      key: Permission.COMERCIAL_ACOMPANHAMENTO_READ,
      label: 'Visualizar acompanhamento comercial',
    },
    {
      key: Permission.COMERCIAL_ACOMPANHAMENTO_COMISSAO,
      label: 'Visualizar faixa e valor de comissão no acompanhamento',
    },
  ],
  'Comercial — Análise': [
    {
      key: Permission.COMERCIAL_ANALISE_READ,
      label: 'Visualizar análise comercial por vendedor',
    },
  ],
  'Comercial — Configuração Metas': [
    {
      key: Permission.COMERCIAL_META_READ,
      label: 'Visualizar configuração de metas comerciais',
    },
    {
      key: Permission.COMERCIAL_META_UPDATE,
      label: 'Editar metas comerciais e copiar mês anterior',
    },
  ],
  'Comercial — Configuração Comissões': [
    {
      key: Permission.COMERCIAL_COMISSAO_READ,
      label: 'Visualizar faixas de comissão comercial',
    },
    {
      key: Permission.COMERCIAL_COMISSAO_CREATE,
      label: 'Incluir faixas de comissão comercial',
    },
    {
      key: Permission.COMERCIAL_COMISSAO_UPDATE,
      label: 'Editar faixas de comissão comercial',
    },
    {
      key: Permission.COMERCIAL_COMISSAO_DELETE,
      label: 'Excluir faixas de comissão comercial',
    },
  ],
};

export const ALL_PERMISSIONS = Object.values(Permission);
