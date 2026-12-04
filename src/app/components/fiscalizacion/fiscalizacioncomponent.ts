import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  Inject,
  Input,
  OnChanges,
  OnDestroy,
  PLATFORM_ID,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DashboardMetricas, EstadoIncidente, Incidente } from '../../models/incidente.model';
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
 * Módulo 2: Panel de Fiscalización (Centro de Monitoreo - Vista Desktop).
 * Controlador modular Angular + Bootstrap 5 para métricas KPI, mapa Leaflet y bandeja de incidentes.
 */
@Component({
  selector: 'app-fiscalizacion',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section
      id="view-dashboard"
      class="module-section"
      [class.active-view]="isActive"
      aria-labelledby="heading-dashboard"
    >
      <div class="dashboard-container container-fluid px-0">
        <!-- Barra Superior de Control de Fiscalización -->
        <div class="dashboard-header-bar d-flex align-items-center justify-content-between flex-wrap gap-3">
          <div>
            <h1 id="heading-dashboard" class="dash-title">Centro de Fiscalización Ambiental</h1>
            <p class="dash-subtitle">
              Monitoreo y respuesta táctica ante vertederos ilegales en Huancayo Metropolitano.
            </p>
          </div>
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

        <!-- Tarjetas de Métricas (KPIs con Bootstrap grid + card) -->
        <div class="kpi-grid" role="region" aria-label="Indicadores Clave de Desempeño">
          <!-- KPI 1: Total Alertas -->
          <div class="kpi-card card kpi-total">
            <div class="kpi-header">
              <span class="kpi-label">Total de Alertas</span>
              <div class="kpi-icon-badge" aria-hidden="true">📊</div>
            </div>
            <span id="kpi-total-val" class="kpi-value">{{ metricas.totalAlertas }}</span>
            <span class="kpi-meta">Reportes ciudadanos acumulados</span>
          </div>

          <!-- KPI 2: Puntos Críticos -->
          <div class="kpi-card card kpi-critical">
            <div class="kpi-header">
              <span class="kpi-label">Puntos Críticos</span>
              <div class="kpi-icon-badge" aria-hidden="true">⚠️</div>
            </div>
            <span id="kpi-critical-val" class="kpi-value">{{ metricas.puntosCriticos }}</span>
            <span class="kpi-meta">Alta gravedad / Riesgo sanitario</span>
          </div>

          <!-- KPI 3: Alertas Atendidas -->
          <div class="kpi-card card kpi-resolved">
            <div class="kpi-header">
              <span class="kpi-label">Alertas Atendidas</span>
              <div class="kpi-icon-badge" aria-hidden="true">✅</div>
            </div>
            <span id="kpi-resolved-val" class="kpi-value">{{ metricas.alertasAtendidas }}</span>
            <span class="kpi-meta">Remediación y limpieza completada</span>
          </div>

          <!-- KPI 4: Tiempo Promedio de Respuesta -->
          <div class="kpi-card card kpi-time">
            <div class="kpi-header">
              <span class="kpi-label">Tiempo Promedio</span>
              <div class="kpi-icon-badge" aria-hidden="true">⏱️</div>
            </div>
            <span id="kpi-time-val" class="kpi-value">{{ metricas.tiempoPromedioRespuesta }}</span>
            <span class="kpi-meta">Objetivo municipal: &lt; 6.0 hrs</span>
          </div>
        </div>

        <!-- Grilla Principal Desktop: Mapa Topográfico + Bandeja de Incidentes -->
        <div class="desktop-main-grid">
          <!-- Columna Izquierda: Mapa Topográfico Metropolitano -->
          <div class="map-card-wrapper card" role="region" aria-labelledby="heading-map">
            <div class="card-title-group">
              <h2 id="heading-map" class="card-heading">Topografía Metropolitana e Incidentes</h2>
              <span class="code-badge badge">Huancayo • El Tambo • Chilca</span>
            </div>

            <!-- Contenedor del Mapa Leaflet -->
            <div
              #huancayoMapContainer
              id="huancayo-map"
              class="map-container-box"
              role="application"
              aria-label="Mapa interactivo con incidentes en Huancayo"
            ></div>

            <!-- Leyenda del Mapa -->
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

          <!-- Columna Derecha: Bandeja de Incidentes (Tabla Bootstrap) -->
          <div class="table-card-wrapper card" role="region" aria-labelledby="heading-table">
            <div class="card-title-group">
              <h2 id="heading-table" class="card-heading">Bandeja de Incidentes</h2>
            </div>

            <!-- Barra de Herramientas de la Tabla -->
            <div class="table-toolbar d-flex align-items-center justify-content-between flex-wrap gap-2">
              <div class="search-input-wrapper">
                <span class="search-icon" aria-hidden="true">🔍</span>
                <input
                  type="text"
                  id="search-incident-input"
                  name="searchQuery"
                  class="form-control search-input"
                  placeholder="Buscar por código, calle o distrito..."
                  aria-label="Buscar incidentes"
                  [(ngModel)]="searchQuery"
                  (ngModelChange)="aplicarFiltros()"
                />
              </div>

              <select
                id="filter-status-select"
                name="filterStatus"
                class="form-select filter-select w-auto"
                aria-label="Filtrar por estado"
                [(ngModel)]="filterStatus"
                (ngModelChange)="aplicarFiltros()"
              >
                <option value="Todos">Todos los Estados</option>
                <option value="Pendiente">Pendiente</option>
                <option value="En proceso">En proceso</option>
                <option value="Resuelto">Resuelto</option>
              </select>
            </div>

            <!-- Tabla de Datos Accesible -->
            <div class="table-responsive">
              <table
                class="table table-hover align-middle incident-table mb-0"
                aria-label="Lista de incidentes ambientales recibidos"
              >
                <thead>
                  <tr>
                    <th scope="col">ID / Código</th>
                    <th scope="col">Ubicación</th>
                    <th scope="col">Tipo de Residuo</th>
                    <th scope="col">Estado</th>
                    <th scope="col">Acción</th>
                  </tr>
                </thead>
                <tbody id="incident-table-body">
                  @if (isLoading && allIncidents.length === 0) {
                    <tr>
                      <td colspan="5" class="text-center py-4">Cargando reportes desde la API...</td>
                    </tr>
                  } @else if (filteredIncidents.length === 0) {
                    <tr>
                      <td colspan="5" class="text-center py-4" style="color: var(--eco-slate-500);">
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
      <div class="modal-dialog modal-dialog-centered">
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
            @if (selectedIncidentForAction?.evidenciaUrl) {
              <img
                id="modal-action-img"
                class="modal-preview-img img-fluid"
                [src]="selectedIncidentForAction?.evidenciaUrl"
                alt="Evidencia fotográfica del vertedero"
              />
            }

            <div>
              <strong style="font-size: 0.85rem; color: var(--eco-slate-500); display: block;">
                Ubicación:
              </strong>
              <span id="modal-action-address" style="font-weight: 600; color: var(--eco-slate-900);">
                {{ selectedIncidentForAction?.direccionReferencia }} ({{ selectedIncidentForAction?.distrito }})
              </span>
            </div>

            <div>
              <strong style="font-size: 0.85rem; color: var(--eco-slate-500); display: block;">
                Detalles del Ciudadano:
              </strong>
              <p
                id="modal-action-details"
                class="mb-0 mt-1"
                style="font-size: 0.9rem; color: var(--eco-slate-700); background: var(--eco-slate-100); padding: 0.6rem 0.85rem; border-radius: var(--radius-sm);"
              >
                {{ selectedIncidentForAction?.detalles }}
              </p>
            </div>

            <div class="form-group mb-2">
              <label class="form-label" for="select-new-status">Actualizar Estado:</label>
              <select
                id="select-new-status"
                name="nuevoEstado"
                class="form-select select-input"
                [(ngModel)]="nuevoEstado"
              >
                <option value="Pendiente">Pendiente (En espera de inspección)</option>
                <option value="En proceso">En proceso (Brigada y volquete asignados)</option>
                <option value="Resuelto">Resuelto (Remediación y limpieza efectuada)</option>
              </select>
            </div>

            <div class="form-group mb-0">
              <label class="form-label" for="input-action-notes">Observaciones del Fiscalizador:</label>
              <textarea
                id="input-action-notes"
                name="observaciones"
                class="form-control textarea-input"
                rows="2"
                placeholder="Ingresar acta de inspección, empresa responsable o destino de residuos..."
                [(ngModel)]="observacionesFiscalizacion"
              ></textarea>
            </div>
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
export class FiscalizacionComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() isActive = false;
  @Input() refreshTrigger = 0;

  @ViewChild('huancayoMapContainer') mapContainerRef?: ElementRef<HTMLDivElement>;

  metricas: DashboardMetricas = {
    totalAlertas: 6,
    puntosCriticos: 2,
    alertasAtendidas: 2,
    tiempoPromedioRespuesta: '3.5 horas',
    alertasPendientes: 3,
    alertasEnProceso: 1,
  };

  allIncidents: Incidente[] = [];
  filteredIncidents: Incidente[] = [];
  searchQuery = '';
  filterStatus = 'Todos';

  isLoading = false;
  isRefreshing = false;
  isSavingStatus = false;

  selectedIncidentForAction: Incidente | null = null;
  nuevoEstado: EstadoIncidente = 'Pendiente';
  observacionesFiscalizacion = '';

  private readonly isBrowser: boolean;
  private leafletMap: LeafletMapLike | null = null;
  private incidentMarkers: unknown[] = [];

  constructor(
    private readonly api: EcolifeApiService,
    private readonly cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) platformId: object,
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser) return;
    this.initHuancayoMap();
    void this.cargarDatosDashboard();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.isBrowser) return;

    if (changes['isActive'] && this.isActive) {
      setTimeout(() => {
        this.leafletMap?.invalidateSize();
      }, 150);
    }

    if (changes['refreshTrigger'] && !changes['refreshTrigger'].firstChange) {
      void this.cargarDatosDashboard();
    }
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
    try {
      const [metricas, incidentes] = await Promise.all([
        this.api.obtenerMetricas(),
        this.api.listarIncidentes(),
      ]);

      this.metricas = {
        ...metricas,
        totalAlertas: metricas.totalAlertas ?? 0,
        puntosCriticos: metricas.puntosCriticos ?? 0,
        alertasAtendidas: metricas.alertasAtendidas ?? 0,
        tiempoPromedioRespuesta: metricas.tiempoPromedioRespuesta ?? '3.5 horas',
      };
      this.allIncidents = incidentes;
      this.aplicarFiltros();
      this.renderMapMarkers(this.allIncidents);
    } catch (err) {
      console.error('Error cargando datos del dashboard:', err);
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

  aplicarFiltros(): void {
    const query = this.searchQuery.toLowerCase().trim();
    const status = this.filterStatus || 'Todos';

    this.filteredIncidents = this.allIncidents.filter((inc) => {
      const coincideEstado = status === 'Todos' || inc.estado === status;
      const coincideTexto =
        !query ||
        inc.codigoAlerta.toLowerCase().includes(query) ||
        inc.direccionReferencia.toLowerCase().includes(query) ||
        inc.distrito.toLowerCase().includes(query) ||
        inc.tipoResiduo.toLowerCase().includes(query);

      return coincideEstado && coincideTexto;
    });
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
            transition: transform 0.2s ease;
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

  abrirModalAccion(inc: Incidente): void {
    this.selectedIncidentForAction = inc;
    this.nuevoEstado = (inc.estado as EstadoIncidente) || 'Pendiente';
    this.observacionesFiscalizacion = inc.observacionesFiscalizacion || '';
  }

  cerrarModalAccion(): void {
    this.selectedIncidentForAction = null;
  }

  onModalOverlayClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.cerrarModalAccion();
    }
  }

  async guardarEstado(): Promise<void> {
    if (!this.selectedIncidentForAction) return;

    this.isSavingStatus = true;
    try {
      await this.api.actualizarEstado(this.selectedIncidentForAction.id, {
        estado: this.nuevoEstado,
        observacionesFiscalizacion: this.observacionesFiscalizacion.trim(),
      });
      this.cerrarModalAccion();
      await this.cargarDatosDashboard();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (this.isBrowser) {
        alert(`Error al actualizar estado: ${msg}`);
      }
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
