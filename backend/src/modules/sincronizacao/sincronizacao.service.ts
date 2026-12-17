import {
  Injectable,
  Logger,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { SincronizacaoConfig } from './entities/sincronizacao-config.entity';
import { Cliente } from '../clientes/entities/cliente.entity';
import { Prescritor } from '../prescritores/entities/prescritor.entity';
import { Orcamento } from '../orcamentos/entities/orcamento.entity';
import { Unidade } from '../../common/enums/unidade.enum';
import { OrcamentoStatus } from '../../common/enums/orcamento-status.enum';
import {
  normalizarTextoLegado,
  padronizarDescricaoLegado,
  padronizarNomeDeSistemaLegado,
  padronizarNomeLegadoNullable,
} from '../../common/utils/encoding-legado.util';
import { garantirPrescritorPorCrmUf } from '../../common/utils/prescritor-crm.util';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { PainelMedicosService } from '../painel-medicos/painel-medicos.service';
import { ProducaoEtapasService } from '../producao-etapas/producao-etapas.service';
import { ProducaoCertificadosService } from '../producao-certificados/producao-certificados.service';
import { parsePainelContratoRepresentantes } from '../../common/utils/painel-config.util';
import {
  dividirPeriodoEmSegmentosPorDias,
  normalizarDataIso,
  subtrairDiasIso,
} from '../../common/utils/data-date.util';
import {
  MENSAGEM_ERRO_CONEXAO_AGENTE,
  mensagemErroChamadaAgente,
} from '../../common/utils/formatar-erro-agente.util';
import { fetchAgenteComRetry } from '../../common/utils/fetch-agente-com-retry.util';
import {
  ImportarProducaoEtapasDto,
  ImportarProducaoEtapasResponseDto,
  ImportarProducaoCertificadosResponseDto,
} from './dto/importar-producao-etapas.dto';
import {
  ImportarOrcamentosDto,
  ImportarOrcamentosResponseDto,
} from './dto/importar-orcamentos.dto';
import { ImportacaoManualProgressService } from '../../common/importacao-manual/importacao-manual-progress.service';
import { FechamentoCaixaService } from '../fechamento-caixa/fechamento-caixa.service';
import { SincronizacaoLogService } from './sincronizacao-log.service';
import { SincronizacaoNivelLog } from './enums/sincronizacao-nivel-log.enum';

interface AgenteCliente {
  cdcli: number;
  nomecli: string;
  nrcnpj?: string;
  email?: string;
  dtnas?: string;
  cdfil: number;
  dtcad: string;
}

interface AgentePrescritor {
  pfcrm?: string;
  nrcrm?: number;
  ufcrm?: string;
  nomemed: string;
  dtcad: string;
  dtnas?: string;
}

interface AgenteOrcamento {
  ultima_modificacao: string;
  filial: number;
  data_orcamento: string;
  nrorc: number;
  serieo: string;
  nr_orcamento: string;
  status_orcamento: 'APROVADO' | 'REJEITADO';
  preco_venda: number;
  preco_cobrado: number;
  desconto_formula: number;
  codigo_cliente?: number | null;
  nome_cliente?: string | null;
  codigo_vendedor?: number | null;
  nome_vendedor?: string | null;
  crm_medico?: string | null;
  ufcrm_medico?: string | null;
  pfcrm?: string | null;
  nome_medico?: string | null;
  principios_ativos?: string | null;
}

interface AgenteOrcamentoExclusao {
  filial: number;
  nrorc: number;
  serieo: string;
  data_exclusao: string;
  hora_exclusao?: string | null;
  cdusu?: number | null;
  motivo?: string | null;
  evento: string;
}

/** Default de lookback/overlap de etapas quando a config do agente não tem valor válido. */
const OVERLAP_DIAS_PRODUCAO_ETAPAS_DEFAULT = 5;
/** Teto do lookback configurável de etapas (dias). */
const OVERLAP_DIAS_PRODUCAO_ETAPAS_MAX = 90;
/** Janela mínima de lookback para exclusões de orçamento na sync (dias). */
const LOOKBACK_DIAS_EXCLUSAO_ORCAMENTO = 90;

export interface SincronizacaoResult {
  agente: string;
  clientesProcessados: number;
  clientesCriados: number;
  clientesAtualizados: number;
  prescritoresProcessados: number;
  prescritoresCriados: number;
  prescritoresAtualizados: number;
  orcamentosProcessados: number;
  orcamentosCriados: number;
  orcamentosAtualizados: number;
  /** RN-ORC-008: orçamentos com exclusão ERP confirmada (FC15100 ausente). */
  orcamentosRemovidos: number;
  painelProcessados: number;
  painelCriados: number;
  painelAtualizados: number;
  painelRemovidos: number;
  painelHistoricoGravados: number;
  producaoEtapasProcessados: number;
  producaoEtapasCriados: number;
  producaoEtapasAtualizados: number;
  /** RN-PCP-008: fórmulas com exclusão ERP confirmada (FC12100 ausente). */
  producaoEtapasFormulasExcluidas: number;
  producaoEtapasRemovidas: number;
  /** RN-PCP-012: remarcação de retirada via auditoria AGENDAMENTO. */
  producaoEtapasRetiradaAgendamentoFormulas: number;
  producaoEtapasRetiradaAgendamentoLinhas: number;
  /** RN-PCP-013: certificados de análise (FC21000). */
  producaoCertificadosLidos: number;
  producaoCertificadosCriados: number;
  producaoCertificadosAtualizados: number;
  producaoCertificadosRemovidos: number;
  producaoCertificadosIgnorados: number;
  /** RN-CXA-010: sync caixa ERP (baixas + detalhes). */
  caixaErpDiasProcessados: number;
  caixaErpDiasDetalhes: number;
  caixaErpDiasUpsert: number;
  caixaErpDiasComErro: number;
  erros: string[];
  /** Política de gravação em sincronizacao_log_erro (da config do agente). */
  nivelLogSync?: string;
}

export type SincronizacaoProgressEtapa =
  | 'iniciando'
  | 'buscando'
  | 'clientes'
  | 'prescritores'
  | 'orcamentos'
  | 'painel'
  | 'producao_etapas'
  | 'producao_certificados'
  | 'caixa_erp'
  | 'finalizando'
  | 'concluido';

export interface SincronizacaoProgress {
  status: 'running' | 'completed' | 'error';
  message: string;
  agenteAtual: string;
  etapa: SincronizacaoProgressEtapa;
  totalAgentes: number;
  agentesProcessados: number;
  /** Progresso geral da sincronização (0–100) */
  percentual: number;
  /** Totais acumulados em todos os agentes */
  clientesProcessados: number;
  prescritoresProcessados: number;
  orcamentosProcessados: number;
  painelProcessados: number;
  producaoEtapasProcessados: number;
  /** Progresso do lote atual do agente */
  clientesAtual: number;
  clientesTotal: number;
  percentualClientes: number;
  prescritoresAtual: number;
  prescritoresTotal: number;
  percentualPrescritores: number;
  orcamentosAtual: number;
  orcamentosTotal: number;
  percentualOrcamentos: number;
  painelAtual: number;
  painelTotal: number;
  percentualPainel: number;
  producaoEtapasAtual: number;
  producaoEtapasTotal: number;
  percentualProducaoEtapas: number;
  erros: number;
}

@Injectable()
export class SincronizacaoService {
  private readonly logger = new Logger(SincronizacaoService.name);
  private isRunning = false;
  private syncProgress: SincronizacaoProgress | null = null;
  private progressAgenteIndice = 0;
  private progressTotalAgentes = 0;
  private progressFase = 0;

  // Mapeamento de código de unidade (Firebird) para enum Unidade
  private readonly unidadeMap: Record<number, Unidade> = {
    2: Unidade.INHUMAS,
    4: Unidade.NERÓPOLIS,
  };

  // Mapeamento de agente para unidade
  private readonly agenteUnidadeMap: Record<string, Unidade> = {
    inhumas: Unidade.INHUMAS,
    uberaba: Unidade.UBERABA,
    neropolis: Unidade.NERÓPOLIS,
  };

  // Mapeamento de agente para cdfil (código de unidade no Firebird)
  private readonly agenteCdfilMap: Record<string, number> = {
    inhumas: 2,
    uberaba: 2,
    neropolis: 4,
  };

  private readonly unidadeAgenteMap: Record<Unidade, string> = {
    [Unidade.INHUMAS]: 'inhumas',
    [Unidade.UBERABA]: 'uberaba',
    [Unidade.NERÓPOLIS]: 'neropolis',
  };

  constructor(
    @InjectRepository(SincronizacaoConfig)
    private readonly configRepository: Repository<SincronizacaoConfig>,
    @InjectRepository(Cliente)
    private readonly clienteRepository: Repository<Cliente>,
    @InjectRepository(Prescritor)
    private readonly prescritorRepository: Repository<Prescritor>,
    @InjectRepository(Orcamento)
    private readonly orcamentoRepository: Repository<Orcamento>,
    private readonly configService: ConfigService,
    private readonly painelMedicosService: PainelMedicosService,
    private readonly producaoEtapasService: ProducaoEtapasService,
    private readonly producaoCertificadosService: ProducaoCertificadosService,
    private readonly importacaoProgressService: ImportacaoManualProgressService,
    private readonly fechamentoCaixaService: FechamentoCaixaService,
    private readonly sincronizacaoLogService: SincronizacaoLogService,
  ) {}

  /** Registra erro de sync; deduplica mensagem amigável de agente indisponível. */
  private registrarErroSincronizacaoAgente(
    resultado: SincronizacaoResult,
    contexto: string,
    error: unknown,
  ): void {
    const msg = mensagemErroChamadaAgente(error);
    if (msg === MENSAGEM_ERRO_CONEXAO_AGENTE) {
      const titulo = MENSAGEM_ERRO_CONEXAO_AGENTE.split('\n')[0];
      const jaRegistrado = resultado.erros.some((e) => e.includes(titulo));
      if (!jaRegistrado) {
        resultado.erros.push(MENSAGEM_ERRO_CONEXAO_AGENTE);
        void this.persistirLogSync(
          resultado.agente,
          contexto,
          'error',
          MENSAGEM_ERRO_CONEXAO_AGENTE,
          null,
          resultado.nivelLogSync,
        );
      }
      return;
    }
    const texto = `${contexto}: ${msg}`;
    resultado.erros.push(texto);
    void this.persistirLogSync(
      resultado.agente,
      contexto,
      'error',
      texto,
      null,
      resultado.nivelLogSync,
    );
  }

  private devePersistirLogSync(
    politica: string | null | undefined,
    nivel: 'info' | 'warn' | 'error',
  ): boolean {
    const p = String(politica ?? SincronizacaoNivelLog.TODOS)
      .trim()
      .toLowerCase();
    if (p === SincronizacaoNivelLog.NAO_GRAVAR) {
      return false;
    }
    if (p === SincronizacaoNivelLog.ERROS) {
      return nivel === 'error';
    }
    if (p === SincronizacaoNivelLog.ALERTAS) {
      return nivel === 'warn';
    }
    // todos: info (sucesso) + warn + error
    return true;
  }

  private persistirLogSync(
    agente: string,
    contextoOuEtapa: string,
    nivel: 'info' | 'warn' | 'error',
    mensagem: string,
    detalhe?: string | null,
    politicaNivel?: string | null,
  ): void {
    if (!this.devePersistirLogSync(politicaNivel, nivel)) {
      return;
    }
    const etapa = this.normalizarEtapaLog(contextoOuEtapa);
    void this.sincronizacaoLogService.gravar({
      agente,
      etapa,
      nivel,
      mensagem,
      detalhe: detalhe ?? null,
    });
  }

  private normalizarEtapaLog(contexto: string): string {
    const c = contexto.toLowerCase();
    if (c.includes('exclus')) return 'producao_exclusoes';
    if (c.includes('agendamento') || c.includes('retirada')) {
      return 'producao_agendamento';
    }
    if (c.includes('etapa') || c.includes('produção') || c.includes('producao')) {
      return 'producao_etapas';
    }
    if (c.includes('caixa')) return 'caixa_erp';
    if (c.includes('orçamento') || c.includes('orcamento')) return 'orcamentos';
    if (c.includes('painel')) return 'painel';
    if (c.includes('cliente')) return 'clientes';
    if (c.includes('prescritor')) return 'prescritores';
    return contexto.slice(0, 80) || 'geral';
  }

  private criarResultadoVazio(
    agente: string,
    erros: string[] = [],
    nivelLogSync?: string | null,
  ): SincronizacaoResult {
    return {
      agente,
      clientesProcessados: 0,
      clientesCriados: 0,
      clientesAtualizados: 0,
      prescritoresProcessados: 0,
      prescritoresCriados: 0,
      prescritoresAtualizados: 0,
      orcamentosProcessados: 0,
      orcamentosCriados: 0,
      orcamentosAtualizados: 0,
      orcamentosRemovidos: 0,
      painelProcessados: 0,
      painelCriados: 0,
      painelAtualizados: 0,
      painelRemovidos: 0,
      painelHistoricoGravados: 0,
      producaoEtapasProcessados: 0,
      producaoEtapasCriados: 0,
      producaoEtapasAtualizados: 0,
      producaoEtapasFormulasExcluidas: 0,
      producaoEtapasRemovidas: 0,
      producaoEtapasRetiradaAgendamentoFormulas: 0,
      producaoEtapasRetiradaAgendamentoLinhas: 0,
      producaoCertificadosLidos: 0,
      producaoCertificadosCriados: 0,
      producaoCertificadosAtualizados: 0,
      producaoCertificadosRemovidos: 0,
      producaoCertificadosIgnorados: 0,
      caixaErpDiasProcessados: 0,
      caixaErpDiasDetalhes: 0,
      caixaErpDiasUpsert: 0,
      caixaErpDiasComErro: 0,
      erros,
      nivelLogSync: nivelLogSync ?? SincronizacaoNivelLog.TODOS,
    };
  }

  private nivelLogDaConfig(config: SincronizacaoConfig): string {
    const v = String(config.nivelLogSync ?? SincronizacaoNivelLog.TODOS)
      .trim()
      .toLowerCase();
    if (
      v === SincronizacaoNivelLog.ALERTAS ||
      v === SincronizacaoNivelLog.ERROS ||
      v === SincronizacaoNivelLog.NAO_GRAVAR ||
      v === SincronizacaoNivelLog.TODOS
    ) {
      return v;
    }
    return SincronizacaoNivelLog.TODOS;
  }

  getProgress(): SincronizacaoProgress | null {
    return this.syncProgress;
  }

  estaEmExecucao(): boolean {
    return this.isRunning;
  }

  private iniciarProgresso(totalAgentes: number): void {
    this.progressAgenteIndice = 0;
    this.progressTotalAgentes = totalAgentes;
    this.progressFase = 0;
    this.syncProgress = {
      status: 'running',
      message: 'Iniciando sincronização...',
      agenteAtual: '',
      etapa: 'iniciando',
      totalAgentes,
      agentesProcessados: 0,
      percentual: 0,
      clientesProcessados: 0,
      prescritoresProcessados: 0,
      orcamentosProcessados: 0,
      painelProcessados: 0,
      producaoEtapasProcessados: 0,
      clientesAtual: 0,
      clientesTotal: 0,
      percentualClientes: 0,
      prescritoresAtual: 0,
      prescritoresTotal: 0,
      percentualPrescritores: 0,
      orcamentosAtual: 0,
      orcamentosTotal: 0,
      percentualOrcamentos: 0,
      painelAtual: 0,
      painelTotal: 0,
      percentualPainel: 0,
      producaoEtapasAtual: 0,
      producaoEtapasTotal: 0,
      percentualProducaoEtapas: 0,
      erros: 0,
    };
  }

  private finalizarProgresso(
    status: 'completed' | 'error',
    message: string,
  ): void {
    if (!this.syncProgress) return;
    this.syncProgress.status = status;
    this.syncProgress.message = message;
    this.syncProgress.etapa =
      status === 'completed' ? 'concluido' : this.syncProgress.etapa;
    this.syncProgress.percentual =
      status === 'completed' ? 100 : this.syncProgress.percentual;
  }

  private atualizarProgresso(
    partial: Partial<SincronizacaoProgress> & { fase?: number },
  ): void {
    if (!this.syncProgress) return;

    if (partial.fase !== undefined) {
      this.progressFase = partial.fase;
      delete partial.fase;
    }

    Object.assign(this.syncProgress, partial);
    this.syncProgress.percentual = this.calcularPercentualProgresso();
  }

  private calcularPercentualProgresso(): number {
    if (this.progressTotalAgentes <= 0) return 0;

    const slice = 100 / this.progressTotalAgentes;
    const base = this.progressAgenteIndice * slice;
    const sub = this.progressFase * slice;
    return Math.min(99, Math.round(base + sub));
  }

  private definirAgenteProgresso(indice: number, agente: string): void {
    this.progressAgenteIndice = indice;
    this.progressFase = 0.05;
    this.atualizarProgresso({
      agenteAtual: agente,
      etapa: 'buscando',
      message: `Conectando ao agente ${agente}...`,
      agentesProcessados: indice,
      clientesAtual: 0,
      clientesTotal: 0,
      percentualClientes: 0,
      prescritoresAtual: 0,
      prescritoresTotal: 0,
      percentualPrescritores: 0,
      orcamentosAtual: 0,
      orcamentosTotal: 0,
      percentualOrcamentos: 0,
      painelAtual: 0,
      painelTotal: 0,
      percentualPainel: 0,
      producaoEtapasAtual: 0,
      producaoEtapasTotal: 0,
      percentualProducaoEtapas: 0,
    });
  }

  private calcularPercentualParcial(atual: number, total: number): number {
    if (total <= 0) return 0;
    return Math.min(100, Math.round((atual / total) * 100));
  }

  private atualizarProgressoEtapa(
    tipo:
      | 'clientes'
      | 'prescritores'
      | 'orcamentos'
      | 'painel'
      | 'producao_etapas',
    atual: number,
    total: number,
    fase: number,
    message: string,
  ): void {
    const percentual = this.calcularPercentualParcial(atual, total);
    const partial: Partial<SincronizacaoProgress> & { fase?: number } = {
      fase,
      message,
      etapa: tipo,
    };

    if (tipo === 'clientes') {
      partial.clientesAtual = atual;
      partial.clientesTotal = total;
      partial.percentualClientes = percentual;
    } else if (tipo === 'prescritores') {
      partial.prescritoresAtual = atual;
      partial.prescritoresTotal = total;
      partial.percentualPrescritores = percentual;
    } else if (tipo === 'orcamentos') {
      partial.orcamentosAtual = atual;
      partial.orcamentosTotal = total;
      partial.percentualOrcamentos = percentual;
    } else if (tipo === 'painel') {
      partial.painelAtual = atual;
      partial.painelTotal = total;
      partial.percentualPainel = percentual;
    } else {
      partial.producaoEtapasAtual = atual;
      partial.producaoEtapasTotal = total;
      partial.percentualProducaoEtapas = percentual;
    }

    this.atualizarProgresso(partial);
  }

  /**
   * Executa sincronização para todos os agentes ativos
   */
  async executarSincronizacao(): Promise<SincronizacaoResult[]> {
    if (this.isRunning) {
      throw new ConflictException('Sincronização já está em execução');
    }

    this.isRunning = true;
    const resultados: SincronizacaoResult[] = [];

    try {
      const configs = await this.configRepository.find({
        where: { ativo: true },
      });

      if (configs.length === 0) {
        this.logger.log(
          'Nenhuma configuração de sincronização ativa encontrada',
        );
        this.iniciarProgresso(0);
        this.finalizarProgresso(
          'completed',
          'Nenhum agente ativo para sincronizar',
        );
        return [];
      }

      this.iniciarProgresso(configs.length);

      for (let i = 0; i < configs.length; i++) {
        const config = configs[i];
        this.definirAgenteProgresso(i, config.agente);
        try {
          const resultado = await this.sincronizarAgente(config);
          resultados.push(resultado);
          if (this.syncProgress) {
            this.syncProgress.erros += resultado.erros.length;
          }
        } catch (error) {
          this.logger.error(
            `Erro ao sincronizar agente ${config.agente}:`,
            error,
          );
          const msgErro = error.message || 'Erro desconhecido';
          const resultadoErro = this.criarResultadoVazio(
            config.agente,
            [msgErro],
            this.nivelLogDaConfig(config),
          );
          this.persistirLogSync(
            config.agente,
            'sincronizacao',
            'error',
            msgErro,
            null,
            this.nivelLogDaConfig(config),
          );
          resultados.push(resultadoErro);
          if (this.syncProgress) {
            this.syncProgress.erros += 1;
          }
        }

        this.progressFase = 1;
        this.atualizarProgresso({
          agentesProcessados: i + 1,
          etapa: i + 1 >= configs.length ? 'finalizando' : 'buscando',
          message:
            i + 1 >= configs.length
              ? 'Finalizando sincronização...'
              : `Agente ${config.agente} concluído`,
        });
      }

      this.finalizarProgresso(
        'completed',
        'Sincronização concluída com sucesso!',
      );
    } catch (error: any) {
      // Se a tabela não existir ainda (erro 42P01), retorna array vazio
      if (error?.code === '42P01' || error?.driverError?.code === '42P01') {
        this.logger.debug(
          'Tabela sincronizacao_config ainda não existe. Execute a migration primeiro.',
        );
        return [];
      }
      // Para outros erros, propaga
      this.finalizarProgresso(
        'error',
        error?.message || 'Erro na sincronização',
      );
      throw error;
    } finally {
      this.isRunning = false;
    }

    return resultados;
  }

  /**
   * Sincronização de um agente pelo scheduler (expõe progresso como a sync manual).
   */
  async executarSincronizacaoAgendada(
    config: SincronizacaoConfig,
  ): Promise<SincronizacaoResult> {
    if (this.isRunning) {
      this.logger.warn(
        `Sync agendada ignorada para ${config.agente}: sincronização já em execução`,
      );
      return this.criarResultadoVazio(
        config.agente,
        ['Sincronização já em execução'],
        this.nivelLogDaConfig(config),
      );
    }

    this.isRunning = true;
    try {
      this.iniciarProgresso(1);
      this.definirAgenteProgresso(0, config.agente);
      const resultado = await this.sincronizarAgente(config);
      if (this.syncProgress) {
        this.syncProgress.erros += resultado.erros.length;
      }
      this.finalizarProgresso(
        'completed',
        `Sincronização agendada concluída (${config.agente})`,
      );
      return resultado;
    } catch (error: unknown) {
      const msg =
        error instanceof Error ? error.message : 'Erro na sincronização agendada';
      this.logger.error(
        `Erro na sincronização agendada (${config.agente}):`,
        error,
      );
      this.finalizarProgresso('error', msg);
      this.persistirLogSync(
        config.agente,
        'sincronizacao',
        'error',
        msg,
        null,
        this.nivelLogDaConfig(config),
      );
      return this.criarResultadoVazio(
        config.agente,
        [msg],
        this.nivelLogDaConfig(config),
      );
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Sincroniza somente orçamentos. Usuário com unidade: agente correspondente;
   * sem unidade: todos os agentes ativos com watermark configurado.
   */
  async executarSincronizacaoOrcamentos(
    usuario: Usuario,
  ): Promise<SincronizacaoResult[]> {
    if (this.isRunning) {
      throw new ConflictException('Sincronização já está em execução');
    }

    this.isRunning = true;
    const resultados: SincronizacaoResult[] = [];

    try {
      let configs = await this.configRepository.find({
        where: { ativo: true },
      });

      configs = configs.filter((c) => !!c.ultimaModificacaoOrcamento);

      const unidadeUsuario = usuario.unidade?.trim();
      if (unidadeUsuario) {
        const agente = this.unidadeAgenteMap[unidadeUsuario as Unidade];
        if (!agente) {
          throw new BadRequestException(
            `Unidade ${unidadeUsuario} não possui agente de sincronização mapeado`,
          );
        }
        configs = configs.filter((c) => c.agente === agente);
      }

      if (configs.length === 0) {
        throw new BadRequestException(
          unidadeUsuario
            ? `Nenhuma configuração de sincronização de orçamentos ativa para a unidade ${unidadeUsuario}`
            : 'Nenhuma configuração de sincronização de orçamentos ativa com data inicial configurada',
        );
      }

      this.iniciarProgresso(configs.length);
      this.atualizarProgresso({
        etapa: 'orcamentos',
        message: 'Iniciando atualização de orçamentos...',
      });

      for (let i = 0; i < configs.length; i++) {
        const config = configs[i];
        this.definirAgenteProgresso(i, config.agente);
        try {
          const resultado = await this.sincronizarOrcamentosDeAgente(config);
          resultados.push(resultado);
          if (this.syncProgress) {
            this.syncProgress.erros += resultado.erros.length;
          }
        } catch (error: any) {
          this.logger.error(
            `Erro ao sincronizar orçamentos do agente ${config.agente}:`,
            error,
          );
          const msgErro = error.message || 'Erro desconhecido';
          this.persistirLogSync(
            config.agente,
            'orcamentos',
            'error',
            msgErro,
            null,
            this.nivelLogDaConfig(config),
          );
          resultados.push(
            this.criarResultadoVazio(
              config.agente,
              [msgErro],
              this.nivelLogDaConfig(config),
            ),
          );
          if (this.syncProgress) {
            this.syncProgress.erros += 1;
          }
        }

        this.progressFase = 1;
        this.atualizarProgresso({
          agentesProcessados: i + 1,
          etapa: i + 1 >= configs.length ? 'finalizando' : 'orcamentos',
          message:
            i + 1 >= configs.length
              ? 'Finalizando atualização de orçamentos...'
              : `Agente ${config.agente} concluído`,
        });
      }

      this.finalizarProgresso(
        'completed',
        'Atualização de orçamentos concluída com sucesso!',
      );
    } catch (error: any) {
      if (error?.code === '42P01' || error?.driverError?.code === '42P01') {
        this.logger.debug(
          'Tabela sincronizacao_config ainda não existe. Execute a migration primeiro.',
        );
        return [];
      }
      this.finalizarProgresso(
        'error',
        error?.message || 'Erro na atualização de orçamentos',
      );
      throw error;
    } finally {
      this.isRunning = false;
    }

    return resultados;
  }

  private async sincronizarOrcamentosDeAgente(
    config: SincronizacaoConfig,
  ): Promise<SincronizacaoResult> {
    const agentesConfig = this.configService.get('agentes');
    const agenteConfig = agentesConfig[config.agente];

    if (!agenteConfig?.url || !agenteConfig?.token) {
      throw new Error(
        `Configuração do agente ${config.agente} não encontrada ou incompleta`,
      );
    }

    const resultado = this.criarResultadoVazio(
      config.agente,
      [],
      this.nivelLogDaConfig(config),
    );

    if (!config.ultimaModificacaoOrcamento) {
      resultado.erros.push('ultimaModificacaoOrcamento não configurada');
      return resultado;
    }

    await this.sincronizarOrcamentos(
      config,
      agenteConfig.url,
      agenteConfig.token,
      resultado,
    );

    await this.persistirWatermarkOrcamentos(config);

    const resumoOrc =
      `Atualização de orçamentos concluída: ` +
      `${resultado.orcamentosCriados} criados / ${resultado.orcamentosAtualizados} atualizados` +
      (resultado.orcamentosRemovidos
        ? ` / ${resultado.orcamentosRemovidos} removidos`
        : '') +
      (resultado.erros.length > 0
        ? ` — com ${resultado.erros.length} erro(s)`
        : '');
    this.logger.log(`[${config.agente}] ${resumoOrc}`);
    this.persistirLogSync(
      config.agente,
      'orcamentos',
      'info',
      resumoOrc,
      null,
      this.nivelLogDaConfig(config),
    );

    return resultado;
  }

  private async persistirWatermarkOrcamentos(
    config: SincronizacaoConfig,
  ): Promise<void> {
    if (!config.ultimaModificacaoOrcamento) {
      return;
    }

    await this.configRepository.update(config.id, {
      ultimaModificacaoOrcamento: String(config.ultimaModificacaoOrcamento)
        .replace('T', ' ')
        .slice(0, 19),
    });
  }

  async sincronizarAgente(
    config: SincronizacaoConfig,
  ): Promise<SincronizacaoResult> {
    this.logger.log(`Iniciando sincronização para agente: ${config.agente}`);
    this.logger.debug(
      `Config recebida: ${JSON.stringify({
        agente: config.agente,
        ultimaDataCliente: config.ultimaDataCliente,
        ultimaDataPrescritor: config.ultimaDataPrescritor,
        intervaloMinutos: config.intervaloMinutos,
        ativo: config.ativo,
      })}`,
    );

    const agentesConfig = this.configService.get('agentes');
    const agenteConfig = agentesConfig[config.agente];

    if (!agenteConfig || !agenteConfig.url || !agenteConfig.token) {
      throw new Error(
        `Configuração do agente ${config.agente} não encontrada ou incompleta`,
      );
    }

    const resultado = this.criarResultadoVazio(
      config.agente,
      [],
      this.nivelLogDaConfig(config),
    );

    // Preparar datas mínimas (já vêm como string YYYY-MM-DD do transformer)
    const dataMinimaCliente = config.ultimaDataCliente
      ? typeof config.ultimaDataCliente === 'string'
        ? config.ultimaDataCliente
        : this.formatDate(config.ultimaDataCliente)
      : '2000-01-01';
    const dataMinimaPrescritor = config.ultimaDataPrescritor
      ? typeof config.ultimaDataPrescritor === 'string'
        ? config.ultimaDataPrescritor
        : this.formatDate(config.ultimaDataPrescritor)
      : '2000-01-01';

    // Log dos parâmetros que serão enviados ao agente
    const unit = this.agenteCdfilMap[config.agente];
    this.logger.log(
      `Parâmetros da sincronização para agente ${config.agente}:`,
    );
    this.logger.log(`  - URL: ${agenteConfig.url}`);
    this.logger.log(`  - Unit (cdfil): ${unit}`);
    this.logger.log(`  - dataMinimaCliente: ${dataMinimaCliente}`);
    this.logger.log(`  - dataMinimaPrescritor: ${dataMinimaPrescritor}`);

    // Buscar clientes e prescritores em uma única chamada (otimizado)
    try {
      this.atualizarProgresso({
        etapa: 'buscando',
        message: `Buscando clientes e prescritores (${config.agente})...`,
        fase: 0.1,
      });

      const dadosSincronizacao = await this.buscarDadosSincronizacaoDoAgente(
        agenteConfig.url,
        agenteConfig.token,
        dataMinimaCliente,
        dataMinimaPrescritor,
        config.agente,
      );

      const { clientes, prescritores } = dadosSincronizacao;

      // Processar clientes
      if (clientes && clientes.length > 0) {
        this.logger.log(
          `Processando ${clientes.length} clientes do agente ${config.agente}...`,
        );
        this.atualizarProgresso({
          etapa: 'clientes',
          message: `Processando ${clientes.length} clientes (${config.agente})...`,
          fase: 0.15,
          clientesAtual: 0,
          clientesTotal: clientes.length,
          percentualClientes: 0,
        });
        for (let ci = 0; ci < clientes.length; ci++) {
          const clienteAgente = clientes[ci];
          try {
            resultado.clientesProcessados++;
            const foiCriado = await this.processarCliente(
              clienteAgente,
              config.agente,
            );
            if (foiCriado) {
              resultado.clientesCriados++;
            } else {
              resultado.clientesAtualizados++;
            }
          } catch (error: any) {
            this.logger.error(
              `Erro ao processar cliente ${clienteAgente.nomecli} do agente ${config.agente}:`,
              error,
            );
            const texto = `Cliente ${clienteAgente.nomecli}: ${error.message}`;
            resultado.erros.push(texto);
            this.persistirLogSync(
              config.agente,
              'clientes',
              'error',
              texto,
              null,
              this.nivelLogDaConfig(config),
            );
          }

          if (this.syncProgress) {
            this.syncProgress.clientesProcessados++;
            if (ci % 10 === 0 || ci === clientes.length - 1) {
              const ratio = (ci + 1) / clientes.length;
              this.atualizarProgressoEtapa(
                'clientes',
                ci + 1,
                clientes.length,
                0.15 + ratio * 0.25,
                `Clientes ${ci + 1}/${clientes.length} (${config.agente})`,
              );
            }
          }
        }

        // CORREÇÃO: Usar a maior data dos registros retornados, não comparar com data inicial
        const maxDataCliente = clientes.reduce((max: string | null, c) => {
          const data = String(c.dtcad || '').trim();

          // Log para debug
          this.logger.debug(
            `[${config.agente}] Cliente dtcad original: ${c.dtcad}, tipo: ${typeof c.dtcad}, após String(): ${data}`,
          );

          // Validar formato YYYY-MM-DD
          if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data)) {
            this.logger.warn(
              `[${config.agente}] Data de cliente inválida ou formato incorreto: "${data}"`,
            );
            return max;
          }
          // Se max é null ou data é maior, usar data
          return !max || data > max ? data : max;
        }, null);

        // CORREÇÃO: Só atualizar se encontrou uma data válida nos registros
        if (maxDataCliente) {
          config.ultimaDataCliente = maxDataCliente as any;
          this.logger.log(
            `[${config.agente}] Atualizando última data de clientes para: ${maxDataCliente}`,
          );
        } else {
          this.logger.warn(
            `[${config.agente}] Nenhuma data válida encontrada nos clientes retornados. Mantendo data atual: ${config.ultimaDataCliente}`,
          );
          this.logger.debug(
            `[${config.agente}] Primeiras 3 datas de clientes: ${clientes
              .slice(0, 3)
              .map((c) => c.dtcad)
              .join(', ')}`,
          );
        }
      }

      // Processar prescritores
      if (prescritores && prescritores.length > 0) {
        this.logger.log(
          `Processando ${prescritores.length} prescritores do agente ${config.agente}...`,
        );
        this.atualizarProgresso({
          etapa: 'prescritores',
          message: `Processando ${prescritores.length} prescritores (${config.agente})...`,
          fase: 0.45,
          prescritoresAtual: 0,
          prescritoresTotal: prescritores.length,
          percentualPrescritores: 0,
        });
        for (let pi = 0; pi < prescritores.length; pi++) {
          const prescritorAgente = prescritores[pi];
          try {
            resultado.prescritoresProcessados++;
            const foiCriado = await this.processarPrescritor(
              prescritorAgente,
              this.unidadeDoAgente(config.agente),
            );
            if (foiCriado) {
              resultado.prescritoresCriados++;
            } else {
              resultado.prescritoresAtualizados++;
            }
          } catch (error: any) {
            this.logger.error(
              `Erro ao processar prescritor ${prescritorAgente.nomemed} do agente ${config.agente}:`,
              error,
            );
            const texto = `Prescritor ${prescritorAgente.nomemed}: ${error.message}`;
            resultado.erros.push(texto);
            this.persistirLogSync(
              config.agente,
              'prescritores',
              'error',
              texto,
              null,
              this.nivelLogDaConfig(config),
            );
          }

          if (this.syncProgress) {
            this.syncProgress.prescritoresProcessados++;
            if (pi % 10 === 0 || pi === prescritores.length - 1) {
              const ratio = (pi + 1) / prescritores.length;
              this.atualizarProgressoEtapa(
                'prescritores',
                pi + 1,
                prescritores.length,
                0.45 + ratio * 0.25,
                `Prescritores ${pi + 1}/${prescritores.length} (${config.agente})`,
              );
            }
          }
        }

        // CORREÇÃO: Usar a maior data dos registros retornados
        const maxDataPrescritor = prescritores.reduce(
          (max: string | null, p) => {
            const data = String(p.dtcad || '').trim();

            // Log para debug
            this.logger.debug(
              `[${config.agente}] Prescritor dtcad original: ${p.dtcad}, tipo: ${typeof p.dtcad}, após String(): ${data}`,
            );

            // Validar formato YYYY-MM-DD
            if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data)) {
              this.logger.warn(
                `[${config.agente}] Data de prescritor inválida ou formato incorreto: "${data}"`,
              );
              return max;
            }
            // Se max é null ou data é maior, usar data
            return !max || data > max ? data : max;
          },
          null,
        );

        // CORREÇÃO: Só atualizar se encontrou uma data válida nos registros
        if (maxDataPrescritor) {
          config.ultimaDataPrescritor = maxDataPrescritor as any;
          this.logger.log(
            `[${config.agente}] Atualizando última data de prescritores para: ${maxDataPrescritor}`,
          );
        } else {
          this.logger.warn(
            `[${config.agente}] Nenhuma data válida encontrada nos prescritores retornados. Mantendo data atual: ${config.ultimaDataPrescritor}`,
          );
          this.logger.debug(
            `[${config.agente}] Primeiras 3 datas de prescritores: ${prescritores
              .slice(0, 3)
              .map((p) => p.dtcad)
              .join(', ')}`,
          );
        }
      }
    } catch (error) {
      this.logger.error(
        `Erro ao sincronizar dados do agente ${config.agente}:`,
        error,
      );
      this.registrarErroSincronizacaoAgente(resultado, 'Sincronização', error);
    }

    // Sincronizar orçamentos (somente se watermark configurado)
    if (config.ultimaModificacaoOrcamento) {
      try {
        await this.sincronizarOrcamentos(
          config,
          agenteConfig.url,
          agenteConfig.token,
          resultado,
        );
      } catch (error: any) {
        this.logger.error(
          `Erro ao sincronizar orçamentos do agente ${config.agente}:`,
          error,
        );
        this.registrarErroSincronizacaoAgente(resultado, 'Orçamentos', error);
      }
    } else {
      this.logger.log(
        `[${config.agente}] Sincronização de orçamentos ignorada: ultimaModificacaoOrcamento não configurada`,
      );
    }

    if (config.painelContratoRepresentantes?.trim()) {
      try {
        await this.sincronizarPainel(
          config,
          agenteConfig.url,
          agenteConfig.token,
          resultado,
        );
      } catch (error: any) {
        this.logger.error(
          `Erro ao sincronizar painel do agente ${config.agente}:`,
          error,
        );
        this.registrarErroSincronizacaoAgente(resultado, 'Painel', error);
      }
    } else {
      this.logger.log(
        `[${config.agente}] Sincronização de painel ignorada: painelContratoRepresentantes não configurado`,
      );
    }

    if (config.ultimaModificacaoProducaoEtapas) {
      try {
        await this.sincronizarProducaoEtapas(
          config,
          agenteConfig.url,
          agenteConfig.token,
          resultado,
        );
      } catch (error: any) {
        this.logger.error(
          `Erro ao sincronizar etapas de produção do agente ${config.agente}:`,
          error,
        );
        this.registrarErroSincronizacaoAgente(
          resultado,
          'Etapas produção',
          error,
        );
      }
    } else {
      this.logger.log(
        `[${config.agente}] Sincronização de etapas ignorada: ultimaModificacaoProducaoEtapas não configurada`,
      );
    }

    if (config.ultimaModificacaoProducaoCertificados) {
      try {
        await this.sincronizarProducaoCertificados(
          config,
          agenteConfig.url,
          agenteConfig.token,
          resultado,
        );
      } catch (error: unknown) {
        this.logger.error(
          `Erro ao sincronizar certificados de análise do agente ${config.agente}:`,
          error,
        );
        this.registrarErroSincronizacaoAgente(
          resultado,
          'Certificados de análise',
          error,
        );
      }
    } else {
      this.logger.log(
        `[${config.agente}] Sincronização de certificados ignorada: ultimaModificacaoProducaoCertificados não configurada`,
      );
    }

    try {
      await this.sincronizarCaixaErp(config, resultado);
    } catch (error: unknown) {
      this.logger.error(
        `Erro ao sincronizar caixa ERP do agente ${config.agente}:`,
        error,
      );
      this.registrarErroSincronizacaoAgente(resultado, 'Caixa ERP', error);
    }

    // Antes de salvar, garantir que as datas sejam strings YYYY-MM-DD
    // CORREÇÃO: Manter a data atual se não foi atualizada (não usar '2000-01-01')
    const ultimaDataClienteStr = config.ultimaDataCliente
      ? typeof config.ultimaDataCliente === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(config.ultimaDataCliente)
        ? config.ultimaDataCliente
        : config.ultimaDataCliente instanceof Date
          ? this.formatDate(config.ultimaDataCliente)
          : null // CORREÇÃO: null em vez de '2000-01-01'
      : null;

    const ultimaDataPrescritorStr = config.ultimaDataPrescritor
      ? typeof config.ultimaDataPrescritor === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(config.ultimaDataPrescritor)
        ? config.ultimaDataPrescritor
        : config.ultimaDataPrescritor instanceof Date
          ? this.formatDate(config.ultimaDataPrescritor)
          : null // CORREÇÃO: null em vez de '2000-01-01'
      : null;

    // CORREÇÃO: Só atualizar campos que foram modificados e são válidos
    const updateData: any = {
      ativo: config.ativo,
      intervaloMinutos: config.intervaloMinutos,
    };

    if (ultimaDataClienteStr) {
      updateData.ultimaDataCliente = ultimaDataClienteStr;
    }

    if (ultimaDataPrescritorStr) {
      updateData.ultimaDataPrescritor = ultimaDataPrescritorStr;
    }

    if (config.ultimaModificacaoOrcamento) {
      updateData.ultimaModificacaoOrcamento = String(
        config.ultimaModificacaoOrcamento,
      )
        .replace('T', ' ')
        .slice(0, 19);
    }

    if (config.painelContratoRepresentantes) {
      updateData.painelContratoRepresentantes =
        config.painelContratoRepresentantes;
    }

    if (config.ultimaModificacaoProducaoEtapas) {
      updateData.ultimaModificacaoProducaoEtapas = String(
        config.ultimaModificacaoProducaoEtapas,
      )
        .replace('T', ' ')
        .slice(0, 19);
    }

    if (config.ultimaModificacaoProducaoCertificados) {
      updateData.ultimaModificacaoProducaoCertificados = String(
        config.ultimaModificacaoProducaoCertificados,
      )
        .replace('T', ' ')
        .slice(0, 19);
    }

    await this.configRepository.update(config.id, updateData);

    const resumoSucesso =
      `Sincronização concluída: ` +
      `${resultado.clientesCriados} clientes criados / ${resultado.clientesAtualizados} atualizados; ` +
      `${resultado.prescritoresCriados} prescritores criados / ${resultado.prescritoresAtualizados} atualizados; ` +
      `${resultado.orcamentosCriados} orçamentos criados / ${resultado.orcamentosAtualizados} atualizados` +
      (resultado.orcamentosRemovidos
        ? ` / ${resultado.orcamentosRemovidos} removidos`
        : '') +
      `; painel ${resultado.painelCriados} criados / ${resultado.painelAtualizados} atualizados; ` +
      `etapas ${resultado.producaoEtapasCriados} criadas / ${resultado.producaoEtapasAtualizados} atualizadas` +
      (resultado.producaoEtapasRemovidas
        ? ` / ${resultado.producaoEtapasRemovidas} removidas (exclusão ERP)`
        : '') +
      `; certificados ${resultado.producaoCertificadosLidos} lidos / ${resultado.producaoCertificadosCriados} criados / ${resultado.producaoCertificadosAtualizados} atualizados / ${resultado.producaoCertificadosRemovidos} removidos` +
      `; caixa ERP ${resultado.caixaErpDiasUpsert ?? 0} aberto(s)` +
      (resultado.erros.length > 0
        ? ` — com ${resultado.erros.length} erro(s) no ciclo`
        : '');

    this.logger.log(`[${config.agente}] ${resumoSucesso}`);
    this.persistirLogSync(
      config.agente,
      'sincronizacao',
      'info',
      resumoSucesso,
      null,
      this.nivelLogDaConfig(config),
    );

    return resultado;
  }

  private async sincronizarOrcamentos(
    config: SincronizacaoConfig,
    url: string,
    token: string,
    resultado: SincronizacaoResult,
  ): Promise<void> {
    const unit = this.agenteCdfilMap[config.agente];
    if (!unit) {
      throw new Error(`Unidade não mapeada para o agente: ${config.agente}`);
    }

    const unidade =
      this.agenteUnidadeMap[config.agente] ||
      this.unidadeMap[unit] ||
      Unidade.INHUMAS;

    const dataMinimaModificacao = this.formatDateTimeForAgent(
      config.ultimaModificacaoOrcamento,
    );

    const watermarkIso = normalizarDataIso(config.ultimaModificacaoOrcamento);
    const fimExclusoes = this.dataIsoHojeBrasilia();
    const inicioExclusoes =
      subtrairDiasIso(
        watermarkIso ?? fimExclusoes,
        LOOKBACK_DIAS_EXCLUSAO_ORCAMENTO,
      ) ?? fimExclusoes;

    if (inicioExclusoes <= fimExclusoes) {
      this.atualizarProgresso({
        etapa: 'orcamentos',
        message: `Verificando exclusões de orçamentos (${config.agente}, ${inicioExclusoes}..${fimExclusoes})...`,
        fase: 0.7,
      });
      try {
        const exclusoes = await this.buscarExclusoesOrcamentosDoAgente(
          url,
          token,
          unit,
          inicioExclusoes,
          fimExclusoes,
          config.agente,
        );
        const removidos = await this.aplicarExclusoesOrcamentos(
          unidade,
          exclusoes,
          config.agente,
        );
        resultado.orcamentosRemovidos = removidos;
      } catch (error: unknown) {
        this.logger.error(
          `[${config.agente}] Falha ao verificar exclusões ORCAMENTO; continuando sync incremental`,
          error,
        );
        this.registrarErroSincronizacaoAgente(
          resultado,
          'Orçamentos (exclusões ORCAMENTO)',
          error,
        );
      }
    }

    this.logger.log(
      `[${config.agente}] Sincronizando orçamentos desde ${dataMinimaModificacao}`,
    );

    this.atualizarProgresso({
      etapa: 'orcamentos',
      message: `Buscando orçamentos (${config.agente})...`,
      fase: 0.72,
    });

    const orcamentos = await this.buscarOrcamentosDoAgente(
      url,
      token,
      dataMinimaModificacao,
      config.agente,
      unit,
    );

    if (!orcamentos.length) {
      this.logger.log(
        `[${config.agente}] Nenhum orçamento retornado pelo agente`,
      );
      this.atualizarWatermarkOrcamentos(config);
      return;
    }

    this.logger.log(
      `[${config.agente}] Processando ${orcamentos.length} orçamentos...`,
    );

    this.atualizarProgresso({
      etapa: 'orcamentos',
      message: `Processando ${orcamentos.length} orçamentos (${config.agente})...`,
      fase: 0.75,
      orcamentosAtual: 0,
      orcamentosTotal: orcamentos.length,
      percentualOrcamentos: 0,
    });

    for (let oi = 0; oi < orcamentos.length; oi++) {
      const orcamentoAgente = orcamentos[oi];
      try {
        resultado.orcamentosProcessados++;
        const foiCriado = await this.processarOrcamento(
          orcamentoAgente,
          unidade,
        );
        if (foiCriado) {
          resultado.orcamentosCriados++;
        } else {
          resultado.orcamentosAtualizados++;
        }
      } catch (error: any) {
        this.logger.error(
          `Erro ao processar orçamento ${orcamentoAgente.nr_orcamento} do agente ${config.agente}:`,
          error,
        );
        const texto = `Orçamento ${orcamentoAgente.nr_orcamento}: ${error.message}`;
        resultado.erros.push(texto);
        this.persistirLogSync(
          config.agente,
          'orcamentos',
          'error',
          texto,
          null,
          this.nivelLogDaConfig(config),
        );
      }

      if (this.syncProgress) {
        this.syncProgress.orcamentosProcessados++;
        if (oi % 10 === 0 || oi === orcamentos.length - 1) {
          const ratio = (oi + 1) / orcamentos.length;
          this.atualizarProgressoEtapa(
            'orcamentos',
            oi + 1,
            orcamentos.length,
            0.75 + ratio * 0.2,
            `Orçamentos ${oi + 1}/${orcamentos.length} (${config.agente})`,
          );
        }
      }
    }

    this.atualizarWatermarkOrcamentos(config);
  }

  /**
   * Atualiza watermark com hora do processamento (Brasília), alinhada ao relógio local/Firebird.
   */
  private atualizarWatermarkOrcamentos(config: SincronizacaoConfig): void {
    const watermark = this.formatarDataHoraBrasilia();
    config.ultimaModificacaoOrcamento = watermark;
    this.logger.log(
      `[${config.agente}] Watermark de orçamentos atualizado para hora do processamento (Brasília): ${watermark}`,
    );
  }

  private atualizarWatermarkProducaoEtapas(config: SincronizacaoConfig): void {
    const watermark = this.formatarDataHoraBrasilia();
    config.ultimaModificacaoProducaoEtapas = watermark;
    this.logger.log(
      `[${config.agente}] Watermark de etapas produção atualizado para hora do processamento (Brasília): ${watermark}`,
    );
  }

  private async sincronizarPainel(
    config: SincronizacaoConfig,
    url: string,
    token: string,
    resultado: SincronizacaoResult,
  ): Promise<void> {
    const painelConfig = parsePainelContratoRepresentantes(
      config.painelContratoRepresentantes,
    );
    if (!painelConfig) {
      return;
    }

    this.atualizarProgresso({
      etapa: 'painel',
      message: `Buscando painel (${config.agente})...`,
      fase: 0.82,
    });

    const registros = await this.painelMedicosService.buscarDoAgente(
      url,
      token,
      painelConfig,
      config.agente,
    );

    this.atualizarProgresso({
      etapa: 'painel',
      message: `Processando ${registros.length} registros do painel (${config.agente})...`,
      fase: 0.84,
      painelAtual: 0,
      painelTotal: registros.length,
      percentualPainel: 0,
    });

    const painelResult = await this.painelMedicosService.sincronizar(
      config.agente,
      painelConfig.raw,
      registros,
    );

    resultado.painelProcessados = painelResult.processados;
    resultado.painelCriados = painelResult.criados;
    resultado.painelAtualizados = painelResult.atualizados;
    resultado.painelRemovidos = painelResult.removidos;
    resultado.painelHistoricoGravados = painelResult.historicoGravados;

    if (this.syncProgress) {
      this.syncProgress.painelProcessados += painelResult.processados;
      this.atualizarProgressoEtapa(
        'painel',
        registros.length,
        registros.length || 1,
        0.86,
        `Painel concluído (${config.agente})`,
      );
    }
  }

  /** RN-CXA-010: baixas + detalhes do caixa ERP (último CONFIRMADO − 5 dias → hoje). */
  private async sincronizarCaixaErp(
    config: SincronizacaoConfig,
    resultado: SincronizacaoResult,
  ): Promise<void> {
    const unidade = this.agenteUnidadeMap[config.agente];
    if (!unidade) {
      throw new Error(`Unidade não mapeada para o agente: ${config.agente}`);
    }

    this.atualizarProgresso({
      etapa: 'caixa_erp',
      message: `Sincronizando caixa ERP (${config.agente} / ${unidade})...`,
      fase: 0.96,
    });

    const caixa = await this.fechamentoCaixaService.sincronizarCaixaErpAutomatico(
      unidade,
    );
    resultado.caixaErpDiasProcessados = caixa.diasProcessados;
    resultado.caixaErpDiasDetalhes = caixa.diasDetalhes;
    resultado.caixaErpDiasUpsert = caixa.diasUpsert;
    resultado.caixaErpDiasComErro = caixa.diasComErro;
    for (const err of caixa.erros) {
      const texto = `Caixa ERP: ${err}`;
      resultado.erros.push(texto);
      this.persistirLogSync(
        config.agente,
        'caixa_erp',
        'error',
        texto,
        null,
        this.nivelLogDaConfig(config),
      );
    }

    this.logger.log(
      `[${config.agente}] Caixa ERP sync ${caixa.dataInicio}..${caixa.dataFim}: ` +
        `${caixa.diasProcessados} dia(s) (upsert=${caixa.diasUpsert}, detalhes=${caixa.diasDetalhes}, erros=${caixa.diasComErro})`,
    );

    this.atualizarProgresso({
      etapa: 'caixa_erp',
      message: `Caixa ERP concluído (${config.agente}: ${caixa.diasUpsert} aberto(s), ${caixa.diasDetalhes} detalhe(s))`,
      fase: 0.97,
    });
  }

  private async sincronizarProducaoEtapas(
    config: SincronizacaoConfig,
    url: string,
    token: string,
    resultado: SincronizacaoResult,
  ): Promise<void> {
    const unit = this.agenteCdfilMap[config.agente];
    if (!unit) {
      throw new Error(`Unidade não mapeada para o agente: ${config.agente}`);
    }

    const unidade = this.producaoEtapasService.getUnidadePorAgente(
      config.agente,
    );

    const overlapDias = this.resolverOverlapDiasProducaoEtapas(config);
    const dataMinimaMovimento = this.aplicarOverlapWatermarkProducaoEtapas(
      this.formatDateTimeForAgent(config.ultimaModificacaoProducaoEtapas),
      overlapDias,
    );

    const watermarkData = normalizarDataIso(
      config.ultimaModificacaoProducaoEtapas,
    );
    const inicioExclusoes = watermarkData
      ? (subtrairDiasIso(watermarkData, overlapDias) ?? watermarkData)
      : null;
    const fimExclusoes = this.dataIsoHojeBrasilia();
    /** RN-PCP-008/012: se falhar, não avança watermark (próximo ciclo reprocessa a janela). */
    let auxiliaresOk = true;

    if (inicioExclusoes && inicioExclusoes <= fimExclusoes) {
      this.atualizarProgresso({
        etapa: 'producao_etapas',
        message: `Verificando exclusões de fórmulas (${config.agente}, ${inicioExclusoes}..${fimExclusoes}, −${overlapDias}d)...`,
        fase: 0.86,
      });

      try {
        const exclusoes =
          await this.producaoEtapasService.buscarExclusoesReceitasDoAgente(
            url,
            token,
            unit,
            inicioExclusoes,
            fimExclusoes,
            config.agente,
          );

        const purge = await this.producaoEtapasService.aplicarExclusoesFormulas(
          unidade,
          exclusoes,
          config.agente,
        );
        resultado.producaoEtapasFormulasExcluidas = purge.formulasProcessadas;
        resultado.producaoEtapasRemovidas = purge.linhasRemovidas;

        if (purge.formulasProcessadas > 0) {
          this.logger.log(
            `[${config.agente}] RN-PCP-008: ${purge.formulasProcessadas} fórmula(s) excluída(s) no ERP — ${purge.linhasRemovidas} linha(s) removida(s) do resumo`,
          );
        }
      } catch (error: unknown) {
        auxiliaresOk = false;
        this.logger.error(
          `[${config.agente}] Falha ao verificar exclusões RECEITAS; continuando sync incremental de etapas (watermark não avançará)`,
          error,
        );
        this.registrarErroSincronizacaoAgente(
          resultado,
          'Etapas produção (exclusões RECEITAS)',
          error,
        );
      }
    } else {
      this.logger.warn(
        `[${config.agente}] Janela de exclusões RECEITAS ignorada (início=${inicioExclusoes ?? 'null'}, fim=${fimExclusoes})`,
      );
    }

    if (inicioExclusoes && inicioExclusoes <= fimExclusoes) {
      this.atualizarProgresso({
        etapa: 'producao_etapas',
        message: `Verificando remarcações de retirada (${config.agente}, ${inicioExclusoes}..${fimExclusoes}, −${overlapDias}d)...`,
        fase: 0.87,
      });

      try {
        const alteracoesAgendamento =
          await this.producaoEtapasService.buscarAlteracoesAgendamentoDoAgente(
            url,
            token,
            unit,
            inicioExclusoes,
            fimExclusoes,
            config.agente,
          );

        const retirada =
          await this.producaoEtapasService.aplicarAlteracoesAgendamentoRetirada(
            unidade,
            alteracoesAgendamento,
            config.agente,
          );
        resultado.producaoEtapasRetiradaAgendamentoFormulas =
          retirada.formulasProcessadas;
        resultado.producaoEtapasRetiradaAgendamentoLinhas =
          retirada.linhasAtualizadas;

        if (retirada.formulasProcessadas > 0) {
          this.logger.log(
            `[${config.agente}] RN-PCP-012: ${retirada.formulasProcessadas} fórmula(s) com agendamento alterado — ${retirada.linhasAtualizadas} linha(s) com retirada atualizada`,
          );
        }
      } catch (error: unknown) {
        auxiliaresOk = false;
        this.logger.error(
          `[${config.agente}] Falha ao verificar alterações AGENDAMENTO; continuando sync incremental de etapas (watermark não avançará)`,
          error,
        );
        this.registrarErroSincronizacaoAgente(
          resultado,
          'Etapas produção (agendamento retirada)',
          error,
        );
      }
    }

    this.atualizarProgresso({
      etapa: 'producao_etapas',
      message: `Buscando etapas de produção (${config.agente})...`,
      fase: 0.88,
    });

    const etapas = await this.producaoEtapasService.buscarIncrementalDoAgente(
      url,
      token,
      unit,
      dataMinimaMovimento,
      config.agente,
    );

    if (!etapas.length) {
      this.logger.log(
        `[${config.agente}] Nenhuma etapa de produção retornada pelo agente`,
      );
      this.concluirWatermarkProducaoEtapasSeOk(config, auxiliaresOk);
      return;
    }

    this.atualizarProgresso({
      etapa: 'producao_etapas',
      message: `Processando ${etapas.length} etapas (${config.agente})...`,
      fase: 0.9,
      producaoEtapasAtual: 0,
      producaoEtapasTotal: etapas.length,
      percentualProducaoEtapas: 0,
    });

    const lote = await this.producaoEtapasService.processarLote(
      etapas,
      unidade,
    );
    resultado.producaoEtapasProcessados = lote.processados;
    resultado.producaoEtapasCriados = lote.criados;
    resultado.producaoEtapasAtualizados = lote.atualizados;

    if (this.syncProgress) {
      this.syncProgress.producaoEtapasProcessados += lote.processados;
      this.atualizarProgressoEtapa(
        'producao_etapas',
        etapas.length,
        etapas.length,
        0.95,
        `Etapas ${etapas.length}/${etapas.length} (${config.agente})`,
      );
    }

    this.concluirWatermarkProducaoEtapasSeOk(config, auxiliaresOk);
  }

  async importarProducaoEtapasManual(
    dto: ImportarProducaoEtapasDto,
  ): Promise<ImportarProducaoEtapasResponseDto> {
    const agente = this.unidadeAgenteMap[dto.unidade];
    if (!agente) {
      throw new BadRequestException(
        `Unidade ${dto.unidade} não possui agente de sincronização mapeado`,
      );
    }

    const agentesConfig = this.configService.get('agentes');
    const agenteConfig = agentesConfig[agente];
    if (!agenteConfig?.url || !agenteConfig?.token) {
      throw new BadRequestException(
        `Configuração do agente ${agente} não encontrada ou incompleta`,
      );
    }

    this.importacaoProgressService.iniciar({
      tipo: 'producao_etapas',
      unidade: dto.unidade,
      agente,
      message: `Preparando importação de etapas (${dto.dataInicio} a ${dto.dataFim})...`,
    });

    const unit = this.agenteCdfilMap[agente];
    const erros: string[] = [];

    try {
      const segmentos = dividirPeriodoEmSegmentosPorDias(
        dto.dataInicio,
        dto.dataFim,
        7,
      );
      if (!segmentos.length) {
        throw new BadRequestException(
          'Período inválido. Informe dataInicio e dataFim no formato YYYY-MM-DD.',
        );
      }

      let processados = 0;
      let criados = 0;
      let atualizados = 0;

      for (let i = 0; i < segmentos.length; i++) {
        const segmento = segmentos[i];
        const rotuloSegmento = `${segmento.inicio}..${segmento.fim}`;

        this.importacaoProgressService.atualizar({
          fase: 'consultando_agente',
          message: `Consultando etapas ${rotuloSegmento} (${i + 1}/${segmentos.length}) — agente ${agente}...`,
          agente,
          percentual: Math.round((i / segmentos.length) * 40) + 5,
        });

        const etapas = await this.producaoEtapasService.buscarPeriodoDoAgente(
          agenteConfig.url,
          agenteConfig.token,
          unit,
          segmento.inicio,
          segmento.fim,
          agente,
        );

        this.logger.log(
          `[${agente}] Segmento ${rotuloSegmento}: agente retornou ${etapas.length} etapa(s) (cdfil=${unit})`,
        );

        if (!etapas.length) {
          this.logger.log(
            `[${agente}] Nenhuma etapa no segmento ${rotuloSegmento}`,
          );
          continue;
        }

        this.importacaoProgressService.atualizar({
          fase: 'gravando_postgres',
          message: `Segmento ${rotuloSegmento}: gravando ${etapas.length} etapas no PostgreSQL...`,
          total: processados + etapas.length,
          atual: processados,
          percentual: Math.round(((i + 0.5) / segmentos.length) * 90) + 5,
        });

        const lote = await this.producaoEtapasService.processarLote(
          etapas,
          dto.unidade,
          (stats) => {
            this.importacaoProgressService.registrarProcessamento({
              atual: processados + stats.processados,
              total: processados + stats.total,
              criados: criados + stats.criados,
              atualizados: atualizados + stats.atualizados,
              erros: erros.length,
              fase: 'gravando_postgres',
              message: `Gravando etapas ${processados + stats.processados}/${processados + stats.total} (${rotuloSegmento})...`,
            });
          },
        );

        processados += lote.processados;
        criados += lote.criados;
        atualizados += lote.atualizados;
      }

      const mensagemFinal =
        processados > 0
          ? `Importação concluída: ${processados} processados (${criados} criados, ${atualizados} atualizados) em ${segmentos.length} segmento(s).`
          : 'Nenhuma etapa retornada pelo agente para o período informado.';
      this.importacaoProgressService.finalizar(
        processados > 0 ? 'completed' : 'error',
        mensagemFinal,
      );

      if (erros.length > 0) {
        throw new BadRequestException(erros.join(' | '));
      }

      if (processados === 0) {
        throw new BadRequestException(
          `${mensagemFinal} Confira unidade/cdfil do agente, período informado, serviço do agente atualizado e estrutura de producao_etapas_resumo (incl. emAndamentoFila).`,
        );
      }

      return {
        unidade: dto.unidade,
        processados,
        criados,
        atualizados,
        erros,
      };
    } catch (error: any) {
      const msg = error.message || 'Erro desconhecido';
      erros.push(msg);
      this.importacaoProgressService.atualizar({
        erros: erros.length,
      });
      this.importacaoProgressService.finalizar('error', msg);
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException(
        erros.length ? erros.join(' | ') : msg,
      );
    }
  }

  async importarOrcamentosManual(
    dto: ImportarOrcamentosDto,
  ): Promise<ImportarOrcamentosResponseDto> {
    const agente = this.unidadeAgenteMap[dto.unidade];
    if (!agente) {
      throw new BadRequestException(
        `Unidade ${dto.unidade} não possui agente de sincronização mapeado`,
      );
    }

    const agentesConfig = this.configService.get('agentes');
    const agenteConfig = agentesConfig[agente];
    if (!agenteConfig?.url || !agenteConfig?.token) {
      throw new BadRequestException(
        `Configuração do agente ${agente} não encontrada ou incompleta`,
      );
    }

    this.importacaoProgressService.iniciar({
      tipo: 'orcamentos',
      unidade: dto.unidade,
      agente,
      message: `Preparando importação de orçamentos (${dto.dataInicio} a ${dto.dataFim})...`,
    });

    const unit = this.agenteCdfilMap[agente];
    const erros: string[] = [];
    let processados = 0;
    let criados = 0;
    let atualizados = 0;
    let removidos = 0;

    try {
      this.importacaoProgressService.atualizar({
        fase: 'consultando_agente',
        message: `Consultando exclusões de orçamentos no agente ${agente}...`,
        agente,
        percentual: 3,
      });

      try {
        const exclusoes = await this.buscarExclusoesOrcamentosDoAgente(
          agenteConfig.url,
          agenteConfig.token,
          unit,
          dto.dataInicio,
          dto.dataFim,
          agente,
        );
        removidos = await this.aplicarExclusoesOrcamentos(
          dto.unidade,
          exclusoes,
          agente,
        );
      } catch (error: unknown) {
        const msgExcl =
          error instanceof Error ? error.message : 'Erro nas exclusões';
        this.logger.error(
          `[${agente}] Falha ao aplicar exclusões ORCAMENTO na importação manual`,
          error,
        );
        erros.push(`Exclusões ORCAMENTO: ${msgExcl}`);
      }

      this.importacaoProgressService.atualizar({
        fase: 'consultando_agente',
        message: `Consultando agente ${agente} (Firebird)...`,
        agente,
        percentual: 5,
      });

      const orcamentos = await this.buscarOrcamentosPeriodoDoAgente(
        agenteConfig.url,
        agenteConfig.token,
        unit,
        dto.dataInicio,
        dto.dataFim,
        agente,
      );

      const total = orcamentos.length;
      this.importacaoProgressService.atualizar({
        fase: 'gravando_postgres',
        message:
          total > 0
            ? `Agente retornou ${total} orçamentos. Gravando no PostgreSQL...`
            : 'Agente não retornou orçamentos para o período.',
        total,
        atual: 0,
        percentual: total > 0 ? 10 : 100,
      });

      for (const orcamentoAgente of orcamentos) {
        processados++;
        try {
          const foiCriado = await this.processarOrcamento(
            orcamentoAgente,
            dto.unidade,
          );
          if (foiCriado) {
            criados++;
          } else {
            atualizados++;
          }
        } catch (error: any) {
          erros.push(
            `Orçamento ${orcamentoAgente.nr_orcamento}: ${error.message || 'Erro desconhecido'}`,
          );
        }

        if (
          processados === 1 ||
          processados === total ||
          processados % 50 === 0
        ) {
          this.importacaoProgressService.registrarProcessamento({
            atual: processados,
            total,
            criados,
            atualizados,
            erros: erros.length,
            fase: 'gravando_postgres',
            message: `Gravando orçamentos ${processados}/${total} no PostgreSQL...`,
          });
        }
      }

      const mensagemFinal = `Importação concluída: ${processados} processados (${criados} criados, ${atualizados} atualizados, ${removidos} removidos por exclusão ERP).`;
      this.importacaoProgressService.finalizar('completed', mensagemFinal);

      return {
        unidade: dto.unidade,
        processados,
        criados,
        atualizados,
        removidos,
        erros,
      };
    } catch (error: any) {
      const msg = error.message || 'Erro desconhecido';
      erros.push(msg);
      this.importacaoProgressService.atualizar({ erros: erros.length });
      this.importacaoProgressService.finalizar('error', msg);
      return {
        unidade: dto.unidade,
        processados,
        criados,
        atualizados,
        removidos,
        erros,
      };
    }
  }

  /** Lookback/overlap de etapas a partir da config do agente (padrão 5, teto 90). */
  private resolverOverlapDiasProducaoEtapas(
    config: SincronizacaoConfig,
  ): number {
    const n = Number(config.overlapDiasProducaoEtapas);
    if (!Number.isFinite(n) || n < 0) {
      return OVERLAP_DIAS_PRODUCAO_ETAPAS_DEFAULT;
    }
    return Math.min(Math.floor(n), OVERLAP_DIAS_PRODUCAO_ETAPAS_MAX);
  }

  private concluirWatermarkProducaoEtapasSeOk(
    config: SincronizacaoConfig,
    auxiliaresOk: boolean,
  ): void {
    if (!auxiliaresOk) {
      const msg =
        'Watermark de etapas NÃO avançado: falha em exclusões RECEITAS e/ou agendamento de retirada (RN-PCP-008/012)';
      this.logger.warn(`[${config.agente}] ${msg}`);
      this.persistirLogSync(
        config.agente,
        'producao_etapas',
        'warn',
        msg,
        null,
        this.nivelLogDaConfig(config),
      );
      return;
    }
    this.atualizarWatermarkProducaoEtapas(config);
  }

  private atualizarWatermarkProducaoCertificados(
    config: SincronizacaoConfig,
  ): void {
    const watermark = this.formatarDataHoraBrasilia();
    config.ultimaModificacaoProducaoCertificados = watermark;
    this.logger.log(
      `[${config.agente}] Watermark de certificados de análise atualizado para hora do processamento (Brasília): ${watermark}`,
    );
  }

  /**
   * RN-PCP-013: mesmo ciclo da sync de produção, watermark próprio.
   * Busca vazia com sucesso avança. Erro não avança e não mexe no watermark das etapas.
   */
  private async sincronizarProducaoCertificados(
    config: SincronizacaoConfig,
    url: string,
    token: string,
    resultado: SincronizacaoResult,
  ): Promise<void> {
    const unit = this.agenteCdfilMap[config.agente];
    if (!unit) {
      throw new Error(`Unidade não mapeada para o agente: ${config.agente}`);
    }
    const unidade = this.producaoEtapasService.getUnidadePorAgente(
      config.agente,
    );
    const inicio = normalizarDataIso(
      config.ultimaModificacaoProducaoCertificados,
    );
    const fim = this.dataIsoHojeBrasilia();
    if (!inicio || inicio > fim) {
      this.logger.warn(
        `[${config.agente}] Janela de certificados ignorada (início=${inicio ?? 'null'}, fim=${fim})`,
      );
      return;
    }

    this.atualizarProgresso({
      etapa: 'producao_certificados',
      message: `Buscando certificados de análise (${config.agente}, ${inicio}..${fim})...`,
      fase: 0.9,
    });

    const linhas = await this.producaoCertificadosService.buscarDoAgente(
      url,
      token,
      unit,
      inicio,
      fim,
      config.agente,
    );
    const stats = await this.producaoCertificadosService.reconciliarPeriodo(
      unidade,
      unit,
      inicio,
      fim,
      linhas,
    );
    resultado.producaoCertificadosLidos = stats.lidos;
    resultado.producaoCertificadosCriados = stats.criados;
    resultado.producaoCertificadosAtualizados = stats.atualizados;
    resultado.producaoCertificadosRemovidos = stats.removidos;
    resultado.producaoCertificadosIgnorados = stats.ignorados;
    this.atualizarWatermarkProducaoCertificados(config);
    this.logger.log(
      `[${config.agente}] Certificados: lidos=${stats.lidos} criados=${stats.criados} atualizados=${stats.atualizados} removidos=${stats.removidos} ignorados=${stats.ignorados}`,
    );
  }

  async importarProducaoCertificadosManual(
    dto: ImportarProducaoEtapasDto,
  ): Promise<ImportarProducaoCertificadosResponseDto> {
    const agente = this.unidadeAgenteMap[dto.unidade];
    if (!agente) {
      throw new BadRequestException(
        `Unidade ${dto.unidade} não possui agente de sincronização mapeado`,
      );
    }
    const agentesConfig = this.configService.get('agentes');
    const agenteConfig = agentesConfig[agente];
    if (!agenteConfig?.url || !agenteConfig?.token) {
      throw new BadRequestException(
        `Configuração do agente ${agente} não encontrada ou incompleta`,
      );
    }
    const dataInicio = normalizarDataIso(dto.dataInicio);
    const dataFim = normalizarDataIso(dto.dataFim);
    if (!dataInicio || !dataFim || dataInicio > dataFim) {
      throw new BadRequestException(
        'Período inválido. Informe dataInicio e dataFim no formato YYYY-MM-DD.',
      );
    }
    const unit = this.agenteCdfilMap[agente];
    this.importacaoProgressService.iniciar({
      tipo: 'producao_certificados',
      unidade: dto.unidade,
      agente,
      message: `Preparando certificados de análise (${dataInicio} a ${dataFim})...`,
    });
    try {
      this.importacaoProgressService.atualizar({
        fase: 'consultando_agente',
        message: `Consultando certificados ${dataInicio}..${dataFim} — agente ${agente}...`,
        percentual: 20,
      });
      const linhas = await this.producaoCertificadosService.buscarDoAgente(
        agenteConfig.url,
        agenteConfig.token,
        unit,
        dataInicio,
        dataFim,
        agente,
      );
      this.importacaoProgressService.atualizar({
        fase: 'gravando_postgres',
        message: `Gravando ${linhas.length} certificado(s)...`,
        total: linhas.length,
        percentual: 60,
      });
      const stats = await this.producaoCertificadosService.reconciliarPeriodo(
        dto.unidade,
        unit,
        dataInicio,
        dataFim,
        linhas,
      );
      const mensagem = `Importação concluída: ${stats.lidos} lidos (${stats.criados} criados, ${stats.atualizados} atualizados, ${stats.removidos} removidos, ${stats.ignorados} ignorados).`;
      this.importacaoProgressService.finalizar('completed', mensagem);
      return {
        unidade: dto.unidade,
        processados: stats.lidos,
        criados: stats.criados,
        atualizados: stats.atualizados,
        removidos: stats.removidos,
        ignorados: stats.ignorados,
        erros: [],
      };
    } catch (error: unknown) {
      const msg =
        error instanceof Error ? error.message : 'Erro desconhecido';
      this.importacaoProgressService.finalizar('error', msg);
      throw new BadRequestException(msg);
    }
  }

  /**
   * Recua o watermark de etapas em N dias (mantém hora) para reprocessar a borda
   * do corte incremental — upsert idempotente absorve duplicatas.
   */
  private aplicarOverlapWatermarkProducaoEtapas(
    dataHoraIso: string,
    overlapDias: number,
  ): string {
    const normalizada = dataHoraIso.trim().replace(' ', 'T');
    const data = normalizarDataIso(normalizada);
    if (!data) {
      return dataHoraIso;
    }
    const dataComOverlap = subtrairDiasIso(data, overlapDias) ?? data;
    const horaMatch = normalizada.match(/T(\d{2}:\d{2}(:\d{2})?)/);
    const hora = horaMatch?.[1]
      ? horaMatch[1].length === 5
        ? `${horaMatch[1]}:00`
        : horaMatch[1].slice(0, 8)
      : '00:00:00';
    this.logger.log(
      `Overlap etapas PCP: watermark ${normalizada} → busca desde ${dataComOverlap}T${hora} (−${overlapDias}d)`,
    );
    return `${dataComOverlap}T${hora}`;
  }

  private async buscarExclusoesOrcamentosDoAgente(
    url: string,
    token: string,
    unit: number,
    start: string,
    end: string,
    agente: string,
  ): Promise<AgenteOrcamentoExclusao[]> {
    const urlCompleta = `${url}/api/v1/orcamentos/exclusoes`;
    this.logger.log(
      `[${agente}] Consultando exclusões ORCAMENTO: ${urlCompleta} (${start}..${end}, unit=${unit})`,
    );

    const response = await this.fetchDoAgente(
      urlCompleta,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ unit, start, end }),
      },
      120000,
      agente,
      'exclusões ORCAMENTO',
    );

    const data = (await response.json()) as {
      exclusoes?: AgenteOrcamentoExclusao[];
    };
    const exclusoes = data.exclusoes ?? [];
    this.logger.log(
      `[${agente}] Agente retornou ${exclusoes.length} exclusão(ões) de orçamento confirmada(s) (FC15100 ausente)`,
    );
    return exclusoes;
  }

  /** RN-ORC-008: remove orçamentos excluídos no ERP (sem histórico local). */
  private async aplicarExclusoesOrcamentos(
    unidade: Unidade,
    exclusoes: AgenteOrcamentoExclusao[],
    agente: string,
  ): Promise<number> {
    let removidos = 0;
    const vistos = new Set<string>();

    for (const item of exclusoes) {
      const nrorc = Number(item.nrorc);
      const serieoInt = Number(item.serieo);
      const filial = Number(item.filial);
      if (!Number.isFinite(nrorc) || !Number.isFinite(serieoInt)) {
        continue;
      }
      const key = `${filial}|${nrorc}|${serieoInt}`;
      if (vistos.has(key)) {
        continue;
      }
      vistos.add(key);

      const deleteResult = await this.orcamentoRepository
        .createQueryBuilder()
        .delete()
        .from(Orcamento)
        .where('unidade = :unidade', { unidade })
        .andWhere('cdfil = :cdfil', { cdfil: filial })
        .andWhere('nrorc = :nrorc', { nrorc })
        .andWhere('CAST(TRIM(serieo) AS INTEGER) = :serieo', {
          serieo: serieoInt,
        })
        .execute();

      const afetadas = deleteResult.affected ?? 0;
      removidos += afetadas;
      if (afetadas > 0) {
        this.logger.log(
          `[${agente}] Exclusão ERP orçamento ${nrorc}-${serieoInt}: ${afetadas} linha(s) removida(s)${item.motivo ? ` (motivo: ${item.motivo})` : ''}`,
        );
      }
    }

    if (removidos > 0) {
      this.logger.log(
        `[${agente}] RN-ORC-008: ${removidos} orçamento(s) removido(s) do PostgreSQL`,
      );
    }
    return removidos;
  }

  private formatarDataHoraBrasilia(date: Date = new Date()): string {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(date);

    const get = (type: string) =>
      parts.find((part) => part.type === type)?.value ?? '00';

    return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}`;
  }

  private dataIsoHojeBrasilia(date: Date = new Date()): string {
    return this.formatarDataHoraBrasilia(date).slice(0, 10);
  }

  private async buscarOrcamentosPeriodoDoAgente(
    url: string,
    token: string,
    unit: number,
    start: string,
    end: string,
    agente: string,
  ): Promise<AgenteOrcamento[]> {
    const urlCompleta = `${url}/api/v1/orcamentos/periodo`;

    this.logger.log(
      `[${agente}] Chamando agente orçamentos por período: ${urlCompleta} (${start} a ${end})`,
    );

    const response = await this.fetchDoAgente(
      urlCompleta,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ unit, start, end }),
      },
      180000,
      agente,
      'orçamentos por período',
    );

    const data = await response.json();
    this.logger.log(
      `[${agente}] Resposta do agente: ${data.orcamentos?.length || 0} orçamentos`,
    );

    return data.orcamentos || [];
  }

  private async buscarOrcamentosDoAgente(
    url: string,
    token: string,
    dataMinimaModificacao: string,
    agente: string,
    unit: number,
  ): Promise<AgenteOrcamento[]> {
    const urlCompleta = `${url}/api/v1/orcamentos?dataMinimaModificacao=${encodeURIComponent(dataMinimaModificacao)}&unit=${unit}`;

    this.logger.log(`[${agente}] Chamando agente orçamentos: ${urlCompleta}`);

    const response = await this.fetchDoAgente(
      urlCompleta,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      },
      120000,
      agente,
      'orçamentos',
    );

    const data = await response.json();
    this.logger.log(
      `[${agente}] Resposta do agente: ${data.orcamentos?.length || 0} orçamentos`,
    );

    return data.orcamentos || [];
  }

  private async processarOrcamento(
    orcamentoAgente: AgenteOrcamento,
    unidade: Unidade,
  ): Promise<boolean> {
    const serieo = String(orcamentoAgente.serieo ?? '').trim();
    const nrorc = Number(orcamentoAgente.nrorc ?? 0);

    let orcamento = await this.orcamentoRepository.findOne({
      where: {
        unidade,
        nrorc,
        serieo,
      },
    });

    const foiCriado = !orcamento;
    const statusErpAprovado =
      orcamentoAgente.status_orcamento === 'APROVADO';
    let status: OrcamentoStatus = statusErpAprovado
      ? OrcamentoStatus.APROVADO
      : OrcamentoStatus.REJEITADO;

    if (orcamento && statusErpAprovado) {
      const statusAnterior = orcamento.status;
      if (statusAnterior === OrcamentoStatus.CONVERTIDO) {
        // Já convertido: permanece CONVERTIDO mesmo se dataOrcamento = hoje.
        status = OrcamentoStatus.CONVERTIDO;
      } else if (statusAnterior === OrcamentoStatus.REJEITADO) {
        // RN-ORC-004: só converte se dataOrcamento for pelo menos 1 dia anterior a hoje (SP).
        const dataOrcamentoIso = normalizarDataIso(orcamento.dataOrcamento);
        const hojeSp = this.dataIsoHojeBrasilia();
        if (dataOrcamentoIso && dataOrcamentoIso < hojeSp) {
          status = OrcamentoStatus.CONVERTIDO;
        }
        // Senão permanece APROVADO (rejeição no mesmo dia → aprovação no ERP).
      }
    }

    const crmMedico = orcamentoAgente.crm_medico?.trim() || null;
    const ufcrmMedico =
      orcamentoAgente.ufcrm_medico?.trim()?.toUpperCase() || null;
    const pfcrm = orcamentoAgente.pfcrm?.trim()?.toUpperCase() || null;
    await garantirPrescritorPorCrmUf(
      this.prescritorRepository,
      crmMedico,
      ufcrmMedico,
      orcamentoAgente.nome_medico,
      pfcrm,
      unidade,
      false,
    );

    const payload: Partial<Orcamento> = {
      unidade,
      cdfil: Number(orcamentoAgente.filial ?? 0),
      nrorc,
      serieo,
      nrOrcamento: String(orcamentoAgente.nr_orcamento ?? `${nrorc}-${serieo}`),
      dataOrcamento: orcamentoAgente.data_orcamento,
      status,
      precoVenda: Number(orcamentoAgente.preco_venda ?? 0),
      precoCobrado: Number(orcamentoAgente.preco_cobrado ?? 0),
      descontoFormula: Number(orcamentoAgente.desconto_formula ?? 0),
      codigoCliente: orcamentoAgente.codigo_cliente ?? null,
      nomeCliente: padronizarNomeLegadoNullable(orcamentoAgente.nome_cliente),
      codigoVendedor: orcamentoAgente.codigo_vendedor ?? null,
      nomeVendedor: padronizarNomeLegadoNullable(orcamentoAgente.nome_vendedor),
      crmMedico,
      ufcrmMedico,
      pfcrm,
      ultimaModificacao: new Date(orcamentoAgente.ultima_modificacao),
    };

    if ('principios_ativos' in orcamentoAgente) {
      payload.principiosAtivos = this.principiosAtivosDoAgente(
        orcamentoAgente.principios_ativos,
      );
    }

    if (!orcamento) {
      orcamento = this.orcamentoRepository.create(payload);
    } else {
      const motivoRejeicaoId = orcamento.motivoRejeicaoId;
      const observacaoRejeicao = orcamento.observacaoRejeicao;
      Object.assign(orcamento, payload);
      if (status === OrcamentoStatus.APROVADO) {
        orcamento.motivoRejeicaoId = null;
        orcamento.observacaoRejeicao = null;
      } else {
        // REJEITADO e CONVERTIDO: preservar motivo/obs (histórico da conversão).
        orcamento.motivoRejeicaoId = motivoRejeicaoId;
        orcamento.observacaoRejeicao = observacaoRejeicao;
      }
    }

    await this.orcamentoRepository.save(orcamento);
    return foiCriado;
  }

  private principiosAtivosDoAgente(
    valor: string | null | undefined,
  ): string | null {
    const texto = padronizarDescricaoLegado(valor);
    return texto || null;
  }

  private formatDateTimeForAgent(
    value: Date | string | null | undefined,
  ): string {
    if (!value) {
      throw new Error('Data/hora de modificação de orçamento não configurada');
    }

    if (typeof value === 'string') {
      const normalizada = value.trim().replace(' ', 'T').slice(0, 19);
      if (/^\d{4}-\d{2}-\d{2}$/.test(normalizada)) {
        return `${normalizada}T00:00:00`;
      }
      if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(normalizada)) {
        return normalizada.length === 16 ? `${normalizada}:00` : normalizada;
      }
      return normalizada;
    }

    if (value instanceof Date) {
      return this.formatarDataHoraBrasilia(value);
    }

    throw new Error('Formato inválido para ultimaModificacaoOrcamento');
  }

  /**
   * Busca clientes e prescritores do agente em uma única chamada (otimizado)
   */
  private async buscarDadosSincronizacaoDoAgente(
    url: string,
    token: string,
    dataMinimaCliente: string,
    dataMinimaPrescritor: string,
    agente: string,
  ): Promise<{ clientes: AgenteCliente[]; prescritores: AgentePrescritor[] }> {
    // Obter cdfil do agente
    const unit = this.agenteCdfilMap[agente];
    if (!unit) {
      throw new Error(`Unidade não mapeada para o agente: ${agente}`);
    }

    const urlCompleta = `${url}/api/v1/sincronizacao?dataMinimaCliente=${dataMinimaCliente}&dataMinimaPrescritor=${dataMinimaPrescritor}&unit=${unit}`;

    this.logger.log(`[${agente}] Chamando agente: ${urlCompleta}`);
    this.logger.debug(
      `[${agente}] Parâmetros: dataMinimaCliente=${dataMinimaCliente}, dataMinimaPrescritor=${dataMinimaPrescritor}, unit=${unit}`,
    );

    const response = await this.fetchDoAgente(
      urlCompleta,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      },
      120000,
      agente,
      'sincronização',
    );

    const data = await response.json();
    this.logger.log(
      `[${agente}] Resposta do agente: ${data.clientes?.length || 0} clientes, ${data.prescritores?.length || 0} prescritores`,
    );
    this.logger.debug(
      `[${agente}] Primeiros clientes: ${JSON.stringify(data.clientes?.slice(0, 3) || [])}`,
    );

    return {
      clientes: data.clientes || [],
      prescritores: data.prescritores || [],
    };
  }

  /**
   * Busca clientes do agente (método legado - mantido para compatibilidade)
   */
  private async buscarClientesDoAgente(
    url: string,
    token: string,
    dataMinima: string,
  ): Promise<AgenteCliente[]> {
    const response = await this.fetchDoAgente(
      `${url}/api/v1/clientes?dataMinima=${dataMinima}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      },
      60000,
      'legado',
      'clientes',
    );

    return await response.json();
  }

  /**
   * Busca prescritores do agente
   */
  private async buscarPrescritoresDoAgente(
    url: string,
    token: string,
    dataMinima: string,
  ): Promise<AgentePrescritor[]> {
    const response = await this.fetchDoAgente(
      `${url}/api/v1/prescritores?dataMinima=${dataMinima}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      },
      60000,
      'legado',
      'prescritores',
    );

    return await response.json();
  }

  private async fetchDoAgente(
    urlCompleta: string,
    init: RequestInit,
    timeoutMs: number,
    agente: string,
    rotulo: string,
  ): Promise<Response> {
    return fetchAgenteComRetry(urlCompleta, init, {
      timeoutMs,
      logger: this.logger,
      rotulo: `[${agente}] ${rotulo}`,
    });
  }

  /**
   * Processa e salva/atualiza um cliente
   * Retorna true se foi criado, false se foi atualizado
   */
  private async processarCliente(
    clienteAgente: AgenteCliente,
    agente: string,
  ): Promise<boolean> {
    const unidade =
      this.agenteUnidadeMap[agente] ||
      this.unidadeMap[clienteAgente.cdfil] ||
      Unidade.INHUMAS;

    // Buscar cliente existente por cdcliente E unidade (mesmo código pode existir em unidades diferentes)
    let cliente = await this.clienteRepository.findOne({
      where: {
        cdcliente: clienteAgente.cdcli,
        unidade: unidade,
      },
    });

    const foiCriado = !cliente;

    if (!cliente) {
      // Criar novo cliente
      cliente = this.clienteRepository.create({
        nome: padronizarNomeDeSistemaLegado(clienteAgente.nomecli),
        cdcliente: clienteAgente.cdcli,
        cpf: clienteAgente.nrcnpj
          ? normalizarTextoLegado(clienteAgente.nrcnpj)
          : undefined,
        email: clienteAgente.email
          ? normalizarTextoLegado(clienteAgente.email)
          : undefined,
        dataNascimento: clienteAgente.dtnas
          ? this.parseDate(clienteAgente.dtnas)
          : undefined,
        unidade,
      });
    } else {
      // Atualizar cliente existente
      cliente.nome = padronizarNomeDeSistemaLegado(clienteAgente.nomecli);
      if (clienteAgente.nrcnpj)
        cliente.cpf = normalizarTextoLegado(clienteAgente.nrcnpj);
      if (clienteAgente.email)
        cliente.email = normalizarTextoLegado(clienteAgente.email);
      if (clienteAgente.dtnas) {
        cliente.dataNascimento = this.parseDate(clienteAgente.dtnas);
      }
      // Unidade não precisa atualizar pois já está correta na busca
    }

    await this.clienteRepository.save(cliente);
    return foiCriado;
  }

  /**
   * Processa e salva/atualiza um prescritor
   * Retorna true se foi criado, false se foi atualizado
   */
  private unidadeDoAgente(agente: string): Unidade | null {
    if (agente === 'inhumas') return Unidade.INHUMAS;
    if (agente === 'uberaba') return Unidade.UBERABA;
    if (agente === 'neropolis') return Unidade.NERÓPOLIS;
    return null;
  }

  private async processarPrescritor(
    prescritorAgente: AgentePrescritor,
    unidade: Unidade | null,
  ): Promise<boolean> {
    const nomePadronizado = padronizarNomeDeSistemaLegado(
      prescritorAgente.nomemed,
    );
    const ufcrmValido = prescritorAgente.ufcrm
      ? normalizarTextoLegado(prescritorAgente.ufcrm).trim().toUpperCase() ||
        undefined
      : undefined;
    const numeroCRM =
      prescritorAgente.nrcrm != null &&
      Number.isFinite(Number(prescritorAgente.nrcrm)) &&
      Number(prescritorAgente.nrcrm) > 0
        ? Number(prescritorAgente.nrcrm)
        : undefined;
    const pfcrm =
      prescritorAgente.pfcrm?.trim()?.toUpperCase() || '1';

    // Identidade estável: CRM + UF + PFCRM
    let prescritor: Prescritor | null = null;

    if (numeroCRM != null && ufcrmValido) {
      prescritor = await this.prescritorRepository.findOne({
        where: {
          numeroCRM,
          UFCRM: ufcrmValido,
          pfcrm,
          unidade: unidade ?? IsNull(),
        },
      });
    }

    const foiCriado = !prescritor;

    if (!prescritor) {
      prescritor = this.prescritorRepository.create({
        nome: nomePadronizado,
        numeroCRM,
        UFCRM: ufcrmValido,
        pfcrm,
        unidade,
      });
    } else if (nomePadronizado && prescritor.nome !== nomePadronizado) {
      prescritor.nome = nomePadronizado;
    }

    this.aplicarDataNascimento(
      prescritor,
      prescritorAgente.dtnas,
      numeroCRM,
      ufcrmValido,
    );

    await this.prescritorRepository.save(prescritor);
    return foiCriado;
  }

  /**
   * Grava DTNAS quando vem válida e diferente. Vazio no ERP não apaga.
   * Formato inválido fica de fora e gera aviso.
   */
  private aplicarDataNascimento(
    prescritor: Prescritor,
    bruto: unknown,
    numeroCRM?: number,
    ufcrm?: string,
  ): void {
    if (
      bruto == null ||
      (!(bruto instanceof Date) && this.textoData(bruto) === '')
    ) {
      return;
    }
    const iso = this.dataIsoCalendario(bruto);
    if (!iso) {
      this.logger.warn(
        `Data de nascimento inválida para CRM ${numeroCRM ?? '-'}/${ufcrm ?? '-'}: "${this.textoData(bruto) || 'valor inválido'}"`,
      );
      return;
    }
    const atual = this.dataIsoCalendario(prescritor.dataNascimento);
    if (atual !== iso) {
      prescritor.dataNascimento = iso;
    }
  }

  private dataIsoCalendario(value: unknown): string | undefined {
    if (value == null || value === '') return undefined;
    if (value instanceof Date) {
      if (isNaN(value.getTime())) return undefined;
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
    }
    const texto = this.textoData(value);
    const iso = texto.match(/^(\d{4}-\d{2}-\d{2})/);
    return iso ? iso[1] : undefined;
  }

  private textoData(value: unknown): string {
    if (typeof value === 'string') return value.trim();
    if (typeof value === 'number' || typeof value === 'boolean') {
      return String(value).trim();
    }
    return '';
  }

  /**
   * Formata data para YYYY-MM-DD
   */
  private formatDate(date: Date): string {
    return date.toISOString().split('T')[0];
  }

  /**
   * Converte e valida data
   */
  private parseDate(data: string): Date | undefined {
    if (!data) return undefined;
    const date = new Date(data);
    return isNaN(date.getTime()) ? undefined : date;
  }
}
