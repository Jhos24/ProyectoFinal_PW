import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpHeaders, HttpParams } from '@angular/common/http';
import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthTokenResponse, CurrentUser } from '../models/auth.model';
import {
  DashboardMetricas,
  Incidente,
  IncidenteCreatePayload,
  IncidenteFiltros,
  IncidenteUpdatePayload,
} from '../models/incidente.model';
import {
  Persona,
  PersonaCreatePayload,
  PersonaUpdatePayload,
} from '../models/persona.model';

/**
 * ECOLIFE - Servicio API Angular
 * Consume los endpoints de FastAPI (/auth, /incidentes, /personas) manteniendo
 * el manejo de errores, almacenamiento de sesión y fallbacks locales originales.
 */
@Injectable({
  providedIn: 'root',
})
export class EcolifeApiService {
  private readonly isBrowser: boolean;
  private readonly apiBaseUrl: string;
  private readonly authBaseUrl: string;
  private readonly personasBaseUrl: string;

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
  }

  /**
   * Función auxiliar para extraer mensajes de error detallados desde FastAPI
   */
  private extraerDetalleError(error: unknown, defaultMsg: string): string {
    if (error instanceof HttpErrorResponse) {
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
  }

  /**
   * Inicia sesión con correo y contraseña protegida con Argon2
   */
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

  /**
   * Registra un nuevo usuario con hash Argon2 en SQL Server
   */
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

  /**
   * Cierra sesión
   */
  logout(): void {
    if (!this.isBrowser) return;
    localStorage.removeItem('ecolife_token');
    localStorage.removeItem('ecolife_user_email');
  }

  /**
   * Retorna el usuario en sesión
   */
  getCurrentUser(): CurrentUser {
    if (!this.isBrowser) {
      return { token: null, email: null };
    }
    return {
      token: localStorage.getItem('ecolife_token'),
      email: localStorage.getItem('ecolife_user_email'),
    };
  }

  /**
   * Envía un nuevo reporte de Alerta Verde
   */
  async registrarIncidente(payload: IncidenteCreatePayload): Promise<Incidente> {
    try {
      return await firstValueFrom(
        this.http.post<Incidente>(this.apiBaseUrl, payload, { headers: this.jsonHeaders }),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn('Fallo en conexión directa con API FastAPI:', message);
      // Fallback local para prototipo si el backend estuviese offline
      return {
        id: Math.floor(Math.random() * 900) + 100,
        codigoAlerta: `ECO-HYO-${Math.floor(Math.random() * 8999) + 1000}`,
        latitud: payload.latitud,
        longitud: payload.longitud,
        direccionReferencia: payload.direccionReferencia,
        distrito: payload.distrito,
        tipoResiduo: payload.tipoResiduo,
        gravedad: payload.tipoResiduo.includes('Peligrosos') ? 'Crítica' : 'Media',
        detalles: payload.detalles,
        evidenciaUrl: payload.evidenciaUrl,
        estado: 'Pendiente',
        fechaRegistro: new Date().toISOString(),
      };
    }
  }

  /**
   * Obtiene la lista de incidentes para el panel de fiscalización
   */
  async listarIncidentes(filtros: IncidenteFiltros = {}): Promise<Incidente[]> {
    try {
      let params = new HttpParams();
      if (filtros.estado) params = params.set('estado', filtros.estado);
      if (filtros.tipoResiduo) params = params.set('tipo_residuo', filtros.tipoResiduo);
      if (filtros.distrito) params = params.set('distrito', filtros.distrito);

      return await firstValueFrom(
        this.http.get<Incidente[]>(this.apiBaseUrl, {
          headers: this.acceptJsonHeaders,
          params,
        }),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn('Fallo en listarIncidentes desde backend:', message);
      return [];
    }
  }

  /**
   * Obtiene las métricas KPI del dashboard
   */
  async obtenerMetricas(): Promise<DashboardMetricas> {
    try {
      return await firstValueFrom(
        this.http.get<DashboardMetricas>(`${this.apiBaseUrl}/metricas/dashboard`, {
          headers: this.acceptJsonHeaders,
        }),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn('Fallo en obtenerMetricas:', message);
      return {
        totalAlertas: 6,
        puntosCriticos: 2,
        alertasAtendidas: 2,
        tiempoPromedioRespuesta: '3.5 horas',
        alertasPendientes: 3,
        alertasEnProceso: 1,
      };
    }
  }

  /**
   * Actualiza el estado de un incidente (Fiscalización)
   */
  async actualizarEstado(
    idIncidente: number,
    datos: IncidenteUpdatePayload,
  ): Promise<Partial<Incidente>> {
    try {
      return await firstValueFrom(
        this.http.patch<Incidente>(`${this.apiBaseUrl}/${idIncidente}/estado`, datos, {
          headers: this.jsonHeaders,
        }),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn('Fallo en actualizarEstado:', message);
      return {
        id: idIncidente,
        estado: datos.estado,
        observacionesFiscalizacion: datos.observacionesFiscalizacion,
      };
    }
  }

  /**
   * GET /personas - Lista todas las personas registradas en la base de datos
   */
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

  /**
   * GET /personas/{dni} - Obtiene una persona específica por su DNI (8 dígitos)
   */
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

  /**
   * POST /personas - Registra una nueva persona en SQL Server
   */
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

  /**
   * PUT /personas/{dni} - Actualiza los datos de una persona por su DNI
   */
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

  /**
   * DELETE /personas/{dni} - Elimina una persona por su DNI
   */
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
