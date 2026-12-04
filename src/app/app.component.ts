import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, Inject, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { HeaderComponent } from './components/header/headercomponent';
import { CiudadanoComponent } from './components/ciudadano/ciudadanocomponent';
import { FiscalizacionComponent } from './components/fiscalizacion/fiscalizacioncomponent';
import { PersonasComponent } from './components/personas/personascomponent';
import { AuthModalComponent } from './components/auth-modal/modalcomponent';
import { AppView, CurrentUser } from './models/auth.model';
import { Incidente } from './models/incidente.model';
import { EcolifeApiService } from './services/ecolife-api.service';

/**
 * Componente raíz de ECOLIFE Angular + Bootstrap 5.
 * Orquesta las vistas modulares (Ciudadano, Fiscalización, Personas) y la sesión institucional.
 */
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    HeaderComponent,
    CiudadanoComponent,
    FiscalizacionComponent,
    PersonasComponent,
    AuthModalComponent,
  ],
  template: `
    <div class="d-flex flex-column min-vh-100">
      <app-header
        [activeView]="activeView()"
        [currentUser]="currentUser()"
        (viewChange)="activarVista($event)"
        (authClick)="onAuthButtonClick()"
      />

      <main class="main-wrapper container-xl flex-grow-1" id="main-content" role="main">
        <app-ciudadano
          [isActive]="activeView() === 'citizen'"
          (reportCreated)="onNewReportCreated($event)"
        />

        <app-fiscalizacion
          [isActive]="activeView() === 'dashboard'"
          [refreshTrigger]="dashboardRefreshCounter()"
        />

        <app-personas [isActive]="activeView() === 'personas'" />
      </main>

      <app-auth-modal
        [isOpen]="showAuthModal()"
        (closed)="showAuthModal.set(false)"
        (authenticated)="onAuthenticated($event)"
      />
    </div>
  `,
})
export class AppComponent implements OnInit {
  readonly activeView = signal<AppView>('citizen');
  readonly currentUser = signal<CurrentUser>({ token: null, email: null });
  readonly showAuthModal = signal<boolean>(false);
  readonly dashboardRefreshCounter = signal<number>(0);

  private readonly isBrowser: boolean;

  constructor(
    private readonly api: EcolifeApiService,
    @Inject(PLATFORM_ID) platformId: object,
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    this.syncCurrentUser();
  }

  private syncCurrentUser(): void {
    this.currentUser.set(this.api.getCurrentUser());
  }

  activarVista(vista: AppView): void {
    this.activeView.set(vista);
  }

  onAuthButtonClick(): void {
    const user = this.api.getCurrentUser();
    if (user.token) {
      if (this.isBrowser && confirm(`Sesión activa como: ${user.email}\n¿Deseas cerrar sesión?`)) {
        this.api.logout();
        this.syncCurrentUser();
      }
    } else {
      this.showAuthModal.set(true);
    }
  }

  onAuthenticated(email: string): void {
    this.showAuthModal.set(false);
    this.syncCurrentUser();
    this.activarVista('dashboard');
    if (this.isBrowser) {
      alert(`¡Bienvenido al Centro de Fiscalización!\nSesión iniciada con éxito para ${email}.`);
    }
  }

  onNewReportCreated(_reporte: Incidente): void {
    this.dashboardRefreshCounter.update((n) => n + 1);
  }
}
