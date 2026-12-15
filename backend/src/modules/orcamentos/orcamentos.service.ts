import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository, SelectQueryBuilder } from 'typeorm';
import { Orcamento } from './entities/orcamento.entity';
import { OrcamentoMotivoRejeicao } from './entities/orcamento-motivo-rejeicao.entity';
import {
  FindOrcamentosDto,
  OrcamentoListaStatusFiltro,
} from './dto/find-orcamentos.dto';
import { BulkUpdateRejeitadosDto } from './dto/bulk-update-rejeitados.dto';
import {
  PaginatedResponseDto,
  PaginationMetaDto,
} from '../../common/dto/paginated-response.dto';
import {
  OrcamentoStatus,
  ORCAMENTO_STATUS_APROVADOS,
} from '../../common/enums/orcamento-status.enum';
import { Permission } from '../../common/enums/permission.enum';
import { Usuario } from '../usuarios/entities/usuario.entity';
import {
  resolverEscopoListaFechamentoPorUsuario,
  usuarioPodeGerenciarUnidade,
} from '../folha/utils/folha-unidade-scope.util';
import { getUsuarioPermissoes } from '../../common/utils/usuario-permissoes.util';
import {
  sqlNomePrescritorJoin,
  sqlOnPrescritores,
} from '../../common/utils/prescritor-crm.util';

/** Orçamento com nome hidratado de `prescritores` (contrato API). */
export type OrcamentoComNomeMedico = Orcamento & {
  nomeMedico?: string | null;
};

const EXPR_NOME_MEDICO = sqlNomePrescritorJoin('pr_nome', `''`);
const LABEL_MEDICO = `CONCAT(TRIM(${EXPR_NOME_MEDICO}), ' - ', o.unidade)`;

const SORTABLE_FIELDS: Record<string, string> = {
  dataOrcamento: 'o.dataOrcamento',
  nrOrcamento: 'o.nrOrcamento',
  nomeCliente: 'o.nomeCliente',
  nomeVendedor: 'o.nomeVendedor',
  nomeMedico: EXPR_NOME_MEDICO,
  unidade: 'o.unidade',
  precoCobrado: 'o.precoCobrado',
  status: 'o.status',
};

const LIMITE_OPCOES_FILTRO = 5000;

@Injectable()
export class OrcamentosService {
  constructor(
    @InjectRepository(Orcamento)
    private readonly orcamentoRepo: Repository<Orcamento>,
    @InjectRepository(OrcamentoMotivoRejeicao)
    private readonly motivoRepo: Repository<OrcamentoMotivoRejeicao>,
  ) {}

  async findOrcamentos(
    dto: FindOrcamentosDto,
    usuario: Usuario,
  ): Promise<PaginatedResponseDto<OrcamentoComNomeMedico>> {
    if (dto.relatorio) {
      this.assertPermissaoRelatorio(usuario);
    }

    const page = dto.page ?? 1;
    const limit = dto.limit ?? 10;
    const statusList = this.resolverStatusLista(dto.status, usuario);
    const incluiFiltroMotivo =
      statusList.includes(OrcamentoStatus.REJEITADO) ||
      statusList.includes(OrcamentoStatus.CONVERTIDO);

    const escopo = resolverEscopoListaFechamentoPorUsuario(
      usuario,
      dto.unidade,
    );

    const qb = this.orcamentoRepo
      .createQueryBuilder('o')
      .leftJoinAndSelect('o.motivoRejeicao', 'motivo')
      .leftJoin(
        'prescritores',
        'pr_nome',
        sqlOnPrescritores(
          'o."crmMedico"',
          'o."ufcrmMedico"',
          'pr_nome',
          'o.pfcrm',
          'o.unidade',
        ),
      )
      .addSelect('pr_nome.nome', 'joined_nome_medico')
      .where('o.status IN (:...statusList)', { statusList });

    if (escopo !== 'ALL') {
      qb.andWhere('o.unidade = :unidadeEscopo', { unidadeEscopo: escopo });
    }

    if (dto.nrOrcamento?.trim()) {
      qb.andWhere('o.nrOrcamento ILIKE :nrOrcamento', {
        nrOrcamento: `%${dto.nrOrcamento.trim()}%`,
      });
    }

    if (dto.nomeCliente?.trim()) {
      qb.andWhere('o.nomeCliente ILIKE :nomeCliente', {
        nomeCliente: `%${dto.nomeCliente.trim()}%`,
      });
    }

    if (dto.nomeVendedor?.trim()) {
      qb.andWhere('o.nomeVendedor ILIKE :nomeVendedor', {
        nomeVendedor: `%${dto.nomeVendedor.trim()}%`,
      });
    }

    if (dto.nomesMedico?.length) {
      qb.andWhere(`${LABEL_MEDICO} IN (:...nomesMedico)`, {
        nomesMedico: dto.nomesMedico,
      });
    }

    if (incluiFiltroMotivo) {
      const motivoIds = [
        ...new Set(
          (dto.motivoRejeicaoIds?.length
            ? dto.motivoRejeicaoIds
            : dto.motivoRejeicaoId
              ? [dto.motivoRejeicaoId]
              : []
          ).filter((id) => !!id),
        ),
      ];
      const incluirSemMotivo = dto.comMotivo === false;

      if (motivoIds.length > 0 && incluirSemMotivo) {
        qb.andWhere(
          '(o.motivoRejeicaoId IN (:...motivoRejeicaoIds) OR o.motivoRejeicaoId IS NULL)',
          { motivoRejeicaoIds: motivoIds },
        );
      } else if (motivoIds.length > 0) {
        qb.andWhere('o.motivoRejeicaoId IN (:...motivoRejeicaoIds)', {
          motivoRejeicaoIds: motivoIds,
        });
      } else if (dto.comMotivo === true) {
        qb.andWhere('o.motivoRejeicaoId IS NOT NULL');
      } else if (incluirSemMotivo) {
        qb.andWhere('o.motivoRejeicaoId IS NULL');
      }
    }

    if (dto.dataInicial && dto.dataFinal) {
      qb.andWhere('o.dataOrcamento >= :dataInicial', {
        dataInicial: dto.dataInicial,
      });
      qb.andWhere('o.dataOrcamento <= :dataFinal', {
        dataFinal: dto.dataFinal,
      });
    } else if (dto.dataInicial) {
      qb.andWhere('o.dataOrcamento > :dataInicial', {
        dataInicial: dto.dataInicial,
      });
    } else if (dto.dataFinal) {
      qb.andWhere('o.dataOrcamento <= :dataFinal', {
        dataFinal: dto.dataFinal,
      });
    }

    this.aplicarFiltrosValor(qb, dto, usuario);

    const sortField =
      SORTABLE_FIELDS[dto.sortBy ?? 'dataOrcamento'] ??
      SORTABLE_FIELDS.dataOrcamento;
    const sortOrder = dto.sortOrder === 'asc' ? 'ASC' : 'DESC';
    qb.orderBy(sortField, sortOrder).addOrderBy('o.nrOrcamento', 'ASC');

    const total = await qb.clone().getCount();
    const { entities, raw } = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getRawAndEntities();

    const visualizarValores = this.usuarioPodeVisualizarValores(usuario);

    const data: OrcamentoComNomeMedico[] = entities.map((item, i) => {
      const mascarado = this.mascararValoresOrcamento(item, visualizarValores);
      const nomeRaw = raw[i] as { joined_nome_medico?: string | null };
      return {
        ...mascarado,
        nomeMedico: nomeRaw?.joined_nome_medico ?? null,
      };
    });

    return new PaginatedResponseDto(
      data,
      new PaginationMetaDto(page, limit, total),
    );
  }

  async getOpcoesFiltroOrcamentos(
    dto: Pick<
      FindOrcamentosDto,
      'unidade' | 'dataInicial' | 'dataFinal' | 'status'
    >,
    usuario: Usuario,
  ): Promise<{
    medicos: {
      nome: string;
      total: number;
      aprovados: number;
      rejeitados: number;
    }[];
  }> {
    const statusList = this.resolverStatusLista(dto.status, usuario);
    const escopo = resolverEscopoListaFechamentoPorUsuario(
      usuario,
      dto.unidade,
    );

    const qb = this.orcamentoRepo
      .createQueryBuilder('o')
      .leftJoin(
        'prescritores',
        'pr_nome',
        sqlOnPrescritores(
          'o."crmMedico"',
          'o."ufcrmMedico"',
          'pr_nome',
          'o.pfcrm',
          'o.unidade',
        ),
      )
      .select(LABEL_MEDICO, 'nome')
      .addSelect('COUNT(*)', 'total')
      .addSelect(
        `SUM(CASE WHEN o.status IN (:...statusAprovados) THEN 1 ELSE 0 END)`,
        'aprovados',
      )
      .addSelect(
        `SUM(CASE WHEN o.status = :rejeitado THEN 1 ELSE 0 END)`,
        'rejeitados',
      )
      .where(`${EXPR_NOME_MEDICO} IS NOT NULL`)
      .andWhere(`TRIM(${EXPR_NOME_MEDICO}) <> ''`)
      .andWhere('o.status IN (:...statusList)', { statusList })
      .setParameter('statusAprovados', [...ORCAMENTO_STATUS_APROVADOS])
      .setParameter('rejeitado', OrcamentoStatus.REJEITADO)
      .groupBy(LABEL_MEDICO)
      .orderBy('nome', 'ASC')
      .limit(LIMITE_OPCOES_FILTRO);

    if (escopo !== 'ALL') {
      qb.andWhere('o.unidade = :unidadeEscopo', { unidadeEscopo: escopo });
    }

    if (dto.dataInicial && dto.dataFinal) {
      qb.andWhere('o.dataOrcamento >= :dataInicial', {
        dataInicial: dto.dataInicial,
      });
      qb.andWhere('o.dataOrcamento <= :dataFinal', {
        dataFinal: dto.dataFinal,
      });
    } else if (dto.dataInicial) {
      qb.andWhere('o.dataOrcamento > :dataInicial', {
        dataInicial: dto.dataInicial,
      });
    } else if (dto.dataFinal) {
      qb.andWhere('o.dataOrcamento <= :dataFinal', {
        dataFinal: dto.dataFinal,
      });
    }

    const medicos = await qb.getRawMany<{
      nome: string;
      total: string;
      aprovados: string;
      rejeitados: string;
    }>();

    return {
      medicos: medicos.map((r) => ({
        nome: r.nome,
        total: Number(r.total) || 0,
        aprovados: Number(r.aprovados) || 0,
        rejeitados: Number(r.rejeitados) || 0,
      })),
    };
  }

  private usuarioPodeLerRejeitados(usuario: Usuario): boolean {
    return getUsuarioPermissoes(usuario).includes(
      Permission.ORCAMENTO_REJEITADO_READ,
    );
  }

  private usuarioPodeLerAprovados(usuario: Usuario): boolean {
    return getUsuarioPermissoes(usuario).includes(
      Permission.ORCAMENTO_APROVADO_READ,
    );
  }

  private resolverStatusLista(
    statusFiltro: OrcamentoListaStatusFiltro | undefined,
    usuario: Usuario,
  ): OrcamentoStatus[] {
    const podeRejeitados = this.usuarioPodeLerRejeitados(usuario);
    const podeAprovados = this.usuarioPodeLerAprovados(usuario);

    if (!podeRejeitados && !podeAprovados) {
      throw new ForbiddenException(
        'Acesso negado. Permissão necessária para visualizar orçamentos.',
      );
    }

    const filtro =
      statusFiltro ??
      (podeRejeitados && podeAprovados
        ? 'TODOS'
        : podeAprovados
          ? 'APROVADO'
          : 'REJEITADO');

    if (filtro === 'APROVADO') {
      if (!podeAprovados) {
        throw new ForbiddenException(
          'Acesso negado. Permissão necessária: orcamento-aprovado:read',
        );
      }
      return [...ORCAMENTO_STATUS_APROVADOS];
    }

    if (filtro === 'CONVERTIDO') {
      if (!podeAprovados) {
        throw new ForbiddenException(
          'Acesso negado. Permissão necessária: orcamento-aprovado:read',
        );
      }
      return [OrcamentoStatus.CONVERTIDO];
    }

    if (filtro === 'REJEITADO') {
      if (!podeRejeitados) {
        throw new ForbiddenException(
          'Acesso negado. Permissão necessária: orcamento-rejeitado:read',
        );
      }
      return [OrcamentoStatus.REJEITADO];
    }

    if (!podeRejeitados || !podeAprovados) {
      throw new ForbiddenException(
        'Acesso negado. Visualizar todos os orçamentos exige permissão para aprovados e rejeitados.',
      );
    }

    return [
      OrcamentoStatus.APROVADO,
      OrcamentoStatus.CONVERTIDO,
      OrcamentoStatus.REJEITADO,
    ];
  }

  async atualizarRejeitadosEmMassa(
    dto: BulkUpdateRejeitadosDto,
    usuario: Usuario,
  ): Promise<{ atualizados: number }> {
    const motivo = await this.motivoRepo.findOne({
      where: { id: dto.motivoRejeicaoId, ativo: true },
    });
    if (!motivo) {
      throw new BadRequestException('Motivo de rejeição inválido ou inativo.');
    }

    const orcamentos = await this.orcamentoRepo.find({
      where: {
        id: In(dto.ids),
        status: OrcamentoStatus.REJEITADO,
      },
    });

    const elegiveis = orcamentos.filter((o) =>
      usuarioPodeGerenciarUnidade(usuario, o.unidade),
    );

    if (elegiveis.length === 0) {
      throw new BadRequestException(
        'Nenhum orçamento elegível para atualização.',
      );
    }

    const observacao = dto.observacaoRejeicao?.trim() || null;

    for (const orcamento of elegiveis) {
      orcamento.motivoRejeicaoId = motivo.id;
      orcamento.observacaoRejeicao = observacao;
    }

    await this.orcamentoRepo.save(elegiveis);
    return { atualizados: elegiveis.length };
  }

  private assertPermissaoRelatorio(usuario: Usuario): void {
    if (!getUsuarioPermissoes(usuario).includes(Permission.ORCAMENTO_PRINT)) {
      throw new ForbiddenException(
        'Acesso negado. Permissão necessária: orcamento:print',
      );
    }
  }

  private aplicarFiltrosValor(
    qb: SelectQueryBuilder<Orcamento>,
    dto: Pick<FindOrcamentosDto, 'valorMaiorIgual' | 'valorMenorIgual'>,
    usuario: Usuario,
  ): void {
    const temMaior =
      dto.valorMaiorIgual != null && !Number.isNaN(dto.valorMaiorIgual);
    const temMenor =
      dto.valorMenorIgual != null && !Number.isNaN(dto.valorMenorIgual);

    if (!temMaior && !temMenor) {
      return;
    }

    if (!this.usuarioPodeVisualizarValores(usuario)) {
      throw new ForbiddenException(
        'Acesso negado. Filtrar por valor exige a permissão orcamento:view-valores.',
      );
    }

    if (temMaior && temMenor && dto.valorMaiorIgual! > dto.valorMenorIgual!) {
      throw new BadRequestException(
        'Valor maior ou igual não pode ser superior ao valor menor ou igual.',
      );
    }

    if (temMaior) {
      qb.andWhere('o.precoVenda >= :valorMaiorIgual', {
        valorMaiorIgual: dto.valorMaiorIgual,
      });
    }
    if (temMenor) {
      qb.andWhere('o.precoVenda <= :valorMenorIgual', {
        valorMenorIgual: dto.valorMenorIgual,
      });
    }
  }

  private usuarioPodeVisualizarValores(usuario: Usuario): boolean {
    return getUsuarioPermissoes(usuario).includes(
      Permission.ORCAMENTO_VIEW_VALORES,
    );
  }

  private mascararValoresOrcamento(
    orcamento: Orcamento,
    visualizarValores: boolean,
  ): Orcamento {
    if (visualizarValores) {
      return orcamento;
    }
    return {
      ...orcamento,
      precoCobrado: 0,
      precoVenda: 0,
      descontoFormula: 0,
    };
  }
}
