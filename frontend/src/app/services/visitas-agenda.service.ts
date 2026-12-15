import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface VisitadorAgendaItem {
  usuarioId: string;
  nome: string;
  unidade: string | null;
  painelContrato: number | null;
  painelCodigo: number | null;
}

export interface AgendaAgendamentoItem {
  id: string;
  prescritorId: string;
  prescritorNome: string;
  crm: string;
  uf: string;
  data: string;
  hora: string | null;
  observacao: string | null;
}

export interface AgendaVisitaDiaItem {
  id: string;
  prescritorNome: string;
  crm: string;
  uf: string;
  tipoVisitaNome: string;
  status: string;
  dataHoraInicio: string;
  dataHoraFim: string | null;
}

export interface AgendaVisitasDia {
  data: string;
  quantidadeVisitas: number;
  quantidadeAgendamentos: number;
  visitas: AgendaVisitaDiaItem[];
  agendamentos: AgendaAgendamentoItem[];
}

export interface AgendaFeriadoDia {
  data: string;
  descricao: string | null;
}

export interface AgendaVisitasMes {
  ano: number;
  mes: number;
  unidade: string | null;
  sabadoDiaUtil: boolean;
  feriados: AgendaFeriadoDia[];
  dias: AgendaVisitasDia[];
}

export interface ChecarDataAgendamentoResultado {
  data: string;
  diaSemana: number;
  fimDeSemana: boolean;
  feriado: boolean;
  descricaoFeriado: string | null;
  sabadoDiaUtil: boolean;
  requerAviso: boolean;
  mensagemAviso: string | null;
}

export interface MedicoAgendaOpcao {
  id: string;
  nome: string;
  crm: string;
  uf: string;
  unidade: string;
}

export interface VisitaDetalhe {
  id: string;
  status: string;
  prescritorId: string;
  prescritorNome: string;
  crm: string;
  uf: string;
  tipoVisitaId: string;
  tipoVisitaNome: string;
  dataHoraInicio: string;
  dataHoraFim: string | null;
  descricao: string | null;
  pendencia: string | null;
  material: string | null;
  unidade: string;
  latitudeInicio: number;
  longitudeInicio: number;
}

export interface VisitaMidiaItem {
  id: string;
  tipo: 'imagem' | 'audio';
  nomeArquivo: string;
  mimeType: string;
  tamanho: number;
  duracaoMs: number | null;
}

export interface CriarAgendamentoVisitaPayload {
  prescritorId: string;
  data: string;
  hora: string;
  observacao?: string | null;
  visitadorId: string;
}

export interface AtualizarAgendamentoVisitaPayload {
  prescritorId?: string;
  data?: string;
  hora?: string | null;
  observacao?: string | null;
  visitadorId: string;
}

@Injectable({ providedIn: 'root' })
export class VisitasAgendaService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/visitas`;

  listarVisitadores(unidade?: string): Observable<VisitadorAgendaItem[]> {
    let params = new HttpParams();
    if (unidade?.trim()) {
      params = params.set('unidade', unidade.trim());
    }
    return this.http.get<VisitadorAgendaItem[]>(
      `${this.api}/agenda/visitadores`,
      { params },
    );
  }

  agendaMes(
    ano: number,
    mes: number,
    visitadorId: string,
  ): Observable<AgendaVisitasMes> {
    const params = new HttpParams()
      .set('ano', String(ano))
      .set('mes', String(mes))
      .set('visitadorId', visitadorId);
    return this.http.get<AgendaVisitasMes>(`${this.api}/agenda`, { params });
  }

  buscarMedicos(
    visitadorId: string,
    busca: string,
    filtroPainel: string = 'todos',
  ): Observable<MedicoAgendaOpcao[]> {
    let params = new HttpParams()
      .set('visitadorId', visitadorId)
      .set('busca', busca)
      .set('filtroPainel', filtroPainel);
    return this.http.get<MedicoAgendaOpcao[]>(`${this.api}/agenda/medicos`, {
      params,
    });
  }

  checarData(
    data: string,
    visitadorId: string,
  ): Observable<ChecarDataAgendamentoResultado> {
    const params = new HttpParams()
      .set('data', data)
      .set('visitadorId', visitadorId);
    return this.http.get<ChecarDataAgendamentoResultado>(
      `${this.api}/agendamentos/checar-data`,
      { params },
    );
  }

  criar(
    payload: CriarAgendamentoVisitaPayload,
  ): Observable<AgendaAgendamentoItem> {
    return this.http.post<AgendaAgendamentoItem>(
      `${this.api}/agendamentos`,
      payload,
    );
  }

  atualizar(
    id: string,
    payload: AtualizarAgendamentoVisitaPayload,
  ): Observable<AgendaAgendamentoItem> {
    return this.http.patch<AgendaAgendamentoItem>(
      `${this.api}/agendamentos/${id}`,
      payload,
    );
  }

  excluir(id: string, visitadorId: string): Observable<void> {
    const params = new HttpParams().set('visitadorId', visitadorId);
    return this.http.delete<void>(`${this.api}/agendamentos/${id}`, {
      params,
    });
  }

  obterVisita(id: string): Observable<VisitaDetalhe> {
    return this.http.get<VisitaDetalhe>(`${this.api}/${id}`);
  }

  listarMidias(visitaId: string): Observable<VisitaMidiaItem[]> {
    return this.http.get<VisitaMidiaItem[]>(`${this.api}/${visitaId}/midias`);
  }

  arquivoMidia(visitaId: string, midiaId: string): Observable<Blob> {
    return this.http.get(`${this.api}/${visitaId}/midias/${midiaId}/arquivo`, {
      responseType: 'blob',
    });
  }

  trocarMedicoVisita(
    visitaId: string,
    prescritorId: string,
  ): Observable<VisitaDetalhe> {
    return this.http.patch<VisitaDetalhe>(`${this.api}/${visitaId}`, {
      prescritorId,
    });
  }

  excluirVisita(visitaId: string): Observable<void> {
    return this.http.delete<void>(`${this.api}/${visitaId}`);
  }
}
