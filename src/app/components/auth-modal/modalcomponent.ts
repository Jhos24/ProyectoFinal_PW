import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EcolifeApiService } from '../../services/ecolife-api.service';

/**
 * Componente modal de autenticación Argon2 / JWT para fiscalizadores.
 * Utiliza estructura y clases de Bootstrap 5 (modal, nav-pills, form-control, alert, btn).
 */
@Component({
  selector: 'app-auth-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div
      id="modal-auth"
      class="modal modal-overlay"
      [class.modal-active]="isOpen"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-auth-title"
      (click)="onOverlayClick($event)"
    >
      <div class="modal-dialog modal-dialog-centered" style="max-width: 440px;">
        <div class="modal-content">
          <div class="modal-header">
            <h2 id="modal-auth-title" class="modal-title">Acceso Institucional</h2>
            <button
              type="button"
              id="btn-close-auth-modal"
              class="btn-close-modal"
              aria-label="Cerrar modal de autenticación"
              (click)="closeModal()"
            >
              &times;
            </button>
          </div>

          <div class="modal-body">
            <!-- Pestañas Iniciar Sesión / Registro (Bootstrap nav-pills) -->
            <div
              class="nav nav-pills nav-fill p-1 rounded-3 mb-3"
              style="background: var(--eco-slate-100);"
            >
              <button
                type="button"
                id="tab-login"
                class="nav-pill-btn nav-link flex-fill"
                [class.active]="authMode === 'login'"
                (click)="switchMode('login')"
              >
                Iniciar Sesión
              </button>
              <button
                type="button"
                id="tab-register"
                class="nav-pill-btn nav-link flex-fill"
                [class.active]="authMode === 'register'"
                (click)="switchMode('register')"
              >
                Registrarse
              </button>
            </div>

            <form id="form-auth" novalidate (ngSubmit)="onSubmit()">
              <div class="form-group mb-3">
                <label class="form-label" for="auth-email">Correo Electrónico:</label>
                <input
                  type="email"
                  id="auth-email"
                  name="email"
                  class="form-control input-text"
                  placeholder="fiscalizador@ecolife.pe"
                  required
                  [(ngModel)]="email"
                />
              </div>

              <div class="form-group mb-3">
                <label class="form-label" for="auth-password">Contraseña:</label>
                <input
                  type="password"
                  id="auth-password"
                  name="password"
                  class="form-control input-text"
                  placeholder="••••••••"
                  required
                  [(ngModel)]="password"
                />
                <span
                  class="form-help d-flex align-items-center gap-1 mt-2"
                  style="color: var(--eco-forest-800); font-weight: 600;"
                >
                  🛡️ Cifrado con Argon2id + Token JWT en SQL Server
                </span>
              </div>

              @if (errorMessage) {
                <div
                  id="auth-error-msg"
                  class="alert alert-danger py-2 px-3 mb-3"
                  style="background: var(--status-critical-bg); color: var(--status-critical-text); border-color: var(--status-critical-border); font-size: 0.85rem;"
                  role="alert"
                >
                  {{ errorMessage }}
                </div>
              }

              <button
                type="submit"
                id="btn-submit-auth"
                class="btn btn-submit-report mt-2"
                [disabled]="isSubmitting"
              >
                @if (isSubmitting) {
                  <span>Validando con Argon2...</span>
                } @else if (authMode === 'login') {
                  <span>Iniciar Sesión</span>
                } @else {
                  <span>Crear Cuenta (Argon2)</span>
                }
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class AuthModalComponent {
  @Input() isOpen = false;
  @Output() closed = new EventEmitter<void>();
  @Output() authenticated = new EventEmitter<string>();

  authMode: 'login' | 'register' = 'login';
  email = 'fiscalizador@ecolife.pe';
  password = 'Huancayo2026';
  isSubmitting = false;
  errorMessage: string | null = null;

  constructor(
    private readonly api: EcolifeApiService,
    private readonly cdr: ChangeDetectorRef,
  ) {}

  switchMode(mode: 'login' | 'register'): void {
    this.authMode = mode;
    this.errorMessage = null;
  }

  closeModal(): void {
    this.closed.emit();
  }

  onOverlayClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeModal();
    }
  }

  async onSubmit(): Promise<void> {
    const cleanEmail = this.email.trim();
    if (!cleanEmail || !this.password) {
      this.errorMessage = 'Por favor ingresa correo y contraseña.';
      return;
    }

    this.isSubmitting = true;
    this.errorMessage = null;
    this.cdr.markForCheck();

    try {
      if (this.authMode === 'login') {
        await this.api.login(cleanEmail, this.password);
      } else {
        await this.api.register(cleanEmail, this.password);
      }
      this.authenticated.emit(cleanEmail);
    } catch (err) {
      this.errorMessage = err instanceof Error ? err.message : 'Error de autenticación';
    } finally {
      this.isSubmitting = false;
      this.cdr.markForCheck();
    }
  }
}
