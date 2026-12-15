export enum OrcamentoStatus {
  APROVADO = 'APROVADO',
  /** Já foi REJEITADO no sistema e o ERP voltou a aprovar (QTAPROV > 0). */
  CONVERTIDO = 'CONVERTIDO',
  REJEITADO = 'REJEITADO',
}

/** Status que contam como aprovados em KPIs, filtros e permissão orcamento-aprovado:read. */
export const ORCAMENTO_STATUS_APROVADOS: readonly OrcamentoStatus[] = [
  OrcamentoStatus.APROVADO,
  OrcamentoStatus.CONVERTIDO,
] as const;

export function isOrcamentoStatusAprovadoLike(
  status: OrcamentoStatus | string | null | undefined,
): boolean {
  return (
    status === OrcamentoStatus.APROVADO ||
    status === OrcamentoStatus.CONVERTIDO
  );
}

export function expandOrcamentoStatusFiltroAprovado(
  statusList: OrcamentoStatus[],
): OrcamentoStatus[] {
  if (!statusList.includes(OrcamentoStatus.APROVADO)) {
    return statusList;
  }
  if (statusList.includes(OrcamentoStatus.CONVERTIDO)) {
    return statusList;
  }
  return [...statusList, OrcamentoStatus.CONVERTIDO];
}
