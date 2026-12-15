/** Módulos de permissão alinhados ao menu lateral (ordem de exibição). */
export interface PermissionModuleConfig {
  key: string;
  label: string;
  groupKeys: string[];
}

export const PERMISSION_MODULE_CONFIG: PermissionModuleConfig[] = [
  {
    key: 'home',
    label: 'Tela inicial',
    groupKeys: ['Home — Cards'],
  },
  {
    key: 'sistema',
    label: 'Sistema',
    groupKeys: ['Configuração', 'Feriados', 'Usuários', 'Perfis', 'Auditoria'],
  },
  {
    key: 'fichas',
    label: 'Fichas',
    groupKeys: ['Fichas Técnicas', 'Certificados'],
  },
  {
    key: 'vendas',
    label: 'Vendas',
    groupKeys: [
      'Vendas',
      'Fechamento de vendas',
      'Caixa',
      'Relatório Análise de Valores',
    ],
  },
  {
    key: 'cadastros',
    label: 'Cadastros',
    groupKeys: ['Clientes', 'Vendedores', 'Prescritores'],
  },
  {
    key: 'folha',
    label: 'Folha',
    groupKeys: [
      'Folha — Funcionários',
      'Folha — Cargos',
      'Folha — Setores',
      'Folha — Verbas',
      'Folha — Tipos',
      'Folha — Lançamentos',
      'Folha — Controle',
      'Folha — Atendimento WhatsApp',
    ],
  },
  {
    key: 'orcamentos',
    label: 'Orçamentos',
    groupKeys: [
      'Orçamentos — Motivos',
      'Orçamentos',
      'Orçamentos — Imagem',
      'Orçamentos — Dashboard',
    ],
  },
  {
    key: 'producao',
    label: 'Produção',
    groupKeys: [
      'Produção — Configuração',
      'Produção — Horários',
      'Produção — Acompanhamento',
      'Produção — Produtividade',
      'Produção — Painel de retirada',
      'Produção — Painel de retirada (config)',
    ],
  },
  {
    key: 'visitacao',
    label: 'Visitação',
    groupKeys: [
      'Visitação — Painel Médico',
      'Visitação — Acompanhamento',
      'Visitação — Análise',
      'Visitação — Configuração Metas',
      'Visitação — Configuração Comissões',
    ],
  },
  {
    key: 'visitas-medicas',
    label: 'Visitas Médicas',
    groupKeys: [
      'Visitas Médicas — Tipos',
      'Visitas Médicas — Cores dos dias',
      'Visitas Médicas — Visitas (app)',
      'Visitas Médicas — Agenda (app)',
      'Visitas Médicas — Agenda (web)',
      'Visitas Médicas — Pendências (app)',
      'Visitas Médicas — Pendências (web)',
      'Visitas Médicas — Tipos de pendência',
    ],
  },
  {
    key: 'comercial',
    label: 'Comercial',
    groupKeys: [
      'Comercial — Acompanhamento',
      'Comercial — Análise',
      'Comercial — Configuração Metas',
      'Comercial — Configuração Comissões',
    ],
  },
];
