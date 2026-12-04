import { CommonModule, DatePipe, isPlatformBrowser } from '@angular/common';
import { ChangeDetectorRef, Component, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IncidenteSeguimientoDetalle } from '../../models/incidente.model';
import { EcolifeApiService } from '../../services/ecolife-api.service';

/**
 * Módulo de Seguimiento Ciudadano (consulta por código ECO-HYO-XXXX).
 * Muestra el estado actual y el historial completo de fiscalización (SeguimientoIncidente).
 */
@Component({
  selector: 'app-seguimiento',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, DatePipe],
  template: `
    <section id="view-seguimiento" class="module-section active-view" aria-labelledby="heading-seguimiento">
      <div class="container py-2" style="max-width: 820px;">
        <div class="citizen-hero-card card border-0 mb-4">
          <div class="card-body p-0">
            <h1 id="heading-seguimiento" class="citizen-hero-title">Seguimiento de Alerta Verde</h1>
            <p class="citizen-hero-desc">
              Ingresa tu código de reporte (ej. <strong>ECO-HYO-1001</strong>) para consultar en tiempo real el avance de remediación e historial de fiscalización.
            </p>
          </div>
        </div>

        <div class="card border-0 shadow-sm rounded-4 p-3 p-md-4 mb-4" style="border: 1.5px solid rgba(16, 185, 129, 0.22) !important;">
          <form class="row g-2 align-items-start" novalidate (ngSubmit)="buscarPorCodigo()">
            <div class="col-12 col-sm-8 col-md-9">
              <label for="tracking-code-input" class="form-label mb-1">Código de Seguimiento</label>
              <input
                type="text"
                id="tracking-code-input"
                name="codigoAlerta"
                class="form-control input-text text-uppercase"
                [class.is-invalid]="!!codeValidationError"
                placeholder="Ej: ECO-HYO-1001"
                maxlength="20"
                [(ngModel)]="codigoInput"
                (ngModelChange)="codeValidationError = null"
              />
              @if (codeValidationError) {
                <div class="invalid-feedback d-block">{{ codeValidationError }}</div>
              }
            </div>
            <div class="col-12 col-sm-4 col-md-3 d-grid" style="margin-top: 2rem;">
              <button
                type="submit"
                id="btn-search-tracking"
                class="btn btn-primary"
                style="min-height: 48px;"
                [disabled]="isSearching"
              >
                {{ isSearching ? 'Buscando...' : '🔍 Consultar' }}
              </button>
            </div>
          </form>

          <div class="d-flex flex-wrap align-items-center gap-2 mt-3">
            <span class="small text-muted fw-semibold">Ejemplos rápidos:</span>
            @for (sample of sampleCodes; track sample) {
              <button
                type="button"
                class="btn btn-sm btn-outline-success rounded-pill"
                (click)="consultarEjemplo(sample)"
              >
                {{ sample }}
              </button>
            }
          </div>
        </div>

        @if (errorMessage) {
          <div class="alert alert-danger rounded-4 d-flex align-items-center justify-content-between" role="alert">
            <span>⚠️ {{ errorMessage }}</span>
            <a routerLink="/ciudadano" class="btn btn-sm btn-outline-danger ms-2">Crear Nuevo Reporte</a>
          </div>
        }

        @if (resultado) {
          <div class="card border-0 shadow-sm rounded-4 overflow-hidden mb-4" style="border: 1.5px solid var(--eco-slate-200) !important;">
            <div class="card-header bg-white border-bottom py-3 px-4 d-flex flex-wrap align-items-center justify-content-between gap-2">
              <div class="d-flex align-items-center gap-2 flex-wrap">
                <span class="code-badge badge fs-6">{{ resultado.incidente.codigoAlerta }}</span>
                <span class="badge rounded-pill" [ngClass]="getGravityBadgeClass(resultado.incidente.gravedad)">
                  Gravedad: {{ resultado.incidente.gravedad }}
                </span>
              </div>
              <span class="status-pill badge rounded-pill" [ngClass]="getStatusClass(resultado.incidente.estado)">
                ● {{ resultado.incidente.estado }}
              </span>
            </div>

            <div class="card-body p-4">
              <div class="row g-4">
                <div class="col-12 col-md-7">
                  <h2 class="h5 fw-bold text-dark mb-2">{{ resultado.incidente.tipoResiduo }}</h2>
                  <p class="text-muted small mb-2">
                    📍 <strong>{{ resultado.incidente.direccionReferencia }}</strong> — {{ resultado.incidente.distrito }}
                  </p>
                  <p class="bg-light p-3 rounded-3 small mb-3">
                    {{ resultado.incidente.detalles }}
                  </p>

                  <div class="row g-2 small text-secondary">
                    <div class="col-6">
                      <strong>Fecha registro:</strong><br />
                      {{ resultado.incidente.fechaRegistro | date: 'dd/MM/yyyy HH:mm' }}
                    </div>
                    <div class="col-6">
                      <strong>Atención / Cierre:</strong><br />
                      {{ resultado.incidente.fechaAtencion ? (resultado.incidente.fechaAtencion | date: 'dd/MM/yyyy HH:mm') : 'Pendiente' }}
                    </div>
                    @if (resultado.incidente.observacionesFiscalizacion) {
                      <div class="col-12 mt-2">
                        <div class="alert alert-success py-2 px-3 mb-0 small">
                          <strong>Observación de Fiscalización:</strong>
                          {{ resultado.incidente.observacionesFiscalizacion }}
                        </div>
                      </div>
                    }
                  </div>
                </div>

                <div class="col-12 col-md-5">
                  @if (resultado.incidente.evidenciaUrl) {
                    <img
                      [src]="resultado.incidente.evidenciaUrl"
                      alt="Evidencia del incidente"
                      class="img-fluid rounded-3 border w-100"
                      style="max-height: 220px; object-fit: cover;"
                    />
                  }
                </div>
              </div>

              <hr class="my-4" />

              <h3 class="h6 fw-bold text-dark mb-3">Trazabilidad e Historial de Seguimiento</h3>
              @if (resultado.historial.length === 0) {
                <p class="text-muted small mb-0">Sin movimientos registrados aún.</p>
              } @else {
                <ul class="list-group list-group-flush">
                  @for (item of resultado.historial; track item.idSeguimiento) {
                    <li class="list-group-item px-0 py-3">
                      <div class="d-flex justify-content-between align-items-start flex-wrap gap-2">
                        <div>
                          <span class="badge bg-success-subtle text-success-emphasis border border-success-subtle me-2">
                            {{ item.estadoAnterior ? item.estadoAnterior + ' → ' + item.estadoNuevo : item.estadoNuevo }}
                          </span>
                          @if (item.usuarioEmail) {
                            <span class="small text-muted">por {{ item.usuarioEmail }}</span>
                          }
                          @if (item.observaciones) {
                            <p class="mb-0 mt-1 small text-dark">{{ item.observaciones }}</p>
                          }
                        </div>
                        <span class="small text-muted">
                          {{ item.fechaCambio | date: 'dd/MM/yyyy HH:mm' }}
                        </span>
                      </div>
                    </li>
                  }
                </ul>
              }
            </div>
          </div>
        }
      </div>
    </section>
  `,
})
export class SeguimientoComponent implements OnInit {
  readonly sampleCodes = ['ECO-HYO-1001', 'ECO-HYO-1003', 'ECO-HYO-1004'];

  codigoInput = '';
  isSearching = false;
  codeValidationError: string | null = null;
  errorMessage: string | null = null;
  resultado: IncidenteSeguimientoDetalle | null = null;

  private readonly isBrowser: boolean;

  constructor(
    private readonly api: EcolifeApiService,
    private readonly route: ActivatedRoute,
    private readonly cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) platformId: object,
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    if (!this.isBrowser) return;
    this.route.queryParams.subscribe((params) => {
      const code = params['codigo'];
      if (typeof code === 'string' && code.trim()) {
        this.codigoInput = code.trim().toUpperCase();
        void this.buscarPorCodigo();
      }
    });
  }

  consultarEjemplo(codigo: string): void {
    this.codigoInput = codigo;
    this.codeValidationError = null;
    void this.buscarPorCodigo();
  }

  async buscarPorCodigo(): Promise<void> {
    const clean = this.codigoInput.trim().toUpperCase();
    if (!clean) {
      this.codeValidationError = 'Ingresa un código de seguimiento (ej. ECO-HYO-1001).';
      return;
    }
    if (!/^ECO-HYO-\d{3,6}$/.test(clean)) {
      this.codeValidationError = 'Formato esperado: ECO-HYO-XXXX (ej. ECO-HYO-1001).';
      return;
    }

    this.codeValidationError = null;
    this.errorMessage = null;
    this.isSearching = true;
    this.cdr.markForCheck();

    try {
      this.resultado = await this.api.consultarPorCodigo(clean);
    } catch (err) {
      this.resultado = null;
      this.errorMessage = err instanceof Error ? err.message : 'No se encontró el reporte.';
    } finally {
      this.isSearching = false;
      this.cdr.markForCheck();
    }
  }

  getStatusClass(estado: string): string {
    if (estado === 'En proceso') return 'status-process';
    if (estado === 'Resuelto') return 'status-resolved';
    return 'status-pending';
  }

  getGravityBadgeClass(gravedad: string): string {
    if (gravedad === 'Crítica') return 'bg-danger text-white';
    if (gravedad === 'Alta') return 'bg-warning text-dark';
    if (gravedad === 'Media') return 'bg-info-subtle text-info-emphasis';
    return 'bg-secondary-subtle text-secondary-emphasis';
  }
}
