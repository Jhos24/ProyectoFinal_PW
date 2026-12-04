import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  HostListener,
  Inject,
  OnInit,
  PLATFORM_ID,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Persona } from '../../models/persona.model';
import { EcolifeApiService } from '../../services/ecolife-api.service';

/**
 * Módulo 3: Directorio y Gestión de Personas (CRUD Completo con Bootstrap 5).
 */
@Component({
  selector: 'app-personas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section id="view-personas" class="module-section active-view" aria-labelledby="heading-personas">
      <div class="personas-container container-fluid px-0">
        <!-- Barra Superior del Directorio de Personas -->
        <div class="dashboard-header-bar d-flex align-items-center justify-content-between flex-wrap gap-3">
          <div>
            <div class="d-flex align-items-center gap-2 mb-1">
              <span class="badge-role-pill badge rounded-pill">Padrón Institucional</span>
              <span class="code-badge badge">SQL Server 3FN • Tabla Persona</span>
            </div>
            <h1 id="heading-personas" class="dash-title">Directorio Cívico de Personas</h1>
            <p class="dash-subtitle">
              Padrón de ciudadanos y colaboradores vinculados al programa ambiental de Huancayo.
            </p>
          </div>
          <div class="d-flex gap-2 flex-wrap">
            <button
              type="button"
              id="btn-refresh-personas"
              class="btn btn-secondary"
              [class.rotating]="isRefreshing"
              aria-label="Recargar lista de personas"
              (click)="onRefresh()"
            >
              <span aria-hidden="true">🔄</span> Recargar Padrón
            </button>
            <button
              type="button"
              id="btn-new-persona"
              class="btn btn-primary"
              aria-label="Registrar nueva persona"
              (click)="abrirModalCrear()"
            >
              <span aria-hidden="true">➕</span> Nueva Persona
            </button>
          </div>
        </div>

        @if (feedbackMessage) {
          <div
            id="personas-feedback-banner"
            class="alert personas-feedback-banner mb-0"
            [ngClass]="feedbackType === 'success' ? 'feedback-success' : 'feedback-error'"
            role="status"
            aria-live="polite"
          >
            <div class="d-flex align-items-center gap-2">
              <span aria-hidden="true">{{ feedbackType === 'success' ? '✅' : '⚠️' }}</span>
              <span>{{ feedbackMessage }}</span>
            </div>
            <button
              type="button"
              class="btn-close-feedback"
              aria-label="Cerrar notificación"
              (click)="feedbackMessage = null"
            >
              &times;
            </button>
          </div>
        }

        <!-- Tarjetas de Métricas (KPIs de Personas con Bootstrap Grid) -->
        <div class="row g-3" role="region" aria-label="Estadísticas del Padrón de Personas">
          <div class="col-12 col-md-4">
            <div class="kpi-card card kpi-total h-100">
              <div class="kpi-header">
                <span class="kpi-label">Total Personas Registradas</span>
                <div class="kpi-icon-badge" aria-hidden="true">👥</div>
              </div>
              <span id="kpi-total-personas" class="kpi-value">{{ totalPersonasDisplay }}</span>
              <span class="kpi-meta">Almacenadas en Microsoft SQL Server</span>
            </div>
          </div>

          <div class="col-12 col-md-4">
            <div class="kpi-card card kpi-resolved h-100">
              <div class="kpi-header">
                <span class="kpi-label">Conexión Backend</span>
                <div class="kpi-icon-badge" aria-hidden="true">⚡</div>
              </div>
              <span class="kpi-value" style="font-size: 1.55rem; color: var(--eco-green-700);">
                FastAPI REST
              </span>
              <span class="kpi-meta">Endpoints /personas activos</span>
            </div>
          </div>

          <div class="col-12 col-md-4">
            <div class="kpi-card card kpi-time h-100">
              <div class="kpi-header">
                <span class="kpi-label">Validación de DNI</span>
                <div class="kpi-icon-badge" aria-hidden="true">🪪</div>
              </div>
              <span class="kpi-value" style="font-size: 1.55rem; color: var(--eco-teal-500);">
                8 Dígitos
              </span>
              <span class="kpi-meta">Estándar nacional RENIEC</span>
            </div>
          </div>
        </div>

        <!-- Tabla y Barra de Herramientas -->
        <div class="table-card-wrapper card" role="region" aria-labelledby="heading-personas-table">
          <div class="card-title-group mb-3">
            <h2 id="heading-personas-table" class="card-heading">Padrón de Personas</h2>
            <span class="code-badge badge">CRUD Habilitado</span>
          </div>

          <div class="row g-2 align-items-center mb-3">
            <div class="col-12 col-md-6">
              <div class="search-input-wrapper w-100">
                <span class="search-icon" aria-hidden="true">🔍</span>
                <input
                  type="text"
                  id="personas-search-input"
                  name="searchTerm"
                  class="form-control search-input"
                  placeholder="Buscar por DNI o nombre..."
                  aria-label="Buscar persona por DNI o nombre"
                  [(ngModel)]="searchTerm"
                  (ngModelChange)="filtrarPersonas($event)"
                  (keydown.enter)="$event.preventDefault(); ejecutarBusquedaDni(searchTerm.trim())"
                />
              </div>
            </div>
            <div class="col-12 col-md-6 d-flex gap-2 justify-content-md-end flex-wrap">
              <button
                type="button"
                id="btn-search-dni"
                class="btn btn-secondary py-2 px-3"
                title="Buscar en la API por DNI exacto"
                (click)="ejecutarBusquedaDni(searchTerm.trim())"
              >
                <span>Buscar DNI en API</span>
              </button>
              <button
                type="button"
                id="btn-reset-personas-search"
                class="btn btn-ghost py-2 px-3"
                title="Restablecer búsqueda"
                (click)="limpiarBusqueda()"
              >
                <span>Limpiar</span>
              </button>
            </div>
          </div>

          <div class="table-responsive">
            <table
              class="table table-hover align-middle incident-table personas-table mb-0"
              aria-label="Tabla de personas registradas"
            >
              <thead>
                <tr>
                  <th scope="col" style="width: 140px;">DNI</th>
                  <th scope="col">Nombre Completo</th>
                  <th scope="col" style="width: 180px;">Fecha de Nacimiento</th>
                  <th scope="col" style="width: 150px;">Edad Estimada</th>
                  <th scope="col" class="text-end" style="width: 190px;">Acciones</th>
                </tr>
              </thead>
              <tbody id="personas-table-body">
                @if (tableState === 'loading') {
                  <tr>
                    <td colspan="5" class="table-state-cell">
                      <div class="personas-spinner" aria-hidden="true"></div>
                      <span>{{ loadingMessage }}</span>
                    </td>
                  </tr>
                } @else if (tableState === 'error') {
                  <tr>
                    <td colspan="5" class="table-state-cell table-error-cell">
                      <span style="font-size: 1.8rem;" aria-hidden="true">⚠️</span>
                      <strong class="d-block mt-1" style="color: var(--status-critical-text);">
                        Error de Conexión con el Backend
                      </strong>
                      <p class="my-2 small text-muted">{{ tableErrorMessage }}</p>
                      <button
                        type="button"
                        id="btn-retry-personas"
                        class="btn btn-secondary btn-sm mt-1"
                        (click)="cargarPersonas()"
                      >
                        🔄 Reintentar
                      </button>
                    </td>
                  </tr>
                } @else if (tableState === 'not-found') {
                  <tr>
                    <td colspan="5" class="table-state-cell table-error-cell">
                      <span style="font-size: 2rem;" aria-hidden="true">🔍</span>
                      <strong class="d-block mt-1" style="color: var(--status-critical-text);">
                        Persona no encontrada
                      </strong>
                      <p class="my-2 small text-muted">{{ tableErrorMessage }}</p>
                      <button
                        type="button"
                        id="btn-show-all-personas"
                        class="btn btn-secondary btn-sm mt-1"
                        (click)="limpiarBusqueda()"
                      >
                        Ver Todas las Personas
                      </button>
                    </td>
                  </tr>
                } @else if (displayedPersonas.length === 0) {
                  <tr>
                    <td colspan="5" class="table-state-cell">
                      <span style="font-size: 2.2rem;" aria-hidden="true">👥</span>
                      <strong class="d-block mt-1">No se encontraron personas</strong>
                      <p class="mt-1 mb-0 small text-muted">
                        No hay registros que coincidan con la búsqueda o el padrón está vacío.
                      </p>
                    </td>
                  </tr>
                } @else {
                  @for (p of displayedPersonas; track p.dni) {
                    <tr [attr.data-dni]="p.dni">
                      <td>
                        <span class="code-badge code-dni badge" title="DNI del ciudadano">{{ p.dni }}</span>
                      </td>
                      <td>
                        <div class="persona-name-cell">
                          <strong class="persona-name">{{ p.nombre || '(Sin nombre)' }}</strong>
                          <span class="persona-role-hint">Ciudadano Registrado</span>
                        </div>
                      </td>
                      <td>
                        <span class="persona-date">{{ formatearFecha(getFechaRaw(p)) }}</span>
                      </td>
                      <td>
                        <span class="age-pill badge rounded-pill">
                          {{ getEdadLabel(getFechaRaw(p)) }}
                        </span>
                      </td>
                      <td class="text-end">
                        <div class="table-actions-group">
                          <button
                            type="button"
                            class="btn btn-action-edit"
                            [title]="'Editar datos de ' + (p.nombre || '')"
                            [attr.aria-label]="'Editar ' + (p.nombre || '')"
                            (click)="abrirModalEditar(p.dni)"
                          >
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            class="btn btn-action-delete"
                            [title]="'Eliminar registro de ' + (p.nombre || '')"
                            [attr.aria-label]="'Eliminar ' + (p.nombre || '')"
                            (click)="abrirModalEliminar(p.dni, p.nombre)"
                          >
                            <span>Eliminar</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  }
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>

    <!-- MODAL 4: CREACIÓN Y EDICIÓN DE PERSONA (CRUD) -->
    <div
      id="modal-persona-form"
      class="modal modal-overlay"
      [class.modal-active]="showFormModal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-persona-title"
      (click)="onFormOverlayClick($event)"
    >
      <div class="modal-dialog modal-dialog-centered" style="max-width: 500px;">
        <div class="modal-content">
          <div class="modal-header">
            <div>
              <h2 id="modal-persona-title" class="modal-title">
                {{ editingDni ? 'Editar Datos de Persona' : 'Registrar Nueva Persona' }}
              </h2>
              <p id="modal-persona-subtitle" class="mb-0 mt-1 small text-muted">
                {{
                  editingDni
                    ? 'Actualiza los datos asociados al DNI ' + editingDni + '.'
                    : 'Ingresa el DNI, nombre completo y fecha de nacimiento.'
                }}
              </p>
            </div>
            <button
              type="button"
              id="btn-close-persona-modal"
              class="btn-close-modal"
              aria-label="Cerrar modal de persona"
              (click)="cerrarModalFormulario()"
            >
              &times;
            </button>
          </div>

          <form id="form-persona" novalidate (ngSubmit)="guardarPersona()">
            <div class="modal-body">
              <div class="form-group mb-2">
                <label class="form-label" for="persona-dni">
                  Documento Nacional de Identidad (DNI): <span class="text-danger">*</span>
                </label>
                <input
                  type="text"
                  id="persona-dni"
                  name="dni"
                  class="form-control input-text"
                  [class.is-invalid]="!!fieldErrors.dni"
                  placeholder="Ej: 12345678"
                  maxlength="8"
                  pattern="[0-9]{8}"
                  inputmode="numeric"
                  required
                  [disabled]="!!editingDni"
                  [readOnly]="!!editingDni"
                  [(ngModel)]="formDni"
                  (ngModelChange)="fieldErrors.dni = undefined"
                />
                @if (fieldErrors.dni) {
                  <div class="invalid-feedback d-block">{{ fieldErrors.dni }}</div>
                } @else {
                  <span id="persona-dni-help" class="form-help-text">
                    {{
                      editingDni
                        ? 'El DNI es el identificador único y no puede ser modificado.'
                        : 'Documento Nacional de Identidad de 8 dígitos numéricos.'
                    }}
                  </span>
                }
              </div>

              <div class="form-group mb-2">
                <label class="form-label" for="persona-nombre">
                  Nombre Completo: <span class="text-danger">*</span>
                </label>
                <input
                  type="text"
                  id="persona-nombre"
                  name="nombre"
                  class="form-control input-text"
                  [class.is-invalid]="!!fieldErrors.nombre"
                  placeholder="Ej: Ana Torres Mendoza"
                  maxlength="100"
                  required
                  [(ngModel)]="formNombre"
                  (ngModelChange)="fieldErrors.nombre = undefined"
                />
                @if (fieldErrors.nombre) {
                  <div class="invalid-feedback d-block">{{ fieldErrors.nombre }}</div>
                } @else {
                  <span class="form-help-text">Nombres y apellidos (solo letras, entre 2 y 100 caracteres).</span>
                }
              </div>

              <div class="form-group mb-2">
                <label class="form-label" for="persona-fecha-nac">
                  Fecha de Nacimiento: <span class="text-danger">*</span>
                </label>
                <input
                  type="date"
                  id="persona-fecha-nac"
                  name="fechaNacimiento"
                  class="form-control input-text"
                  [class.is-invalid]="!!fieldErrors.fechaNacimiento"
                  required
                  [(ngModel)]="formFechaNacimiento"
                  (ngModelChange)="fieldErrors.fechaNacimiento = undefined"
                />
                @if (fieldErrors.fechaNacimiento) {
                  <div class="invalid-feedback d-block">{{ fieldErrors.fechaNacimiento }}</div>
                } @else {
                  <span class="form-help-text">Formato estándar AAAA-MM-DD (entre 1900 y hoy).</span>
                }
              </div>

              @if (modalFormError) {
                <div
                  id="modal-persona-error"
                  class="alert alert-danger py-2 px-3 mt-2 mb-0 small"
                  role="alert"
                >
                  {{ modalFormError }}
                </div>
              }
            </div>

            <div class="modal-footer">
              <button
                type="button"
                id="btn-cancel-persona-modal"
                class="btn btn-secondary"
                (click)="cerrarModalFormulario()"
              >
                Cancelar
              </button>
              <button
                type="submit"
                id="btn-submit-persona"
                class="btn btn-primary"
                [disabled]="isSavingPersona"
              >
                @if (isSavingPersona) {
                  <span>⏳ Guardando en SQL Server...</span>
                } @else if (editingDni) {
                  <span>💾 Guardar Cambios</span>
                } @else {
                  <span>➕ Registrar Persona</span>
                }
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>

    <!-- MODAL 5: CONFIRMACIÓN DE ELIMINACIÓN DE PERSONA -->
    <div
      id="modal-persona-delete"
      class="modal modal-overlay"
      [class.modal-active]="showDeleteModal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-delete-title"
      (click)="onDeleteOverlayClick($event)"
    >
      <div class="modal-dialog modal-dialog-centered" style="max-width: 460px;">
        <div class="modal-content">
          <div class="modal-header">
            <h2 id="modal-delete-title" class="modal-title text-danger">
              Confirmar Eliminación
            </h2>
            <button
              type="button"
              id="btn-close-delete-persona-modal"
              class="btn-close-modal"
              aria-label="Cerrar modal"
              (click)="cerrarModalEliminar()"
            >
              &times;
            </button>
          </div>
          <div class="modal-body text-center py-3 px-2">
            <div style="font-size: 2.75rem; margin-bottom: 0.5rem;" aria-hidden="true">🗑️</div>
            <p class="fw-bold mb-2 text-dark">
              ¿Estás seguro de eliminar este registro del padrón?
            </p>
            <p class="mb-3 small text-muted">
              Se eliminará permanentemente a
              <strong id="delete-persona-name" class="text-dark">{{ deletingNombre }}</strong>
              con DNI
              <span id="delete-persona-dni" class="code-badge badge">{{ deletingDni }}</span>
              de la base de datos SQL Server.
            </p>
          </div>
          <div class="modal-footer justify-content-center gap-3">
            <button
              type="button"
              id="btn-cancel-delete-persona"
              class="btn btn-secondary"
              (click)="cerrarModalEliminar()"
            >
              Cancelar
            </button>
            <button
              type="button"
              id="btn-confirm-delete-persona"
              class="btn btn-danger"
              [disabled]="isDeletingPersona"
              (click)="ejecutarEliminacion()"
            >
              {{ isDeletingPersona ? 'Eliminando...' : 'Sí, Eliminar Registro' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class PersonasComponent implements OnInit {
  personasList: Persona[] = [];
  displayedPersonas: Persona[] = [];
  totalPersonasDisplay = '--';
  searchTerm = '';

  tableState: 'loading' | 'ready' | 'error' | 'not-found' = 'loading';
  loadingMessage = 'Cargando personas desde la base de datos...';
  tableErrorMessage = '';

  feedbackMessage: string | null = null;
  feedbackType: 'success' | 'error' = 'success';
  private feedbackTimer?: ReturnType<typeof setTimeout>;

  isRefreshing = false;

  showFormModal = false;
  editingDni: string | null = null;
  formDni = '';
  formNombre = '';
  formFechaNacimiento = '';
  modalFormError: string | null = null;
  fieldErrors: { dni?: string; nombre?: string; fechaNacimiento?: string } = {};
  isSavingPersona = false;

  showDeleteModal = false;
  deletingDni: string | null = null;
  deletingNombre = '--';
  isDeletingPersona = false;

  private readonly isBrowser: boolean;

  constructor(
    private readonly api: EcolifeApiService,
    private readonly cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) platformId: object,
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    if (!this.isBrowser) return;
    void this.cargarPersonas();
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.showFormModal) this.cerrarModalFormulario();
    if (this.showDeleteModal) this.cerrarModalEliminar();
  }

  onRefresh(): void {
    this.isRefreshing = true;
    void this.cargarPersonas().finally(() => {
      setTimeout(() => {
        this.isRefreshing = false;
        this.cdr.markForCheck();
      }, 600);
    });
  }

  async cargarPersonas(): Promise<void> {
    this.tableState = 'loading';
    this.loadingMessage = 'Consultando directorio de personas en SQL Server...';
    this.cdr.markForCheck();

    try {
      const data = await this.api.listarPersonas();
      this.personasList = Array.isArray(data) ? data : [];
      this.totalPersonasDisplay = String(this.personasList.length);
      this.displayedPersonas = [...this.personasList];
      this.tableState = 'ready';
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.tableErrorMessage = msg;
      this.tableState = 'error';
      this.mostrarFeedback(`Error al conectar con la API de personas: ${msg}`, 'error');
    } finally {
      this.cdr.markForCheck();
    }
  }

  filtrarPersonas(termino: string): void {
    const clean = termino.trim();
    if (!clean) {
      this.displayedPersonas = [...this.personasList];
      this.tableState = 'ready';
      return;
    }
    const t = clean.toLowerCase();
    this.displayedPersonas = this.personasList.filter((p) => {
      const dni = (p.dni || '').toLowerCase();
      const nombre = (p.nombre || '').toLowerCase();
      return dni.includes(t) || nombre.includes(t);
    });
    this.tableState = 'ready';
  }

  async ejecutarBusquedaDni(termino: string): Promise<void> {
    if (!termino) {
      await this.cargarPersonas();
      return;
    }

    if (/^\d{8}$/.test(termino)) {
      this.tableState = 'loading';
      this.loadingMessage = `Buscando persona con DNI ${termino} en la API...`;
      this.cdr.markForCheck();

      try {
        const persona = await this.api.obtenerPersona(termino);
        this.displayedPersonas = [persona];
        this.tableState = 'ready';
        this.mostrarFeedback(`Persona encontrada por DNI: ${persona.nombre}`, 'success');
      } catch (err) {
        this.tableErrorMessage = err instanceof Error ? err.message : String(err);
        this.tableState = 'not-found';
      } finally {
        this.cdr.markForCheck();
      }
    } else {
      this.filtrarPersonas(termino);
    }
  }

  limpiarBusqueda(): void {
    this.searchTerm = '';
    this.displayedPersonas = [...this.personasList];
    this.tableState = 'ready';
  }

  abrirModalCrear(): void {
    this.editingDni = null;
    this.formDni = '';
    this.formNombre = '';
    this.formFechaNacimiento = '';
    this.modalFormError = null;
    this.fieldErrors = {};
    this.showFormModal = true;
  }

  async abrirModalEditar(dni: string): Promise<void> {
    this.editingDni = dni;
    this.modalFormError = null;
    this.fieldErrors = {};

    let persona = this.personasList.find((p) => p.dni === dni);
    if (!persona) {
      try {
        persona = await this.api.obtenerPersona(dni);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        this.mostrarFeedback(`Error al obtener datos de la persona: ${msg}`, 'error');
        return;
      }
    }

    this.formDni = persona.dni;
    this.formNombre = persona.nombre;
    const rawFecha = this.getFechaRaw(persona);
    this.formFechaNacimiento = rawFecha.split('T')[0] ?? '';
    this.showFormModal = true;
    this.cdr.markForCheck();
  }

  cerrarModalFormulario(): void {
    this.showFormModal = false;
    this.editingDni = null;
  }

  onFormOverlayClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.cerrarModalFormulario();
    }
  }

  private validarFormulario(): boolean {
    const dni = this.formDni.trim();
    const nombre = this.formNombre.trim();
    const fechaNacimiento = this.formFechaNacimiento;
    const nombreRegex = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s.'-]+$/;

    this.fieldErrors = {};
    this.modalFormError = null;

    if (!this.editingDni && !/^\d{8}$/.test(dni)) {
      this.fieldErrors.dni = 'El DNI debe contener exactamente 8 dígitos numéricos.';
    }

    if (!nombre || nombre.length < 2 || nombre.length > 100 || !nombreRegex.test(nombre)) {
      this.fieldErrors.nombre =
        'Ingresa un nombre válido (solo letras, entre 2 y 100 caracteres).';
    }

    const hoy = new Date().toISOString().split('T')[0] ?? '';
    if (!fechaNacimiento) {
      this.fieldErrors.fechaNacimiento = 'Selecciona una fecha de nacimiento válida.';
    } else if (fechaNacimiento > hoy) {
      this.fieldErrors.fechaNacimiento = 'La fecha de nacimiento no puede ser futura.';
    } else if (fechaNacimiento < '1900-01-01') {
      this.fieldErrors.fechaNacimiento = 'La fecha debe ser posterior a 1900-01-01.';
    }

    return Object.keys(this.fieldErrors).length === 0;
  }

  async guardarPersona(): Promise<void> {
    if (!this.validarFormulario()) {
      return;
    }

    const dni = this.formDni.trim();
    const nombre = this.formNombre.trim();
    const fechaNacimiento = this.formFechaNacimiento;

    this.isSavingPersona = true;

    try {
      if (this.editingDni) {
        await this.api.actualizarPersona(this.editingDni, { nombre, fechaNacimiento });
        this.cerrarModalFormulario();
        this.mostrarFeedback(`¡Persona ${nombre} actualizada exitosamente!`, 'success');
      } else {
        await this.api.crearPersona({ dni, nombre, fechaNacimiento });
        this.cerrarModalFormulario();
        this.mostrarFeedback(
          `¡Persona con DNI ${dni} registrada con éxito en SQL Server!`,
          'success',
        );
      }
      await this.cargarPersonas();
    } catch (error) {
      this.modalFormError = error instanceof Error ? error.message : String(error);
    } finally {
      this.isSavingPersona = false;
      this.cdr.markForCheck();
    }
  }

  abrirModalEliminar(dni: string, nombre: string): void {
    this.deletingDni = dni;
    this.deletingNombre = nombre;
    this.showDeleteModal = true;
  }

  cerrarModalEliminar(): void {
    this.showDeleteModal = false;
    this.deletingDni = null;
  }

  onDeleteOverlayClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.cerrarModalEliminar();
    }
  }

  async ejecutarEliminacion(): Promise<void> {
    if (!this.deletingDni) return;

    this.isDeletingPersona = true;
    const dniEliminado = this.deletingDni;

    try {
      await this.api.eliminarPersona(dniEliminado);
      this.cerrarModalEliminar();
      this.mostrarFeedback(
        `Persona con DNI ${dniEliminado} eliminada correctamente de SQL Server.`,
        'success',
      );
      await this.cargarPersonas();
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.mostrarFeedback(
        `No se pudo eliminar la persona con DNI ${dniEliminado}: ${msg}`,
        'error',
      );
    } finally {
      this.isDeletingPersona = false;
      this.cdr.markForCheck();
    }
  }

  private mostrarFeedback(mensaje: string, tipo: 'success' | 'error' = 'success'): void {
    this.feedbackMessage = mensaje;
    this.feedbackType = tipo;
    if (this.feedbackTimer) clearTimeout(this.feedbackTimer);
    if (tipo === 'success') {
      this.feedbackTimer = setTimeout(() => {
        this.feedbackMessage = null;
        this.cdr.markForCheck();
      }, 6000);
    }
  }

  getFechaRaw(persona: Persona): string {
    return persona.fechaNacimiento || persona.fecha_nacimiento || '';
  }

  formatearFecha(fechaStr: string): string {
    if (!fechaStr) return 'No registrada';
    const partes = fechaStr.split('T')[0]?.split('-') ?? [];
    if (partes.length === 3) {
      return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }
    return fechaStr;
  }

  getEdadLabel(fechaStr: string): string {
    if (!fechaStr) return 'No disponible';
    const fecha = new Date(fechaStr);
    if (Number.isNaN(fecha.getTime())) return 'No disponible';

    const hoy = new Date();
    let edad = hoy.getFullYear() - fecha.getFullYear();
    const m = hoy.getMonth() - fecha.getMonth();
    if (m < 0 || (m === 0 && hoy.getDate() < fecha.getDate())) {
      edad--;
    }
    return edad >= 0 ? `${edad} años` : 'No disponible';
  }
}
