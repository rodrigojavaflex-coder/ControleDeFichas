import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { VisitaMapaComponent } from './visita-mapa.component';
import { PageContextService } from '../../services/page-context.service';
import { ErrorModalService } from '../../services/error-modal.service';
import { AuthService } from '../../services/auth.service';
import { Permission } from '../../models/usuario.model';
import { extrairMensagemErroApi } from '../../utils/mensagem-erro-api.util';
import {
  AgendaAgendamentoItem,
  AgendaVisitaDiaItem,
  AgendaVisitasMes,
  MedicoAgendaOpcao,
  VisitaDetalhe,
  VisitaMidiaItem,
  VisitadorAgendaItem,
  VisitasAgendaService,
} from '../../services/visitas-agenda.service';

interface MidiaVisivel extends VisitaMidiaItem {
  url: SafeUrl;
  objeto: string;
}

interface CelulaAgenda {
  data: string | null;
  diaNumero: number | null;
  foraMes: boolean;
  hoje: boolean;
  feriado: boolean;
  feriadoDescricao: string | null;
  fimDeSemana: boolean;
  quantidadeVisitas: number;
  quantidadeAgendamentos: number;
}

@Component({
  selector: 'app-visitas-agenda-page',
  standalone: true,
  imports: [CommonModule, FormsModule, VisitaMapaComponent],
  templateUrl: './visitas-agenda-page.html',
  styleUrls: ['./visitas-agenda-page.css'],
})
export class VisitasAgendaPage implements OnInit, OnDestroy {
  private readonly api = inject(VisitasAgendaService);
  private readonly pageCtx = inject(PageContextService);
  private readonly errors = inject(ErrorModalService);
  private readonly auth = inject(AuthService);
  private readonly sanitizer = inject(DomSanitizer);

  readonly semanas = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

  visitadores: VisitadorAgendaItem[] = [];
  visitadorId = '';
  carregandoVisitadores = false;
  carregando = false;

  ano = 0;
  mes = 0;
  celulas: CelulaAgenda[] = [];
  sabadoDiaUtil = false;
  private feriadosPorDia = new Map<string, string | null>();
  private visitasPorDia = new Map<string, AgendaVisitaDiaItem[]>();
  private agendamentosPorDia = new Map<string, AgendaAgendamentoItem[]>();
  private cargaSeq = 0;

  diaSelecionado: string | null = null;
  listaDia: AgendaVisitaDiaItem[] = [];
  listaAgendamentosDia: AgendaAgendamentoItem[] = [];

  formAberto = false;
  formEditando: AgendaAgendamentoItem | null = null;
  formData = '';
  formHora = '';
  formObs = '';
  formPrescritorId = '';
  formPrescritorNome = '';
  formBuscaMedico = '';
  formFiltroPainel: 'todos' | 'no_painel' | 'fora_painel' = 'todos';
  medicos: MedicoAgendaOpcao[] = [];
  buscandoMedicos = false;
  salvando = false;
  avisoData: string | null = null;
  avisoAberto = false;

  excluirAlvo: AgendaAgendamentoItem | null = null;
  excluindo = false;

  visitaId: string | null = null;
  visitaDetalhe: VisitaDetalhe | null = null;
  carregandoVisita = false;
  midiasVisita: MidiaVisivel[] = [];
  fotoAmpliada: MidiaVisivel | null = null;
  trocandoMedico = false;
  buscaTroca = '';
  filtroTroca: 'todos' | 'no_painel' | 'fora_painel' = 'todos';
  medicosTroca: MedicoAgendaOpcao[] = [];
  buscandoTroca = false;
  salvandoTroca = false;
  excluirVisitaAlvo: { id: string; prescritorNome: string } | null = null;
  excluindoVisita = false;
  sucesso: string | null = null;
  private trocaTimer: ReturnType<typeof setTimeout> | null = null;

  private medicoTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.pageCtx.setContext({
      title: 'Agenda de visitas',
      description:
        'Calendário de visitas e agendamentos por visitador (painel representante).',
    });
    const atual = this.competenciaAtual();
    const [a, m] = atual.split('-').map(Number);
    this.ano = a;
    this.mes = m;
    this.carregarVisitadores();
  }

  ngOnDestroy(): void {
    if (this.medicoTimer) clearTimeout(this.medicoTimer);
    if (this.trocaTimer) clearTimeout(this.trocaTimer);
    this.liberarMidias();
  }

  get rotuloMes(): string {
    const nome = new Date(this.ano, this.mes - 1, 1).toLocaleDateString(
      'pt-BR',
      { month: 'long', year: 'numeric' },
    );
    return nome.charAt(0).toUpperCase() + nome.slice(1);
  }

  get feriadoSelecionado(): string | null {
    if (!this.diaSelecionado || !this.feriadosPorDia.has(this.diaSelecionado)) {
      return null;
    }
    return this.feriadosPorDia.get(this.diaSelecionado) || 'Feriado';
  }

  get totalVisitasMes(): number {
    let total = 0;
    for (const lista of this.visitasPorDia.values()) {
      total += lista.length;
    }
    return total;
  }

  get podeAvancarMes(): boolean {
    const [ay, am] = this.competenciaAtual().split('-').map(Number);
    let limY = ay;
    let limM = am + 12;
    while (limM > 12) {
      limM -= 12;
      limY += 1;
    }
    return this.ano * 12 + this.mes < limY * 12 + limM;
  }

  podeVer(): boolean {
    return this.auth.hasPermission(Permission.VISITAS_AGENDA_WEB_READ);
  }

  podeCriar(): boolean {
    return this.auth.hasPermission(Permission.VISITAS_AGENDA_WEB_CREATE);
  }

  podeEditar(): boolean {
    return this.auth.hasPermission(Permission.VISITAS_AGENDA_WEB_UPDATE);
  }

  podeExcluir(): boolean {
    return this.auth.hasPermission(Permission.VISITAS_AGENDA_WEB_DELETE);
  }

  podeTrocarMedico(): boolean {
    return (
      this.auth.hasPermission(Permission.VISITAS_UPDATE) ||
      this.auth.hasPermission(Permission.VISITAS_GERIR)
    );
  }

  podeExcluirVisita(): boolean {
    return (
      this.auth.hasPermission(Permission.VISITAS_DELETE) ||
      this.auth.hasPermission(Permission.VISITAS_GERIR)
    );
  }

  carregarVisitadores(): void {
    if (!this.podeVer()) return;
    this.carregandoVisitadores = true;
    // Escopo de unidade vem do backend (usuario.unidade); sem seletor na UI.
    this.api.listarVisitadores().subscribe({
      next: (lista) => {
        this.visitadores = lista;
        this.carregandoVisitadores = false;
        if (
          this.visitadorId &&
          !lista.some((v) => v.usuarioId === this.visitadorId)
        ) {
          this.visitadorId = '';
          this.limparGrade();
        }
        if (!this.visitadorId && lista.length === 1) {
          this.visitadorId = lista[0].usuarioId;
          this.carregarAgenda();
        } else if (this.visitadorId) {
          this.carregarAgenda();
        }
      },
      error: (err) => {
        this.carregandoVisitadores = false;
        this.errors.show(extrairMensagemErroApi(err), 'Agenda de visitas');
      },
    });
  }

  aoMudarVisitador(): void {
    this.diaSelecionado = null;
    this.listaDia = [];
    this.listaAgendamentosDia = [];
    if (this.visitadorId) this.carregarAgenda();
    else this.limparGrade();
  }

  mesAnterior(): void {
    if (this.mes === 1) {
      this.mes = 12;
      this.ano -= 1;
    } else {
      this.mes -= 1;
    }
    this.carregarAgenda();
  }

  mesProximo(): void {
    if (!this.podeAvancarMes) return;
    if (this.mes === 12) {
      this.mes = 1;
      this.ano += 1;
    } else {
      this.mes += 1;
    }
    this.carregarAgenda();
  }

  irHoje(): void {
    const [a, m] = this.competenciaAtual().split('-').map(Number);
    this.ano = a;
    this.mes = m;
    this.carregarAgenda();
    const hoje = this.hojeYmd();
    this.selecionarDiaPorData(hoje);
  }

  carregarAgenda(): void {
    if (!this.podeVer() || !this.visitadorId) return;
    const seq = ++this.cargaSeq;
    this.carregando = true;
    this.api.agendaMes(this.ano, this.mes, this.visitadorId).subscribe({
      next: (mes) => {
        if (seq !== this.cargaSeq) return;
        this.aplicarMes(mes);
        this.carregando = false;
        if (this.diaSelecionado) {
          this.selecionarDiaPorData(this.diaSelecionado);
        }
      },
      error: (err) => {
        if (seq !== this.cargaSeq) return;
        this.carregando = false;
        this.errors.show(extrairMensagemErroApi(err), 'Agenda de visitas');
      },
    });
  }

  selecionarDia(celula: CelulaAgenda): void {
    if (celula.foraMes || !celula.data) return;
    this.selecionarDiaPorData(celula.data);
  }

  abrirNovoAgendamento(dataDia?: string, event?: Event): void {
    event?.stopPropagation();
    if (!this.podeCriar() || !this.visitadorId) return;
    const data = dataDia || this.diaSelecionado || this.hojeYmd();
    if (dataDia) this.selecionarDiaPorData(dataDia);
    this.formEditando = null;
    this.formData = data;
    this.formHora = '09:00';
    this.formObs = '';
    this.formPrescritorId = '';
    this.formPrescritorNome = '';
    this.formBuscaMedico = '';
    this.formFiltroPainel = 'todos';
    this.medicos = [];
    this.avisoData = null;
    this.avisoAberto = false;
    this.formAberto = true;
    this.checarDataForm();
  }

  abrirEditarAgendamento(item: AgendaAgendamentoItem): void {
    if (!this.podeEditar()) return;
    this.formEditando = item;
    this.formData = item.data;
    this.formHora = item.hora || '09:00';
    this.formObs = item.observacao || '';
    this.formPrescritorId = item.prescritorId;
    this.formPrescritorNome = item.prescritorNome;
    this.formBuscaMedico = '';
    this.formFiltroPainel = 'todos';
    this.medicos = [];
    this.avisoData = null;
    this.avisoAberto = false;
    this.formAberto = true;
    this.checarDataForm();
  }

  fecharForm(): void {
    if (this.salvando) return;
    this.formAberto = false;
    this.formEditando = null;
    this.avisoAberto = false;
  }

  aoBuscarMedico(): void {
    if (this.medicoTimer) clearTimeout(this.medicoTimer);
    this.medicoTimer = setTimeout(() => this.buscarMedicos(), 300);
  }

  selecionarMedico(m: MedicoAgendaOpcao): void {
    this.formPrescritorId = m.id;
    this.formPrescritorNome = `${m.nome} — ${m.crm}/${m.uf}`;
    this.formBuscaMedico = '';
    this.medicos = [];
  }

  limparMedico(): void {
    this.formPrescritorId = '';
    this.formPrescritorNome = '';
  }

  checarDataForm(): void {
    this.avisoAberto = false;
    if (!this.formData || !this.visitadorId) {
      this.avisoData = null;
      return;
    }
    this.api.checarData(this.formData, this.visitadorId).subscribe({
      next: (r) => {
        this.avisoData = r.requerAviso ? r.mensagemAviso : null;
      },
      error: () => {
        this.avisoData = null;
      },
    });
  }

  cancelarAvisoData(): void {
    if (this.salvando) return;
    this.avisoAberto = false;
  }

  confirmarAvisoData(): void {
    this.avisoAberto = false;
    this.persistirAgendamento();
  }

  salvarAgendamento(): void {
    if (this.salvando || !this.visitadorId) return;
    if (!this.formPrescritorId) {
      this.errors.show('Selecione o médico.', 'Agendamento');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(this.formData)) {
      this.errors.show('Data inválida.', 'Agendamento');
      return;
    }
    if (!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(this.formHora)) {
      this.errors.show('Hora inválida (use HH:mm).', 'Agendamento');
      return;
    }
    if (this.avisoData) {
      this.avisoAberto = true;
      return;
    }
    this.persistirAgendamento();
  }

  private persistirAgendamento(): void {
    if (this.salvando || !this.visitadorId) return;
    this.salvando = true;
    const obs = this.formObs.trim() || null;
    const req$ = this.formEditando
      ? this.api.atualizar(this.formEditando.id, {
          prescritorId: this.formPrescritorId,
          data: this.formData,
          hora: this.formHora,
          observacao: obs,
          visitadorId: this.visitadorId,
        })
      : this.api.criar({
          prescritorId: this.formPrescritorId,
          data: this.formData,
          hora: this.formHora,
          observacao: obs,
          visitadorId: this.visitadorId,
        });
    req$.subscribe({
      next: () => {
        this.salvando = false;
        this.formAberto = false;
        this.formEditando = null;
        this.avisoAberto = false;
        this.sucesso = 'Agendamento salvo.';
        this.carregarAgenda();
      },
      error: (err) => {
        this.salvando = false;
        this.avisoAberto = false;
        this.errors.show(extrairMensagemErroApi(err), 'Agendamento');
      },
    });
  }

  pedirExcluir(item: AgendaAgendamentoItem): void {
    if (!this.podeExcluir()) return;
    this.excluirAlvo = item;
  }

  cancelarExcluir(): void {
    if (this.excluindo) return;
    this.excluirAlvo = null;
  }

  confirmarExcluir(): void {
    if (!this.excluirAlvo || !this.visitadorId || this.excluindo) return;
    this.excluindo = true;
    this.api.excluir(this.excluirAlvo.id, this.visitadorId).subscribe({
      next: () => {
        this.excluindo = false;
        this.excluirAlvo = null;
        this.sucesso = 'Agendamento excluído.';
        this.carregarAgenda();
      },
      error: (err) => {
        this.excluindo = false;
        this.errors.show(extrairMensagemErroApi(err), 'Agendamento');
      },
    });
  }

  abrirVisita(item: AgendaVisitaDiaItem): void {
    this.visitaId = item.id;
    this.visitaDetalhe = null;
    this.trocandoMedico = false;
    this.buscaTroca = '';
    this.medicosTroca = [];
    this.fotoAmpliada = null;
    this.carregarDetalheVisita(item.id);
  }

  fecharVisita(): void {
    if (this.salvandoTroca || this.excluindoVisita) return;
    this.visitaId = null;
    this.visitaDetalhe = null;
    this.trocandoMedico = false;
    this.fotoAmpliada = null;
    this.liberarMidias();
  }

  rotuloStatusVisita(status: string): string {
    if (status === 'ABERTA') return 'Em andamento';
    if (status === 'PENDENCIA_ABERTA') return 'Pendência aberta';
    return 'Concluída';
  }

  duracaoVisita(visita: VisitaDetalhe): string {
    if (!visita.dataHoraFim) return 'Em andamento';
    const inicio = new Date(visita.dataHoraInicio).getTime();
    const fim = new Date(visita.dataHoraFim).getTime();
    if (!Number.isFinite(inicio) || !Number.isFinite(fim) || fim < inicio) {
      return '—';
    }
    const minutos = Math.round((fim - inicio) / 60000);
    if (minutos < 60) return `${minutos} min`;
    const horas = Math.floor(minutos / 60);
    const resto = minutos % 60;
    return resto ? `${horas} h ${resto} min` : `${horas} h`;
  }

  iniciarTrocaMedico(): void {
    if (!this.podeTrocarMedico()) return;
    this.trocandoMedico = true;
    this.buscaTroca = '';
    this.medicosTroca = [];
    this.filtroTroca = 'todos';
  }

  cancelarTrocaMedico(): void {
    if (this.salvandoTroca) return;
    this.trocandoMedico = false;
    this.medicosTroca = [];
    this.buscaTroca = '';
  }

  aoBuscarTroca(): void {
    if (this.trocaTimer) clearTimeout(this.trocaTimer);
    this.trocaTimer = setTimeout(() => this.buscarMedicosTroca(), 300);
  }

  confirmarTrocaMedico(medico: MedicoAgendaOpcao): void {
    if (!this.visitaDetalhe || this.salvandoTroca) return;
    this.salvandoTroca = true;
    this.api.trocarMedicoVisita(this.visitaDetalhe.id, medico.id).subscribe({
      next: (visita) => {
        this.salvandoTroca = false;
        this.visitaDetalhe = visita;
        this.trocandoMedico = false;
        this.medicosTroca = [];
        this.sucesso = 'Médico da visita atualizado.';
        this.carregarAgenda();
      },
      error: (err) => {
        this.salvandoTroca = false;
        this.errors.show(extrairMensagemErroApi(err), 'Trocar médico');
      },
    });
  }

  pedirExcluirVisita(item?: { id: string; prescritorNome: string }): void {
    if (!this.podeExcluirVisita()) return;
    const alvo = item ?? this.visitaDetalhe;
    if (!alvo) return;
    this.excluirVisitaAlvo = { id: alvo.id, prescritorNome: alvo.prescritorNome };
  }

  cancelarExcluirVisita(): void {
    if (this.excluindoVisita) return;
    this.excluirVisitaAlvo = null;
  }

  confirmarExcluirVisita(): void {
    if (!this.excluirVisitaAlvo || this.excluindoVisita) return;
    this.excluindoVisita = true;
    const id = this.excluirVisitaAlvo.id;
    this.api.excluirVisita(id).subscribe({
      next: () => {
        this.excluindoVisita = false;
        this.excluirVisitaAlvo = null;
        if (this.visitaId === id) {
          this.visitaId = null;
          this.visitaDetalhe = null;
          this.liberarMidias();
        }
        this.sucesso = 'Visita excluída.';
        this.carregarAgenda();
      },
      error: (err) => {
        this.excluindoVisita = false;
        this.errors.show(extrairMensagemErroApi(err), 'Excluir visita');
      },
    });
  }

  ampliarFoto(midia: MidiaVisivel): void {
    this.fotoAmpliada = midia;
  }

  fecharFoto(): void {
    this.fotoAmpliada = null;
  }

  fecharSucesso(): void {
    this.sucesso = null;
  }

  rotuloCrm(crm: string, uf: string): string {
    const c = (crm || '').trim();
    const u = (uf || '').trim().toUpperCase();
    if (!c && !u) return '';
    if (!u) return c;
    if (!c) return u;
    return `${c}/${u}`;
  }

  formatarDataHora(iso: string | null | undefined): string {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  private carregarDetalheVisita(id: string): void {
    this.carregandoVisita = true;
    this.liberarMidias();
    this.api.obterVisita(id).subscribe({
      next: (visita) => {
        if (this.visitaId !== id) return;
        this.visitaDetalhe = visita;
        this.carregandoVisita = false;
        this.carregarMidias(id);
      },
      error: (err) => {
        this.carregandoVisita = false;
        this.errors.show(extrairMensagemErroApi(err), 'Consulta da visita');
        this.fecharVisita();
      },
    });
  }

  private carregarMidias(visitaId: string): void {
    this.api.listarMidias(visitaId).subscribe({
      next: (lista) => {
        if (this.visitaId !== visitaId) return;
        for (const item of lista) {
          this.api.arquivoMidia(visitaId, item.id).subscribe({
            next: (blob) => {
              if (this.visitaId !== visitaId) return;
              const objeto = URL.createObjectURL(blob);
              this.midiasVisita = [
                ...this.midiasVisita,
                {
                  ...item,
                  objeto,
                  url: this.sanitizer.bypassSecurityTrustUrl(objeto),
                },
              ];
            },
            error: () => undefined,
          });
        }
      },
      error: (err) => {
        this.errors.show(extrairMensagemErroApi(err), 'Anexos da visita');
      },
    });
  }

  private buscarMedicosTroca(): void {
    const termo = this.buscaTroca.trim();
    if (!this.visitadorId || termo.length < 2) {
      this.medicosTroca = [];
      return;
    }
    this.buscandoTroca = true;
    this.api.buscarMedicos(this.visitadorId, termo, this.filtroTroca).subscribe({
      next: (lista) => {
        this.buscandoTroca = false;
        this.medicosTroca = lista;
      },
      error: (err) => {
        this.buscandoTroca = false;
        this.medicosTroca = [];
        this.errors.show(extrairMensagemErroApi(err), 'Trocar médico');
      },
    });
  }

  private liberarMidias(): void {
    for (const midia of this.midiasVisita) {
      URL.revokeObjectURL(midia.objeto);
    }
    this.midiasVisita = [];
    this.fotoAmpliada = null;
  }

  private buscarMedicos(): void {
    const termo = this.formBuscaMedico.trim();
    if (!this.visitadorId || termo.length < 2) {
      this.medicos = [];
      return;
    }
    this.buscandoMedicos = true;
    this.api
      .buscarMedicos(this.visitadorId, termo, this.formFiltroPainel)
      .subscribe({
        next: (lista) => {
          this.buscandoMedicos = false;
          this.medicos = lista;
        },
        error: (err) => {
          this.buscandoMedicos = false;
          this.medicos = [];
          this.errors.show(extrairMensagemErroApi(err), 'Busca de médico');
        },
      });
  }

  private selecionarDiaPorData(data: string): void {
    this.diaSelecionado = data;
    this.listaDia = this.visitasPorDia.get(data) ?? [];
    this.listaAgendamentosDia = this.agendamentosPorDia.get(data) ?? [];
  }

  private aplicarMes(mes: AgendaVisitasMes): void {
    this.sabadoDiaUtil = mes.sabadoDiaUtil;
    this.feriadosPorDia = new Map(
      mes.feriados.map((f) => [f.data, f.descricao]),
    );
    this.visitasPorDia = new Map();
    this.agendamentosPorDia = new Map();
    for (const dia of mes.dias) {
      this.visitasPorDia.set(dia.data, dia.visitas);
      this.agendamentosPorDia.set(dia.data, dia.agendamentos);
    }
    this.celulas = this.montarCelulas(mes.ano, mes.mes);
  }

  private montarCelulas(ano: number, mes: number): CelulaAgenda[] {
    const primeiro = new Date(ano, mes - 1, 1);
    const inicioSemana = primeiro.getDay();
    const diasNoMes = new Date(ano, mes, 0).getDate();
    const hoje = this.hojeYmd();
    const celulas: CelulaAgenda[] = [];

    for (let i = 0; i < inicioSemana; i++) {
      celulas.push(this.celulaVazia());
    }
    for (let d = 1; d <= diasNoMes; d++) {
      const data = `${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dow = new Date(ano, mes - 1, d).getDay();
      const feriadoDesc = this.feriadosPorDia.has(data)
        ? this.feriadosPorDia.get(data) ?? null
        : null;
      const visitas = this.visitasPorDia.get(data) ?? [];
      const agendas = this.agendamentosPorDia.get(data) ?? [];
      celulas.push({
        data,
        diaNumero: d,
        foraMes: false,
        hoje: data === hoje,
        feriado: this.feriadosPorDia.has(data),
        feriadoDescricao: feriadoDesc,
        fimDeSemana: dow === 0 || (dow === 6 && !this.sabadoDiaUtil),
        quantidadeVisitas: visitas.length,
        quantidadeAgendamentos: agendas.length,
      });
    }
    while (celulas.length % 7 !== 0) {
      celulas.push(this.celulaVazia());
    }
    return celulas;
  }

  private celulaVazia(): CelulaAgenda {
    return {
      data: null,
      diaNumero: null,
      foraMes: true,
      hoje: false,
      feriado: false,
      feriadoDescricao: null,
      fimDeSemana: false,
      quantidadeVisitas: 0,
      quantidadeAgendamentos: 0,
    };
  }

  private limparGrade(): void {
    this.celulas = [];
    this.feriadosPorDia.clear();
    this.visitasPorDia.clear();
    this.agendamentosPorDia.clear();
    this.diaSelecionado = null;
    this.listaDia = [];
    this.listaAgendamentosDia = [];
  }

  private competenciaAtual(): string {
    const agora = new Date(
      new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }),
    );
    return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}`;
  }

  private hojeYmd(): string {
    const agora = new Date(
      new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }),
    );
    return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}`;
  }
}
