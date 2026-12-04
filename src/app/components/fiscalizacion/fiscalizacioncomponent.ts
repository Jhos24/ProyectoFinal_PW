import { CommonModule, DatePipe, isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  Inject,
  OnDestroy,
  PLATFORM_ID,
  ViewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  DashboardMetricas,
  EstadoIncidente,
  Incidente,
  SeguimientoItem,
} from '../../models/incidente.model';
import { EcolifeApiService } from '../../services/ecolife-api.service';

interface LeafletMapLike {
  scrollWheelZoom: { enabled: () => boolean; enable: () => void; disable: () => void };
  removeLayer: (layer: unknown) => void;
  invalidateSize: () => void;
  remove: () => void;
}

interface LeafletGlobalLike {
  map: (el: HTMLElement, opts: Record<string, unknown>) => LeafletMapLike;
  tileLayer: (url: string, opts: Record<string, unknown>) => { addTo: (map: LeafletMapLike) => void };
  divIcon: (opts: Record<string, unknown>) => unknown;
  marker: (
    coords: [number, number],
    opts: Record<string, unknown>,
  ) => { bindPopup: (html: string) => void; addTo: (map: LeafletMapLike) => void };
}

/**
 * Módulo 2: Panel de Fiscalización (Centro de Monitoreo - Responsive Bootstrap 5).
 */
@Component({
  selector: 'app-fiscalizacion',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe],
  template: `
    <section id="view-dashboard" class="module-section active-view" aria-labelledby="heading-dashboard">
      <div class="dashboard-container container-fluid px-0">
        <!-- Barra Superior de Control de Fiscalización -->
        <div class="dashboard-header-bar d-flex align-items-center justify-content-between flex-wrap gap-3">
          <div>
            <h1 id="heading-dashboard" class="dash-title">Centro de Fiscalización Ambiental</h1>
            <p class="dash-subtitle">
              Monitoreo y respuesta táctica ante vertederos ilegales en Huancayo Metropolitano.
            </p>
          </div>
          <div class="d-flex align-items-center gap-2 flex-wrap">
            @if (!api.isAuthenticated()) {
              <button
                type="button"
                class="btn btn-outline-success"
                (click)="api.requestLoginModal()"
              >
                🔐 Iniciar Sesión Fiscalizador
              </button>
            }
            <button
              type="button"
              id="btn-refresh-dashboard"
              class="btn btn-secondary"
              [class.rotating]="isRefreshing"
              aria-label="Sincronizar datos con la API de FastAPI"
              (click)="onRefresh()"
            >
              <span aria-hidden="true">🔄</span> Sincronizar en Vivo
            </button>
          </div>
        </div>

        @if (dashboardError) {
          <div class="alert alert-danger rounded-4 mb-0" role="alert">
            ⚠️ {{ dashboardError }}
          </div>
        }

        <!-- Tarjetas de Métricas (KPIs con Bootstrap Grid Responsive) -->
        <div class="row g-3" role="region" aria-label="Indicadores Clave de Desempeño">
          <div class="col-12 col-sm-6 col-xl-3">
            <div class="kpi-card card kpi-total h-100">
              <div class="kpi-header">
                <span class="kpi-label">Total de Alertas</span>
                <div class="kpi-icon-badge" aria-hidden="true">📊</div>
              </div>
              <span id="kpi-total-val" class="kpi-value">{{ metricas.totalAlertas }}</span>
              <span class="kpi-meta">Reportes ciudadanos acumulados</span>
            </div>
          </div>

          <div class="col-12 col-sm-6 col-xl-3">
            <div class="kpi-card card kpi-critical h-100">
              <div class="kpi-header">
                <span class="kpi-label">Puntos Críticos</span>
                <div class="kpi-icon-badge" aria-hidden="true">⚠️</div>
              </div>
              <span id="kpi-critical-val" class="kpi-value">{{ metricas.puntosCriticos }}</span>
              <span class="kpi-meta">Alta gravedad / Riesgo sanitario</span>
            </div>
          </div>

          <div class="col-12 col-sm-6 col-xl-3">
            <div class="kpi-card card kpi-resolved h-100">
              <div class="kpi-header">
                <span class="kpi-label">Alertas Atendidas</span>
                <div class="kpi-icon-badge" aria-hidden="true">✅</div>
              </div>
              <span id="kpi-resolved-val" class="kpi-value">{{ metricas.alertasAtendidas }}</span>
              <span class="kpi-meta">Remediación y limpieza completada</span>
            </div>
          </div>

          <div class="col-12 col-sm-6 col-xl-3">
            <div class="kpi-card card kpi-time h-100">
              <div class="kpi-header">
                <span class="kpi-label">Tiempo Promedio</span>
                <div class="kpi-icon-badge" aria-hidden="true">⏱️</div>
              </div>
              <span id="kpi-time-val" class="kpi-value">{{ metricas.tiempoPromedioRespuesta }}</span>
              <span class="kpi-meta">Objetivo municipal: &lt; 6.0 hrs</span>
            </div>
          </div>
        </div>

        <!-- Grilla Principal Responsive: Mapa Topográfico + Bandeja de Incidentes -->
        <div class="row g-4 align-items-stretch">
          <!-- Columna Izquierda: Mapa Topográfico Metropolitano -->
          <div class="col-12 col-xl-5">
            <div class="map-card-wrapper card h-100" role="region" aria-labelledby="heading-map">
              <div class="card-title-group">
                <h2 id="heading-map" class="card-heading">Topografía Metropolitana e Incidentes</h2>
                <span class="code-badge badge">Huancayo • El Tambo • Chilca</span>
              </div>

              <div
                #huancayoMapContainer
                id="huancayo-map"
                class="map-container-box"
                role="application"
                aria-label="Mapa interactivo con incidentes en Huancayo"
              ></div>

              <div class="map-legend" aria-hidden="true">
                <div class="legend-item">
                  <span class="legend-dot dot-critical"></span>
                  <span>Crítico / Pendiente</span>
                </div>
                <div class="legend-item">
                  <span class="legend-dot dot-process"></span>
                  <span>En Proceso</span>
                </div>
                <div class="legend-item">
                  <span class="legend-dot dot-resolved"></span>
                  <span>Resuelto</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Columna Derecha: Bandeja de Incidentes -->
          <div class="col-12 col-xl-7">
            <div class="table-card-wrapper card h-100" role="region" aria-labelledby="heading-table">
              <div class="card-title-group">
                <h2 id="heading-table" class="card-heading">Bandeja de Incidentes</h2>
                <span class="badge bg-success-subtle text-success-emphasis rounded-pill">
                  {{ filteredIncidents.length }} mostrados
                </span>
              </div>

              <!-- Filtros Bootstrap Grid -->
              <div class="row g-2 mb-3">
                <div class="col-12 col-md-5">
                  <div class="search-input-wrapper w-100">
                    <span class="search-icon" aria-hidden="true">🔍</span>
                    <input
                      type="text"
                      id="search-incident-input"
                      name="searchQuery"
                      class="form-control search-input"
                      placeholder="Buscar código, calle..."
                      aria-label="Buscar incidentes"
                      [(ngModel)]="searchQuery"
                      (ngModelChange)="aplicarFiltrosLocales()"
                    />
                  </div>
                </div>

                <div class="col-12 col-sm-6 col-md-3">
                  <select
                    id="filter-status-select"
                    name="filterStatus"
                    class="form-select filter-select w-100"
                    aria-label="Filtrar por estado"
                    [(ngModel)]="filterStatus"
                    (ngModelChange)="cargarDatosDashboard()"
                  >
                    <option value="Todos">Todos los Estados</option>
                    <option value="Pendiente">Pendiente</option>
                    <option value="En proceso">En proceso</option>
                    <option value="Resuelto">Resuelto</option>
                  </select>
                </div>

                <div class="col-12 col-sm-6 col-md-4">
                  <select
                    id="filter-district-select"
                    name="filterDistrict"
                    class="form-select filter-select w-100"
                    aria-label="Filtrar por distrito"
                    [(ngModel)]="filterDistrict"
                    (ngModelChange)="cargarDatosDashboard()"
                  >
                    <option value="Todos">Todos los Distritos</option>
                    @for (dist of distritos; track dist) {
                      <option [value]="dist">{{ dist }}</option>
                    }
                  </select>
                </div>
              </div>

              <div class="table-responsive">
                <table
                  class="table table-hover align-middle incident-table mb-0"
                  aria-label="Lista de incidentes ambientales recibidos"
                >
                  <thead>
                    <tr>
                      <th scope="col">ID / Código</th>
                      <th scope="col">Ubicación</th>
                      <th scope="col">Residuo</th>
                      <th scope="col">Estado</th>
                      <th scope="col">Acción</th>
                    </tr>
                  </thead>
                  <tbody id="incident-table-body">
                    @if (isLoading && allIncidents.length === 0) {
                      <tr>
                        <td colspan="5" class="text-center py-4">Cargando reportes desde SQL Server...</td>
                      </tr>
                    } @else if (filteredIncidents.length === 0) {
                      <tr>
                        <td colspan="5" class="text-center py-4 text-muted">
                          No se encontraron reportes con los filtros aplicados.
                        </td>
                      </tr>
                    } @else {
                      @for (inc of filteredIncidents; track inc.id) {
                        <tr>
                          <td>
                            <span class="code-badge badge">{{ inc.codigoAlerta }}</span>
                          </td>
                          <td>
                            <div class="location-cell">
                              <span class="location-address">{{ inc.direccionReferencia }}</span>
                              <span class="location-district">📍 {{ inc.distrito }}</span>
                            </div>
                          </td>
                          <td>
                            <strong style="color: var(--eco-slate-900); font-size: 0.825rem;">
                              {{ inc.tipoResiduo }}
                            </strong>
                          </td>
                          <td>
                            <span class="status-pill badge rounded-pill" [ngClass]="getStatusClass(inc.estado)">
                              ● {{ inc.estado }}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              class="btn btn-action-table"
                              [attr.aria-label]="'Atender reporte ' + inc.codigoAlerta"
                              (click)="abrirModalAccion(inc)"
                            >
                              Atender / Detalle
                            </button>
                          </td>
                        </tr>
                      }
                    }
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- MODAL 2: GESTIÓN Y ACCIÓN DE FISCALIZADOR -->
    <div
      id="modal-action-incident"
      class="modal modal-overlay"
      [class.modal-active]="!!selectedIncidentForAction"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-action-title"
      (click)="onModalOverlayClick($event)"
    >
      <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content">
          <div class="modal-header">
            <div>
              <span id="modal-action-code" class="code-badge badge">
                {{ selectedIncidentForAction?.codigoAlerta }}
              </span>
              <h2 id="modal-action-title" class="modal-title mt-1">
                Gestión: {{ selectedIncidentForAction?.tipoResiduo }}
              </h2>
            </div>
            <button
              type="button"
              id="btn-close-action-modal"
              class="btn-close-modal"
              aria-label="Cerrar modal de gestión"
              (click)="cerrarModalAccion()"
            >
              &times;
            </button>
          </div>

          <div class="modal-body">
            @if (!api.isAuthenticated()) {
              <div class="alert alert-warning d-flex flex-wrap align-items-center justify-content-between gap-2 py-2 px-3 small">
                <span>🔒 Inicia sesión como <strong>Fiscalizador</strong> para guardar cambios de estado en SQL Server.</span>
                <button
                  type="button"
                  class="btn btn-sm btn-warning fw-bold"
                  (click)="api.requestLoginModal()"
                >
                  Iniciar Sesión
                </button>
              </div>
            }

            @if (selectedIncidentForAction?.evidenciaUrl) {
              <img
                id="modal-action-img"
                class="modal-preview-img img-fluid"
                [src]="selectedIncidentForAction?.evidenciaUrl"
                alt="Evidencia fotográfica del vertedero"
              />
            }

            <div class="row g-2 small">
              <div class="col-12 col-sm-8">
                <strong class="text-muted d-block">Ubicación:</strong>
                <span id="modal-action-address" class="fw-semibold text-dark">
                  {{ selectedIncidentForAction?.direccionReferencia }} ({{ selectedIncidentForAction?.distrito }})
                </span>
              </div>
              <div class="col-12 col-sm-4">
                <strong class="text-muted d-block">Gravedad:</strong>
                <span class="badge bg-secondary-subtle text-dark">
                  {{ selectedIncidentForAction?.gravedad }}
                </span>
              </div>
            </div>

            <div>
              <strong class="small text-muted d-block">Detalles del Ciudadano:</strong>
              <p
                id="modal-action-details"
                class="mb-0 mt-1 small text-dark bg-light p-2 rounded-3"
              >
                {{ selectedIncidentForAction?.detalles }}
              </p>
            </div>

            <div class="row g-3">
              <div class="col-12 col-md-5">
                <label class="form-label" for="select-new-status">Actualizar Estado:</label>
                <select
                  id="select-new-status"
                  name="nuevoEstado"
                  class="form-select select-input"
                  [(ngModel)]="nuevoEstado"
                  (ngModelChange)="modalError = null"
                >
                  <option value="Pendiente">Pendiente (En espera de inspección)</option>
                  <option value="En proceso">En proceso (Brigada y volquete asignados)</option>
                  <option value="Resuelto">Resuelto (Remediación y limpieza efectuada)</option>
                </select>
              </div>

              <div class="col-12 col-md-7">
                <label class="form-label" for="input-action-notes">
                  Observaciones del Fiscalizador:
                  @if (nuevoEstado === 'Resuelto') {
                    <span class="text-danger">*</span>
                  }
                </label>
                <textarea
                  id="input-action-notes"
                  name="observaciones"
                  class="form-control textarea-input"
                  [class.is-invalid]="!!notesError"
                  rows="2"
                  placeholder="Acta de inspección, empresa responsable o destino de residuos..."
                  [(ngModel)]="observacionesFiscalizacion"
                  (ngModelChange)="notesError = null; modalError = null"
                ></textarea>
                @if (notesError) {
                  <div class="invalid-feedback d-block">{{ notesError }}</div>
                }
              </div>
            </div>

            @if (modalError) {
              <div class="alert alert-danger py-2 px-3 mb-0 small" role="alert">
                ⚠️ {{ modalError }}
              </div>
            }

            @if (historialIncidente.length > 0) {
              <div class="border-top pt-3 mt-1">
                <strong class="small text-muted d-block mb-2">Historial de Seguimiento (3FN):</strong>
                <ul class="list-group list-group-flush small">
                  @for (h of historialIncidente; track h.idSeguimiento) {
                    <li class="list-group-item px-0 py-1 d-flex justify-content-between flex-wrap gap-1">
                      <span>
                        <strong>{{ h.estadoNuevo }}</strong>
                        @if (h.observaciones) { — {{ h.observaciones }} }
                      </span>
                      <span class="text-muted">{{ h.fechaCambio | date: 'dd/MM HH:mm' }}</span>
                    </li>
                  }
                </ul>
              </div>
            }
          </div>

          <div class="modal-footer">
            <button
              type="button"
              id="btn-cancel-action-modal"
              class="btn btn-secondary"
              (click)="cerrarModalAccion()"
            >
              Cancelar
            </button>
            <button
              type="button"
              id="btn-save-status"
              class="btn btn-primary"
              [disabled]="isSavingStatus"
              (click)="guardarEstado()"
            >
              {{ isSavingStatus ? 'Guardando...' : 'Actualizar Estado' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class FiscalizacionComponent implements AfterViewInit, OnDestroy {
  @ViewChild('huancayoMapContainer') mapContainerRef?: ElementRef<HTMLDivElement>;

  readonly distritos = [
    'Huancayo Centro',
    'El Tambo',
    'Chilca',
    'Pilcomayo',
    'San Agustín de Cajas',
    'Huancán',
  ];

  metricas: DashboardMetricas = {
    totalAlertas: 0,
    puntosCriticos: 0,
    alertasAtendidas: 0,
    tiempoPromedioRespuesta: '0.0 horas',
    alertasPendientes: 0,
    alertasEnProceso: 0,
  };

  allIncidents: Incidente[] = [];
  filteredIncidents: Incidente[] = [];
  searchQuery = '';
  filterStatus = 'Todos';
  filterDistrict = 'Todos';

  isLoading = false;
  isRefreshing = false;
  isSavingStatus = false;
  dashboardError: string | null = null;

  selectedIncidentForAction: Incidente | null = null;
  historialIncidente: SeguimientoItem[] = [];
  nuevoEstado: EstadoIncidente = 'Pendiente';
  observacionesFiscalizacion = '';
  notesError: string | null = null;
  modalError: string | null = null;

  private readonly isBrowser: boolean;
  private leafletMap: LeafletMapLike | null = null;
  private incidentMarkers: unknown[] = [];

  constructor(
    readonly api: EcolifeApiService,
    private readonly cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) platformId: object,
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser) return;
    this.initHuancayoMap();
    setTimeout(() => {
      this.leafletMap?.invalidateSize();
    }, 150);
    void this.cargarDatosDashboard();
  }

  ngOnDestroy(): void {
    if (this.leafletMap) {
      this.leafletMap.remove();
      this.leafletMap = null;
    }
  }

  private getLeaflet(): LeafletGlobalLike | undefined {
    if (!this.isBrowser) return undefined;
    return (window as unknown as { L?: LeafletGlobalLike }).L;
  }

  private initHuancayoMap(): void {
    const mapElement = this.mapContainerRef?.nativeElement;
    const L = this.getLeaflet();
    if (!mapElement || !L || this.leafletMap) return;

    const huancayoCenter: [number, number] = [-12.0653, -75.2049];
    this.leafletMap = L.map(mapElement, {
      center: huancayoCenter,
      zoom: 13,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    mapElement.addEventListener('click', () => {
      if (this.leafletMap && !this.leafletMap.scrollWheelZoom.enabled()) {
        this.leafletMap.scrollWheelZoom.enable();
      }
    });

    mapElement.addEventListener('mouseleave', () => {
      if (this.leafletMap && this.leafletMap.scrollWheelZoom.enabled()) {
        this.leafletMap.scrollWheelZoom.disable();
      }
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 19,
    }).addTo(this.leafletMap);
  }

  async cargarDatosDashboard(): Promise<void> {
    this.isLoading = true;
    this.dashboardError = null;
    try {
      const [metricas, incidentes] = await Promise.all([
        this.api.obtenerMetricas(),
        this.api.listarIncidentes({
          estado: this.filterStatus,
          distrito: this.filterDistrict,
        }),
      ]);

      this.metricas = metricas;
      this.allIncidents = incidentes;
      this.aplicarFiltrosLocales();
      this.renderMapMarkers(this.filteredIncidents);
    } catch (err) {
      this.dashboardError = err instanceof Error ? err.message : 'Error cargando monitoreo.';
    } finally {
      this.isLoading = false;
      this.cdr.markForCheck();
    }
  }

  onRefresh(): void {
    this.isRefreshing = true;
    void this.cargarDatosDashboard().finally(() => {
      setTimeout(() => {
        this.isRefreshing = false;
        this.cdr.markForCheck();
      }, 600);
    });
  }

  aplicarFiltrosLocales(): void {
    const query = this.searchQuery.toLowerCase().trim();
    this.filteredIncidents = this.allIncidents.filter((inc) => {
      return (
        !query ||
        inc.codigoAlerta.toLowerCase().includes(query) ||
        inc.direccionReferencia.toLowerCase().includes(query) ||
        inc.distrito.toLowerCase().includes(query) ||
        inc.tipoResiduo.toLowerCase().includes(query)
      );
    });
    this.renderMapMarkers(this.filteredIncidents);
  }

  getStatusClass(estado: string): string {
    if (estado === 'En proceso') return 'status-process';
    if (estado === 'Resuelto') return 'status-resolved';
    return 'status-pending';
  }

  private renderMapMarkers(incidentes: Incidente[]): void {
    const L = this.getLeaflet();
    if (!this.leafletMap || !L) return;

    const map = this.leafletMap;
    this.incidentMarkers.forEach((m) => map.removeLayer(m));
    this.incidentMarkers = [];

    incidentes.forEach((inc) => {
      let colorHex = '#F59E0B';
      if (inc.estado === 'Resuelto') {
        colorHex = '#10B981';
      } else if (inc.estado === 'En proceso') {
        colorHex = '#3B82F6';
      } else if (inc.gravedad === 'Crítica' || inc.gravedad === 'Alta') {
        colorHex = '#EF4444';
      }

      const customIcon = L.divIcon({
        className: 'custom-eco-marker',
        html: `
          <div style="
            width: 32px;
            height: 32px;
            background: ${colorHex};
            border: 2.5px solid #ffffff;
            border-radius: 50%;
            box-shadow: 0 4px 12px ${colorHex}88, 0 0 0 3px ${colorHex}33;
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-size: 14px;
            font-weight: 800;
          ">
            ${inc.gravedad === 'Crítica' ? '⚠️' : '📍'}
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        popupAnchor: [0, -16],
      });

      const marker = L.marker([inc.latitud, inc.longitud], { icon: customIcon });
      const popupHtml = `
        <div style="font-family: 'Plus Jakarta Sans', sans-serif; min-width: 210px; max-width: 270px; padding: 4px;">
          <span style="font-family: monospace; font-weight: 800; color: #064E3B; font-size: 12px; background: #ECFDF5; padding: 2px 6px; border-radius: 4px; border: 1px solid #A7F3D0;">${this.escaparHtml(inc.codigoAlerta)}</span>
          <h4 style="font-size: 14px; font-weight: 800; margin: 6px 0 3px; color: #0F172A;">${this.escaparHtml(inc.tipoResiduo)}</h4>
          <p style="font-size: 12px; color: #64748B; margin-bottom: 8px;">📍 ${this.escaparHtml(inc.direccionReferencia)} (${this.escaparHtml(inc.distrito)})</p>
          <span style="display: inline-block; padding: 3px 10px; border-radius: 9999px; font-size: 11px; font-weight: 800; background: ${colorHex}22; color: ${colorHex}; border: 1px solid ${colorHex}55;">
            ● ${this.escaparHtml(inc.estado)} • Gravedad ${this.escaparHtml(inc.gravedad)}
          </span>
        </div>
      `;

      marker.bindPopup(popupHtml);
      marker.addTo(map);
      this.incidentMarkers.push(marker);
    });
  }

  async abrirModalAccion(inc: Incidente): Promise<void> {
    this.selectedIncidentForAction = inc;
    this.nuevoEstado = (inc.estado as EstadoIncidente) || 'Pendiente';
    this.observacionesFiscalizacion = inc.observacionesFiscalizacion || '';
    this.notesError = null;
    this.modalError = null;
    this.historialIncidente = [];

    try {
      this.historialIncidente = await this.api.obtenerHistorial(inc.id);
      this.cdr.markForCheck();
    } catch {
      // Historial opcional si falla lectura puntual
    }
  }

  cerrarModalAccion(): void {
    this.selectedIncidentForAction = null;
    this.historialIncidente = [];
  }

  onModalOverlayClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.cerrarModalAccion();
    }
  }

  async guardarEstado(): Promise<void> {
    if (!this.selectedIncidentForAction) return;

    if (!this.api.isAuthenticated()) {
      this.modalError = 'Debes iniciar sesión como Fiscalizador para actualizar el estado.';
      this.api.requestLoginModal();
      return;
    }

    const obs = this.observacionesFiscalizacion.trim();
    if (this.nuevoEstado === 'Resuelto' && obs.length < 5) {
      this.notesError = 'Para marcar como Resuelto, describe la remediación (mín. 5 caracteres).';
      return;
    }

    this.isSavingStatus = true;
    this.modalError = null;
    try {
      await this.api.actualizarEstado(this.selectedIncidentForAction.id, {
        estado: this.nuevoEstado,
        observacionesFiscalizacion: obs,
      });
      this.cerrarModalAccion();
      await this.cargarDatosDashboard();
    } catch (err) {
      this.modalError = err instanceof Error ? err.message : String(err);
    } finally {
      this.isSavingStatus = false;
      this.cdr.markForCheck();
    }
  }

  private escaparHtml(texto: string): string {
    return String(texto)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
}
