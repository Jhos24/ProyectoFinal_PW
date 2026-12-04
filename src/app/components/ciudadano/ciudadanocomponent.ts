import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ChangeDetectorRef, Component, EventEmitter, Inject, Input, Output, PLATFORM_ID } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Incidente, IncidenteCreatePayload } from '../../models/incidente.model';
import { EcolifeApiService } from '../../services/ecolife-api.service';

interface WasteOption {
  value: string;
  icon: string;
  label: string;
}

/**
 * Módulo 1: Vista Ciudadano (Mobile-First).
 * Refactorizado en componente modular Angular + Bootstrap 5.
 */
@Component({
  selector: 'app-ciudadano',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section
      id="view-citizen"
      class="module-section"
      [class.active-view]="isActive"
      aria-labelledby="heading-citizen"
    >
      <div class="citizen-container container px-0">
        <!-- Hero Card Cívico (Bootstrap card) -->
        <div class="citizen-hero-card card border-0">
          <div class="card-body p-0">
            <h1 id="heading-citizen" class="citizen-hero-title">Reporte de Alerta Verde</h1>
            <p class="citizen-hero-desc">
              Geolocaliza focos de basura acumulada, vertederos clandestinos o escombros en Huancayo.
              Tu reporte activa la brigada municipal de remediación inmediata.
            </p>
          </div>
        </div>

        <!-- Formulario Alerta Verde (Bootstrap card + form controls) -->
        <form
          id="form-green-alert"
          class="alert-form-card card"
          novalidate
          aria-label="Formulario de reporte cívico de contaminación"
          (ngSubmit)="onSubmitReport()"
        >
          <!-- 1. Geolocalización (GPS) -->
          <div class="form-group mb-4">
            <label class="form-label" for="btn-capture-gps">1. Ubicación del Foco Contaminante (GPS)</label>
            <div class="gps-wrapper">
              <button
                type="button"
                id="btn-capture-gps"
                class="btn btn-gps"
                [class.gps-active]="gpsButtonState === 'success' || gpsButtonState === 'fallback'"
                [disabled]="gpsButtonState === 'loading'"
                aria-label="Capturar geolocalización actual vía GPS"
                (click)="capturarGps()"
              >
                @if (gpsButtonState === 'loading') {
                  <span>🛰️ Adquiriendo señal GPS...</span>
                } @else if (gpsButtonState === 'success') {
                  <span>✅ GPS Fijado con Éxito</span>
                } @else if (gpsButtonState === 'fallback') {
                  <span>📍 Ubicación Huancayo Asignada</span>
                } @else {
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <line x1="22" y1="12" x2="18" y2="12" />
                    <line x1="6" y1="12" x2="2" y2="12" />
                    <line x1="12" y1="6" x2="12" y2="2" />
                    <line x1="12" y1="22" x2="12" y2="18" />
                  </svg>
                  <span>Capturar mi Ubicación GPS</span>
                }
              </button>

              <div class="gps-info-box" aria-live="polite">
                <span>📍 Coordenadas:</span>
                <span id="gps-status-text" class="gps-coords-text badge">
                  {{ latitud }}, {{ longitud }}
                </span>
              </div>

              <input type="hidden" id="input-lat" name="latitude" [value]="latitud" />
              <input type="hidden" id="input-lng" name="longitude" [value]="longitud" />

              <div class="manual-location-inputs row g-2 mt-2 mx-0">
                <div class="col-12 col-sm-6 p-0 pe-sm-1">
                  <label for="input-district" class="form-help d-block mb-1">Distrito de Huancayo:</label>
                  <select
                    id="input-district"
                    name="distrito"
                    class="form-select select-input"
                    required
                    aria-label="Seleccionar distrito"
                    [(ngModel)]="distrito"
                  >
                    @for (dist of distritos; track dist) {
                      <option [value]="dist">{{ dist }}</option>
                    }
                  </select>
                </div>
                <div class="col-12 col-sm-6 p-0 ps-sm-1">
                  <label for="input-address" class="form-help d-block mb-1">Dirección o Referencia:</label>
                  <input
                    type="text"
                    id="input-address"
                    name="direccion"
                    class="form-control input-text"
                    placeholder="Ej. Av. Ferrocarril y Shullcas"
                    required
                    [(ngModel)]="direccion"
                  />
                </div>
              </div>
            </div>
          </div>

          <!-- 2. Selector de Tipo de Residuo Contaminante -->
          <div class="form-group mb-4">
            <fieldset class="border-0 m-0 p-0">
              <legend class="form-label">2. Tipo de Residuo Contaminante</legend>
              <div class="waste-grid" role="radiogroup" aria-label="Opciones de tipo de residuo">
                @for (option of wasteOptions; track option.value) {
                  <label
                    class="waste-card-option"
                    [class.waste-selected]="tipoResiduo === option.value"
                  >
                    <input
                      type="radio"
                      name="waste_type"
                      [value]="option.value"
                      [(ngModel)]="tipoResiduo"
                    />
                    <span class="waste-icon" aria-hidden="true">{{ option.icon }}</span>
                    <span class="waste-text">{{ option.label }}</span>
                  </label>
                }
              </div>
            </fieldset>
          </div>

          <!-- 3. Input para Evidencia Fotográfica -->
          <div class="form-group mb-4">
            <label class="form-label" for="input-photo">3. Evidencia Fotográfica (Foto del Foco)</label>

            @if (!fotoEvidenciaBase64) {
              <div
                id="photo-upload-zone"
                class="photo-upload-zone"
                [class.drag-active]="isDragOver"
                tabindex="0"
                role="button"
                aria-label="Subir fotografía de evidencia"
                (dragover)="onDragOver($event)"
                (dragleave)="onDragLeave()"
                (drop)="onDropFile($event)"
              >
                <input
                  type="file"
                  id="input-photo"
                  class="photo-input-hidden"
                  accept="image/*"
                  capture="environment"
                  aria-label="Tomar foto con cámara o seleccionar archivo"
                  (change)="onFileSelected($event)"
                />
                <div class="upload-icon" aria-hidden="true">📸</div>
                <p class="upload-title">Toca para tomar foto o seleccionar imagen</p>
                <p class="upload-subtitle">Formatos aceptados: JPG, PNG, WebP (Máx. 10MB)</p>
              </div>
            } @else {
              <div id="photo-preview" class="photo-preview-wrapper d-block" aria-live="polite">
                <img
                  id="photo-preview-img"
                  class="photo-preview-img img-fluid"
                  [src]="fotoEvidenciaBase64"
                  alt="Previsualización de la evidencia fotográfica capturada"
                />
                <button
                  type="button"
                  id="btn-remove-photo"
                  class="btn btn-remove-photo"
                  aria-label="Eliminar fotografía adjunta"
                  (click)="removePhoto()"
                >
                  &times;
                </button>
              </div>
            }
          </div>

          <!-- 4. Campo de Texto para Detalles Adicionales -->
          <div class="form-group mb-4">
            <label class="form-label" for="input-details">4. Detalles Adicionales del Incidente</label>
            <textarea
              id="input-details"
              name="detalles"
              class="form-control textarea-input"
              rows="3"
              maxlength="1500"
              placeholder="Describe la cantidad aproximada, riesgo de quema, si obstruye canales de agua o pasos peatonales..."
              required
              aria-describedby="char-count"
              [(ngModel)]="detalles"
            ></textarea>
            <div class="char-counter">
              <span id="char-count" aria-live="polite">{{ detalles.length }} / 1500</span>
            </div>
          </div>

          <!-- 5. Botón Principal de Enviar Reporte -->
          <button
            type="submit"
            id="btn-submit-report"
            class="btn btn-submit-report"
            [disabled]="isSubmitting"
          >
            @if (isSubmitting) {
              <span>⏳ Enviando Reporte a Fiscalización...</span>
            } @else {
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.5"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
              <span>Enviar Reporte Ambiental</span>
            }
          </button>
        </form>
      </div>
    </section>

    <!-- MODAL 1: CONFIRMACIÓN DE REPORTE AMBIENTAL (CIUDADANO) -->
    <div
      id="modal-report-success"
      class="modal modal-overlay"
      [class.modal-active]="showSuccessModal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="success-modal-title"
    >
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header">
            <h2 id="success-modal-title" class="modal-title">¡Reporte Ambiental Registrado!</h2>
            <button
              type="button"
              id="btn-close-success"
              class="btn-close-modal"
              aria-label="Cerrar ventana emergente"
              (click)="closeSuccessModal()"
            >
              &times;
            </button>
          </div>
          <div class="modal-body text-center">
            <div style="font-size: 3rem; margin-bottom: 0.5rem;" aria-hidden="true">🌱</div>
            <p class="fw-bold mb-1" style="font-size: 1.05rem; color: var(--eco-forest-900);">
              Gracias por tu compromiso cívico con Huancayo.
            </p>
            <p class="mb-3" style="font-size: 0.9rem; color: var(--eco-slate-700);">
              Tu alerta ha sido derivada inmediatamente a la brigada de fiscalización ambiental.
              Puedes realizar seguimiento con el código:
            </p>
            <div
              class="p-3 rounded-4 mb-3 text-center"
              style="background: linear-gradient(135deg, #ECFDF5 0%, #F0FDFA 100%); border: 2px dashed var(--eco-emerald-400); box-shadow: 0 4px 14px rgba(16, 185, 129, 0.15);"
            >
              <span
                style="font-size: 0.8rem; text-transform: uppercase; color: var(--eco-teal-500); display: block; font-weight: 800; letter-spacing: 0.05em;"
              >
                Código de Seguimiento
              </span>
              <span
                id="modal-report-code"
                style="font-family: monospace; font-size: 1.6rem; font-weight: 800; color: var(--eco-forest-900); display: block; margin: 6px 0;"
              >
                {{ trackingCode }}
              </span>
              <button
                type="button"
                id="btn-copy-code"
                class="btn btn-copy-code"
                aria-label="Copiar código al portapapeles"
                (click)="copyTrackingCode()"
              >
                @if (copiedCode) {
                  <span>✅ ¡Copiado con Éxito!</span>
                } @else {
                  <span>📋 Copiar Código</span>
                }
              </button>
            </div>
          </div>
          <div class="modal-footer justify-content-center">
            <button type="button" class="btn btn-primary" (click)="closeSuccessModal()">
              Entendido
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class CiudadanoComponent {
  @Input() isActive = true;
  @Output() reportCreated = new EventEmitter<Incidente>();

  readonly distritos: string[] = [
    'Huancayo Centro',
    'El Tambo',
    'Chilca',
    'Pilcomayo',
    'San Agustín de Cajas',
    'Huancán',
  ];

  readonly wasteOptions: WasteOption[] = [
    { value: 'Plásticos y Microplásticos', icon: '🛍️', label: 'Plásticos y Microplásticos' },
    { value: 'Escombros y Construcción', icon: '🧱', label: 'Escombros y Demolición' },
    { value: 'Orgánicos y Agrícolas', icon: '🍂', label: 'Orgánicos y Agrícolas' },
    {
      value: 'Residuos Peligrosos y Hospitalarios',
      icon: '☣️',
      label: 'Peligrosos y Hospitalarios',
    },
    { value: 'Basura Domiciliaria Voluminosa', icon: '🛋️', label: 'Domiciliaria Voluminosa' },
    { value: 'Neumáticos y Llantas', icon: '🛞', label: 'Neumáticos y Llantas' },
  ];

  latitud = -12.0653;
  longitud = -75.2049;
  distrito = 'Huancayo Centro';
  direccion = 'Av. Ferrocarril c/ Jr. Puno';
  tipoResiduo = 'Plásticos y Microplásticos';
  detalles =
    'Acumulación de botellas y bolsas plásticas obstruyendo la cuneta pluvial en la intersección.';
  fotoEvidenciaBase64: string | null = null;

  gpsButtonState: 'idle' | 'loading' | 'success' | 'fallback' = 'idle';
  isDragOver = false;
  isSubmitting = false;
  showSuccessModal = false;
  trackingCode = 'ECO-HYO-1001';
  copiedCode = false;

  private readonly isBrowser: boolean;

  constructor(
    private readonly api: EcolifeApiService,
    private readonly cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) platformId: object,
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  capturarGps(): void {
    if (!this.isBrowser) return;

    this.gpsButtonState = 'loading';

    if (!navigator.geolocation) {
      this.aplicarCoordenadas(-12.0653, -75.2049);
      this.gpsButtonState = 'fallback';
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.aplicarCoordenadas(pos.coords.latitude, pos.coords.longitude);
        this.gpsButtonState = 'success';
        this.cdr.markForCheck();
      },
      (err) => {
        console.warn('Acceso GPS no concedido o fuera de rango:', err.message);
        this.aplicarCoordenadas(-12.0653, -75.2049);
        this.gpsButtonState = 'fallback';
        this.cdr.markForCheck();
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  private aplicarCoordenadas(lat: number, lng: number): void {
    this.latitud = Number(lat.toFixed(5));
    this.longitud = Number(lng.toFixed(5));
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.procesarArchivoImagen(file);
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = true;
  }

  onDragLeave(): void {
    this.isDragOver = false;
  }

  onDropFile(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = false;
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      this.procesarArchivoImagen(file);
    }
  }

  private procesarArchivoImagen(file: File): void {
    if (!this.isBrowser) return;

    if (!file.type.startsWith('image/')) {
      alert('Por favor, selecciona un archivo de imagen válido (JPG, PNG, WebP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result;
      if (typeof result === 'string') {
        this.fotoEvidenciaBase64 = result;
        this.cdr.markForCheck();
      }
    };
    reader.readAsDataURL(file);
  }

  removePhoto(): void {
    this.fotoEvidenciaBase64 = null;
  }

  async onSubmitReport(): Promise<void> {
    if (!this.tipoResiduo) {
      if (this.isBrowser) alert('Por favor selecciona el tipo de residuo contaminante.');
      return;
    }

    const direccionLimpia = this.direccion.trim() || 'Av. Ferrocarril / Río Shullcas';
    const distritoLimpio = this.distrito || 'Huancayo Centro';
    const detallesLimpios = this.detalles.trim();

    if (!detallesLimpios || detallesLimpios.length < 5) {
      if (this.isBrowser) {
        alert('Por favor ingresa más detalles sobre el foco contaminante (mínimo 5 caracteres).');
      }
      return;
    }

    this.isSubmitting = true;

    const payload: IncidenteCreatePayload = {
      latitud: this.latitud,
      longitud: this.longitud,
      direccionReferencia: direccionLimpia,
      distrito: distritoLimpio,
      tipoResiduo: this.tipoResiduo,
      detalles: detallesLimpios,
      evidenciaUrl:
        this.fotoEvidenciaBase64 ||
        'https://images.unsplash.com/photo-1530587191325-3db32d826c18?auto=format&fit=crop&w=600&q=80',
    };

    try {
      const reporteCreado = await this.api.registrarIncidente(payload);
      this.trackingCode = reporteCreado.codigoAlerta || 'ECO-HYO-1099';
      this.showSuccessModal = true;

      // Reiniciar formulario preservando valores por defecto funcionales
      this.fotoEvidenciaBase64 = null;
      this.detalles = '';
      this.direccion = '';
      this.distrito = 'Huancayo Centro';
      this.tipoResiduo = 'Plásticos y Microplásticos';

      this.reportCreated.emit(reporteCreado);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (this.isBrowser) {
        alert(`Ocurrió un inconveniente al enviar tu reporte: ${msg}`);
      }
    } finally {
      this.isSubmitting = false;
      this.cdr.markForCheck();
    }
  }

  async copyTrackingCode(): Promise<void> {
    if (!this.isBrowser || !this.trackingCode) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(this.trackingCode);
      } else {
        const tempInput = document.createElement('input');
        tempInput.value = this.trackingCode;
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand('copy');
        document.body.removeChild(tempInput);
      }
      this.copiedCode = true;
      this.cdr.markForCheck();
      setTimeout(() => {
        this.copiedCode = false;
        this.cdr.markForCheck();
      }, 2200);
    } catch (err) {
      console.warn('Fallo al copiar código al portapapeles:', err);
    }
  }

  closeSuccessModal(): void {
    this.showSuccessModal = false;
  }
}
