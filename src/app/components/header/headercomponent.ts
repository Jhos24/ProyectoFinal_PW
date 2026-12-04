import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { CurrentUser } from '../../models/auth.model';

/**
 * Cabecera cívica ECOLIFE con Bootstrap 5 Navbar responsive (toggler móvil) y RouterLinks.
 */
@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  template: `
    <header class="civic-header navbar navbar-expand-lg py-2" role="banner">
      <div class="header-container container-xl">
        <!-- Marca y Logotipo -->
        <a
          routerLink="/ciudadano"
          class="brand-wrapper navbar-brand m-0 p-0"
          aria-label="ECOLIFE Huancayo - Inicio"
          (click)="mobileMenuOpen = false"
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

        <!-- Badge de Estado Ambiental Activo (visible en pantallas medianas/grandes) -->
        <div class="env-status-badge badge rounded-pill d-none d-xl-inline-flex" role="status" aria-live="polite">
          <span class="pulsing-dot" aria-hidden="true"></span>
          <span>Monitoreo Ambiental Activo • Valle del Mantaro</span>
        </div>

        <!-- Botón Hamburguesa Bootstrap para móviles y tablets -->
        <button
          class="navbar-toggler border-success-subtle"
          type="button"
          aria-controls="ecolifeNavbarCollapse"
          [attr.aria-expanded]="mobileMenuOpen"
          aria-label="Mostrar u ocultar menú de navegación"
          (click)="mobileMenuOpen = !mobileMenuOpen"
        >
          <span class="navbar-toggler-icon"></span>
        </button>

        <!-- Menú Colapsable Bootstrap -->
        <div
          id="ecolifeNavbarCollapse"
          class="collapse navbar-collapse justify-content-end mt-2 mt-lg-0"
          [class.show]="mobileMenuOpen"
        >
          <div class="header-actions d-flex flex-column flex-lg-row align-items-stretch align-items-lg-center gap-2 ms-lg-auto">
            <nav
              class="view-toggle-nav nav nav-pills flex-wrap justify-content-center"
              aria-label="Selector de módulo de la plataforma"
            >
              <a
                id="toggle-citizen-view"
                routerLink="/ciudadano"
                routerLinkActive="active"
                class="nav-pill-btn nav-link"
                (click)="mobileMenuOpen = false"
              >
                <span aria-hidden="true">📱</span>
                <span>Reportar</span>
              </a>

              <a
                id="toggle-seguimiento-view"
                routerLink="/seguimiento"
                routerLinkActive="active"
                class="nav-pill-btn nav-link"
                (click)="mobileMenuOpen = false"
              >
                <span aria-hidden="true">🔎</span>
                <span>Seguimiento</span>
              </a>

              <a
                id="toggle-dashboard-view"
                routerLink="/fiscalizacion"
                routerLinkActive="active"
                class="nav-pill-btn nav-link"
                (click)="mobileMenuOpen = false"
              >
                <span aria-hidden="true">🖥️</span>
                <span>Fiscalización</span>
              </a>

              <a
                id="toggle-personas-view"
                routerLink="/personas"
                routerLinkActive="active"
                class="nav-pill-btn nav-link"
                (click)="mobileMenuOpen = false"
              >
                <span aria-hidden="true">👥</span>
                <span>Personas</span>
              </a>
            </nav>

            <button
              type="button"
              class="btn btn-auth"
              [class.btn-auth-logged]="!!(currentUser.token && currentUser.email)"
              id="btn-login-header"
              aria-label="Acceso institucional o inicio de sesión"
              (click)="authClick.emit(); mobileMenuOpen = false"
            >
              @if (currentUser.token && currentUser.email) {
                <span>👤 {{ currentUser.email.split('@')[0] }}</span>
                <span class="badge bg-light text-success ms-1">{{ currentUser.rol || 'Fiscalizador' }}</span>
                <span class="small opacity-75 ms-1">(Salir)</span>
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
                <span>Acceso Fiscalizador</span>
              }
            </button>
          </div>
        </div>
      </div>
    </header>
  `,
})
export class HeaderComponent {
  @Input() currentUser: CurrentUser = { token: null, email: null, rol: null };
  @Output() authClick = new EventEmitter<void>();

  mobileMenuOpen = false;
}
