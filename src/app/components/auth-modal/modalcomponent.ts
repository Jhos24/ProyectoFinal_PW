import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EcolifeApiService } from '../../services/ecolife-api.service';

/**
 * Modal de autenticación Argon2 / JWT para fiscalizadores con validaciones Bootstrap inline.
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
      <div class="modal-dialog modal-dialog-centered" style="max-width: 450px;">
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
                  [class.is-invalid]="!!emailError"
                  placeholder="fiscalizador@ecolife.pe"
                  required
                  [(ngModel)]="email"
                  (ngModelChange)="emailError = null"
                />
                @if (emailError) {
                  <div class="invalid-feedback">{{ emailError }}</div>
                }
              </div>

              <div class="form-group mb-3">
                <label class="form-label" for="auth-password">Contraseña:</label>
                <input
                  type="password"
                  id="auth-password"
                  name="password"
                  class="form-control input-text"
                  [class.is-invalid]="!!passwordError"
                  placeholder="Mínimo 6 caracteres (letras y números)"
                  required
                  [(ngModel)]="password"
                  (ngModelChange)="passwordError = null"
                />
                @if (passwordError) {
                  <div class="invalid-feedback">{{ passwordError }}</div>
                }
                <div class="d-flex justify-content-between align-items-center mt-2 flex-wrap gap-1">
                  <span class="form-help m-0" style="color: var(--eco-forest-800); font-weight: 600;">
                    🛡️ Argon2id + JWT en SQL Server
                  </span>
                  @if (authMode === 'login') {
                    <button
                      type="button"
                      class="btn btn-sm btn-outline-success py-0 px-2"
                      (click)="rellenarDemo()"
                    >
                      Usar cuenta demo
                    </button>
                  }
                </div>
              </div>

              @if (errorMessage) {
                <div
                  id="auth-error-msg"
                  class="alert alert-danger py-2 px-3 mb-3 small"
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
  email = '';
  password = '';
  isSubmitting = false;
  errorMessage: string | null = null;
  emailError: string | null = null;
  passwordError: string | null = null;

  constructor(
    private readonly api: EcolifeApiService,
    private readonly cdr: ChangeDetectorRef,
  ) {}

  switchMode(mode: 'login' | 'register'): void {
    this.authMode = mode;
    this.errorMessage = null;
    this.emailError = null;
    this.passwordError = null;
  }

  rellenarDemo(): void {
    this.email = 'fiscalizador@ecolife.pe';
    this.password = 'Huancayo2026';
    this.emailError = null;
    this.passwordError = null;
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

  private validarFormulario(): boolean {
    const cleanEmail = this.email.trim();
    const emailRegex = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;

    this.emailError = null;
    this.passwordError = null;

    if (!cleanEmail || !emailRegex.test(cleanEmail)) {
      this.emailError = 'Ingresa un correo electrónico válido.';
    }

    if (!this.password) {
      this.passwordError = 'Ingresa tu contraseña.';
    } else if (this.authMode === 'register') {
      if (this.password.length < 6) {
        this.passwordError = 'La contraseña debe tener al menos 6 caracteres.';
      } else if (!/[A-Za-z]/.test(this.password) || !/\d/.test(this.password)) {
        this.passwordError = 'Incluye al menos una letra y un número.';
      }
    }

    return !this.emailError && !this.passwordError;
  }

  async onSubmit(): Promise<void> {
    if (!this.validarFormulario()) {
      return;
    }

    const cleanEmail = this.email.trim().toLowerCase();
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
