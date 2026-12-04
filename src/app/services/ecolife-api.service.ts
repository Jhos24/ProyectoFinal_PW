import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpHeaders, HttpParams } from '@angular/common/http';
import { Inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthTokenResponse, CurrentUser } from '../models/auth.model';
import {
  CatalogosResponse,
  DashboardMetricas,
  Incidente,
  IncidenteCreatePayload,
  IncidenteFiltros,
  IncidenteSeguimientoDetalle,
  IncidenteUpdatePayload,
  SeguimientoItem,
} from '../models/incidente.model';
import {
  Persona,
  PersonaCreatePayload,
  PersonaUpdatePayload,
} from '../models/persona.model';

/**
 * ECOLIFE - Servicio API Angular
 * Consume los endpoints REST de FastAPI (/auth, /incidentes, /personas)
 * con manejo de errores, token JWT y estado reactivo de sesión.
 */
@Injectable({
  providedIn: 'root',
})
export class EcolifeApiService {
  private readonly isBrowser: boolean;
  private readonly apiBaseUrl: string;
  private readonly authBaseUrl: string;
  private readonly personasBaseUrl: string;

  readonly currentUser = signal<CurrentUser>({ token: null, email: null, rol: null });
  readonly authModalRequested = signal<boolean>(false);

  private readonly jsonHeaders = new HttpHeaders({
    'Content-Type': 'application/json',
    Accept: 'application/json',
  });

  private readonly acceptJsonHeaders = new HttpHeaders({
    Accept: 'application/json',
  });

  constructor(
    private readonly http: HttpClient,
    @Inject(PLATFORM_ID) platformId: object,
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
    const backendHost =
      this.isBrowser && window.location.hostname === 'localhost' ? 'localhost' : '127.0.0.1';
    this.apiBaseUrl = `http://${backendHost}:8000/incidentes`;
    this.authBaseUrl = `http://${backendHost}:8000/auth`;
    this.personasBaseUrl = `http://${backendHost}:8000/personas`;
    this.syncSessionFromStorage();
  }

  private syncSessionFromStorage(): void {
    if (!this.isBrowser) {
      this.currentUser.set({ token: null, email: null, rol: null });
      return;
    }
    this.currentUser.set({
      token: localStorage.getItem('ecolife_token'),
      email: localStorage.getItem('ecolife_user_email'),
      rol: localStorage.getItem('ecolife_user_rol'),
    });
  }

  private buildJsonHeaders(includeAuth = false): HttpHeaders {
    let headers = this.jsonHeaders;
    if (includeAuth) {
      const token = this.getCurrentUser().token;
      if (token) {
        headers = headers.set('Authorization', `Bearer ${token}`);
      }
    }
    return headers;
  }

  private extraerDetalleError(error: unknown, defaultMsg: string): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return 'No se pudo conectar con el servidor backend (http://127.0.0.1:8000). Verifica que FastAPI esté activo.';
      }
      const errorData = error.error as { detail?: unknown } | null;
      if (errorData && errorData.detail) {
        if (Array.isArray(errorData.detail)) {
          return errorData.detail
            .map((d: { loc?: unknown[]; msg?: string }) =>
              d.loc && d.loc.length > 0
                ? `${String(d.loc[d.loc.length - 1])}: ${d.msg ?? ''}`
                : String(d.msg ?? ''),
            )
            .join(', ');
        }
        return String(errorData.detail);
      }
    }
    return defaultMsg;
  }

  private guardarSesion(data: AuthTokenResponse): void {
    if (!this.isBrowser) return;
    localStorage.setItem('ecolife_token', data.access_token);
    localStorage.setItem('ecolife_user_email', data.email);
    localStorage.setItem('ecolife_user_rol', data.rol || 'Fiscalizador');
    this.syncSessionFromStorage();
  }

  requestLoginModal(): void {
    this.authModalRequested.set(true);
  }

  clearLoginModalRequest(): void {
    this.authModalRequested.set(false);
  }

  isAuthenticated(): boolean {
    return !!this.currentUser().token || !!this.getCurrentUser().token;
  }

  async login(email: string, password: string): Promise<AuthTokenResponse> {
    try {
      const data = await firstValueFrom(
        this.http.post<AuthTokenResponse>(
          `${this.authBaseUrl}/login`,
          { email, password },
          { headers: this.jsonHeaders },
        ),
      );
      this.guardarSesion(data);
      return data;
    } catch (error) {
      throw new Error(this.extraerDetalleError(error, 'Credenciales inválidas'));
    }
  }

  async register(email: string, password: string): Promise<AuthTokenResponse> {
    try {
      const data = await firstValueFrom(
        this.http.post<AuthTokenResponse>(
          `${this.authBaseUrl}/register`,
          { email, password },
          { headers: this.jsonHeaders },
        ),
      );
      this.guardarSesion(data);
      return data;
    } catch (error) {
      throw new Error(this.extraerDetalleError(error, 'No se pudo completar el registro'));
    }
  }

  logout(): void {
    if (!this.isBrowser) return;
    localStorage.removeItem('ecolife_token');
    localStorage.removeItem('ecolife_user_email');
    localStorage.removeItem('ecolife_user_rol');
    this.syncSessionFromStorage();
  }

  getCurrentUser(): CurrentUser {
    if (!this.isBrowser) {
      return { token: null, email: null, rol: null };
    }
    return {
      token: localStorage.getItem('ecolife_token'),
      email: localStorage.getItem('ecolife_user_email'),
      rol: localStorage.getItem('ecolife_user_rol'),
    };
  }

  async registrarIncidente(payload: IncidenteCreatePayload): Promise<Incidente> {
    try {
      return await firstValueFrom(
        this.http.post<Incidente>(this.apiBaseUrl, payload, { headers: this.jsonHeaders }),
      );
    } catch (error) {
      throw new Error(
        this.extraerDetalleError(error, 'No se pudo registrar el reporte ambiental.'),
      );
    }
  }

  async listarIncidentes(filtros: IncidenteFiltros = {}): Promise<Incidente[]> {
    try {
      let params = new HttpParams();
      if (filtros.estado && filtros.estado !== 'Todos') {
        params = params.set('estado', filtros.estado);
      }
      if (filtros.tipoResiduo && filtros.tipoResiduo !== 'Todos') {
        params = params.set('tipo_residuo', filtros.tipoResiduo);
      }
      if (filtros.distrito && filtros.distrito !== 'Todos') {
        params = params.set('distrito', filtros.distrito);
      }

      return await firstValueFrom(
        this.http.get<Incidente[]>(this.apiBaseUrl, {
          headers: this.acceptJsonHeaders,
          params,
        }),
      );
    } catch (error) {
      throw new Error(
        this.extraerDetalleError(error, 'No se pudieron cargar los incidentes.'),
      );
    }
  }

  async obtenerCatalogos(): Promise<CatalogosResponse> {
    try {
      return await firstValueFrom(
        this.http.get<CatalogosResponse>(`${this.apiBaseUrl}/catalogos`, {
          headers: this.acceptJsonHeaders,
        }),
      );
    } catch (error) {
      throw new Error(
        this.extraerDetalleError(error, 'No se pudieron obtener los catálogos del sistema.'),
      );
    }
  }

  async consultarPorCodigo(codigo: string): Promise<IncidenteSeguimientoDetalle> {
    try {
      return await firstValueFrom(
        this.http.get<IncidenteSeguimientoDetalle>(
          `${this.apiBaseUrl}/codigo/${encodeURIComponent(codigo.trim().toUpperCase())}`,
          { headers: this.acceptJsonHeaders },
        ),
      );
    } catch (error) {
      throw new Error(
        this.extraerDetalleError(error, `No se encontró ningún reporte con código ${codigo}`),
      );
    }
  }

  async obtenerHistorial(idIncidente: number): Promise<SeguimientoItem[]> {
    try {
      return await firstValueFrom(
        this.http.get<SeguimientoItem[]>(`${this.apiBaseUrl}/${idIncidente}/historial`, {
          headers: this.acceptJsonHeaders,
        }),
      );
    } catch (error) {
      throw new Error(
        this.extraerDetalleError(error, 'No se pudo cargar el historial del incidente.'),
      );
    }
  }

  async obtenerMetricas(): Promise<DashboardMetricas> {
    try {
      return await firstValueFrom(
        this.http.get<DashboardMetricas>(`${this.apiBaseUrl}/metricas/dashboard`, {
          headers: this.acceptJsonHeaders,
        }),
      );
    } catch (error) {
      throw new Error(
        this.extraerDetalleError(error, 'No se pudieron cargar las métricas del monitoreo.'),
      );
    }
  }

  async actualizarEstado(
    idIncidente: number,
    datos: IncidenteUpdatePayload,
  ): Promise<Incidente> {
    try {
      return await firstValueFrom(
        this.http.patch<Incidente>(`${this.apiBaseUrl}/${idIncidente}/estado`, datos, {
          headers: this.buildJsonHeaders(true),
        }),
      );
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        this.logout();
      }
      throw new Error(
        this.extraerDetalleError(
          error,
          'No se pudo actualizar el estado. Verifica tu sesión de fiscalizador.',
        ),
      );
    }
  }

  async listarPersonas(): Promise<Persona[]> {
    try {
      return await firstValueFrom(
        this.http.get<Persona[]>(this.personasBaseUrl, { headers: this.acceptJsonHeaders }),
      );
    } catch (error) {
      const status = error instanceof HttpErrorResponse ? error.status : 0;
      throw new Error(
        this.extraerDetalleError(
          error,
          `Error HTTP ${status} al consultar la lista de personas`,
        ),
      );
    }
  }

  async obtenerPersona(dni: string): Promise<Persona> {
    try {
      return await firstValueFrom(
        this.http.get<Persona>(`${this.personasBaseUrl}/${encodeURIComponent(dni)}`, {
          headers: this.acceptJsonHeaders,
        }),
      );
    } catch (error) {
      throw new Error(
        this.extraerDetalleError(
          error,
          `No se encontró ninguna persona con el DNI ${dni}`,
        ),
      );
    }
  }

  async crearPersona(payload: PersonaCreatePayload): Promise<Persona> {
    try {
      return await firstValueFrom(
        this.http.post<Persona>(this.personasBaseUrl, payload, { headers: this.jsonHeaders }),
      );
    } catch (error) {
      const status = error instanceof HttpErrorResponse ? error.status : 0;
      throw new Error(
        this.extraerDetalleError(error, `Error HTTP ${status} al crear la persona`),
      );
    }
  }

  async actualizarPersona(dni: string, payload: PersonaUpdatePayload): Promise<Persona> {
    try {
      return await firstValueFrom(
        this.http.put<Persona>(
          `${this.personasBaseUrl}/${encodeURIComponent(dni)}`,
          payload,
          { headers: this.jsonHeaders },
        ),
      );
    } catch (error) {
      const status = error instanceof HttpErrorResponse ? error.status : 0;
      throw new Error(
        this.extraerDetalleError(
          error,
          `Error HTTP ${status} al actualizar los datos de la persona con DNI ${dni}`,
        ),
      );
    }
  }

  async eliminarPersona(dni: string): Promise<boolean> {
    try {
      await firstValueFrom(
        this.http.delete<void>(`${this.personasBaseUrl}/${encodeURIComponent(dni)}`, {
          headers: this.acceptJsonHeaders,
        }),
      );
      return true;
    } catch (error) {
      const status = error instanceof HttpErrorResponse ? error.status : 0;
      throw new Error(
        this.extraerDetalleError(
          error,
          `Error HTTP ${status} al eliminar la persona con DNI ${dni}`,
        ),
      );
    }
  }
}
