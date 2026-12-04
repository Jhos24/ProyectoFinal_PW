import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, effect } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HeaderComponent } from './components/header/headercomponent';
import { AuthModalComponent } from './components/auth-modal/modalcomponent';
import { EcolifeApiService } from './services/ecolife-api.service';

/**
 * Componente raíz de ECOLIFE Angular + Bootstrap 5 + Angular Router.
 */
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, HeaderComponent, AuthModalComponent],
  template: `
    <div class="d-flex flex-column min-vh-100">
      <app-header
        [currentUser]="api.currentUser()"
        (authClick)="onAuthButtonClick()"
      />

      @if (sessionMessage) {
        <div class="container-xl mt-3">
          <div class="alert alert-success alert-dismissible fade show shadow-sm mb-0" role="status">
            <span>{{ sessionMessage }}</span>
            <button
              type="button"
              class="btn-close"
              aria-label="Cerrar notificación"
              (click)="sessionMessage = null"
            ></button>
          </div>
        </div>
      }

      <main class="main-wrapper container-xl flex-grow-1" id="main-content" role="main">
        <router-outlet />
      </main>

      <footer class="bg-white border-top py-3 mt-auto">
        <div class="container-xl d-flex flex-column flex-sm-row justify-content-between align-items-center gap-2 small text-muted">
          <span>🌿 <strong>ECOLIFE</strong> • Gestión Ambiental y Fiscalización en Huancayo, Perú</span>
          <span>SQL Server 3FN • FastAPI • Angular + Bootstrap 5</span>
        </div>
      </footer>

      <app-auth-modal
        [isOpen]="api.authModalRequested()"
        (closed)="api.clearLoginModalRequest()"
        (authenticated)="onAuthenticated($event)"
      />
    </div>
  `,
})
export class AppComponent {
  sessionMessage: string | null = null;
  private bannerTimer?: ReturnType<typeof setTimeout>;

  constructor(
    readonly api: EcolifeApiService,
    private readonly cdr: ChangeDetectorRef,
  ) {
    effect(() => {
      this.api.currentUser();
    });
  }

  onAuthButtonClick(): void {
    const user = this.api.currentUser();
    if (user.token) {
      this.api.logout();
      this.mostrarMensaje(`Sesión cerrada para ${user.email}.`);
    } else {
      this.api.requestLoginModal();
    }
  }

  onAuthenticated(email: string): void {
    this.api.clearLoginModalRequest();
    this.mostrarMensaje(`¡Sesión iniciada correctamente como ${email}!`);
  }

  private mostrarMensaje(msg: string): void {
    this.sessionMessage = msg;
    if (this.bannerTimer) clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      this.sessionMessage = null;
      this.cdr.markForCheck();
    }, 5000);
  }
}
