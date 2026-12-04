import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { AppView, CurrentUser } from '../../models/auth.model';

/**
 * Componente modular de cabecera cívica (ECOLIFE) con navegación Bootstrap nav-pills.
 */
@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule],
  template: `
    <header class="civic-header navbar navbar-expand-lg py-0" role="banner">
      <div class="header-container container-xl d-flex align-items-center justify-content-between">
        <!-- Marca y Logotipo -->
        <a
          href="#"
          class="brand-wrapper navbar-brand m-0 p-0"
          aria-label="ECOLIFE Huancayo - Inicio"
          (click)="onBrandClick($event)"
        >
          <div class="brand-logo-icon" aria-hidden="true">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
              <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
            </svg>
          </div>
          <div class="brand-text-group">
            <span class="brand-title">ECOLIFE</span>
            <span class="brand-subtitle">Huancayo Sostenible</span>
          </div>
        </a>

        <!-- Badge de Estado Ambiental Activo (Bootstrap badge + estilo ECOLIFE) -->
        <div class="env-status-badge badge rounded-pill" role="status" aria-live="polite">
          <span class="pulsing-dot" aria-hidden="true"></span>
          <span class="badge-long-text">Monitoreo Ambiental Activo • Valle del Mantaro</span>
          <span class="badge-short-text">Monitoreo Activo</span>
        </div>

        <!-- Acciones de Navegación y Switch de Vistas -->
        <div class="header-actions d-flex align-items-center">
          <nav class="view-toggle-nav nav nav-pills" aria-label="Selector de módulo de la plataforma">
            <button
              type="button"
              id="toggle-citizen-view"
              class="nav-pill-btn nav-link"
              [class.active]="activeView === 'citizen'"
              [attr.aria-pressed]="activeView === 'citizen'"
              (click)="selectView('citizen')"
            >
              <span aria-hidden="true">📱</span>
              <span class="nav-btn-text-full">Vista Ciudadano</span>
              <span class="nav-btn-text-short">Ciudadano</span>
            </button>

            <button
              type="button"
              id="toggle-dashboard-view"
              class="nav-pill-btn nav-link"
              [class.active]="activeView === 'dashboard'"
              [attr.aria-pressed]="activeView === 'dashboard'"
              (click)="selectView('dashboard')"
            >
              <span aria-hidden="true">🖥️</span>
              <span class="nav-btn-text-full">Panel Fiscalización</span>
              <span class="nav-btn-text-short">Fiscalía</span>
            </button>

            <button
              type="button"
              id="toggle-personas-view"
              class="nav-pill-btn nav-link"
              [class.active]="activeView === 'personas'"
              [attr.aria-pressed]="activeView === 'personas'"
              (click)="selectView('personas')"
            >
              <span aria-hidden="true">👥</span>
              <span class="nav-btn-text-full">Directorio Personas</span>
              <span class="nav-btn-text-short">Personas</span>
            </button>
          </nav>

          <button
            type="button"
            class="btn btn-auth"
            [class.btn-auth-logged]="!!(currentUser.token && currentUser.email)"
            id="btn-login-header"
            aria-label="Acceso institucional o inicio de sesión"
            (click)="authClick.emit()"
          >
            @if (currentUser.token && currentUser.email) {
              <span>👤 {{ currentUser.email.split('@')[0] }}</span>
              <span style="font-size: 11px; opacity: 0.85; margin-left: 4px;">(Salir)</span>
            } @else {
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              <span class="auth-btn-text-full">Acceso Fiscalizador</span>
              <span class="auth-btn-text-short">Acceso</span>
            }
          </button>
        </div>
      </div>
    </header>
  `,
})
export class HeaderComponent {
  @Input() activeView: AppView = 'citizen';
  @Input() currentUser: CurrentUser = { token: null, email: null };

  @Output() viewChange = new EventEmitter<AppView>();
  @Output() authClick = new EventEmitter<void>();

  selectView(view: AppView): void {
    this.viewChange.emit(view);
  }

  onBrandClick(event: Event): void {
    event.preventDefault();
    this.viewChange.emit('citizen');
  }
}
