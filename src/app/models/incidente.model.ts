/**
 * Modelos de Incidentes Ambientales (espejo de src/backend/schemas/incidentes.py)
 */
export type TipoResiduo =
  | 'Plásticos y Microplásticos'
  | 'Escombros y Construcción'
  | 'Orgánicos y Agrícolas'
  | 'Residuos Peligrosos y Hospitalarios'
  | 'Basura Domiciliaria Voluminosa'
  | 'Neumáticos y Llantas'
  | 'Otros Residuos Contaminantes';

export type EstadoIncidente = 'Pendiente' | 'En proceso' | 'Resuelto';

export type GravedadIncidente = 'Baja' | 'Media' | 'Alta' | 'Crítica';

export interface IncidenteCreatePayload {
  latitud: number;
  longitud: number;
  direccionReferencia: string;
  distrito: string;
  tipoResiduo: string;
  detalles: string;
  evidenciaUrl: string | null;
  dniReportante?: string | null;
}

export interface IncidenteUpdatePayload {
  estado: EstadoIncidente;
  observacionesFiscalizacion: string;
}

export interface SeguimientoItem {
  idSeguimiento: number;
  estadoAnterior?: string | null;
  estadoNuevo: string;
  usuarioEmail?: string | null;
  observaciones?: string | null;
  fechaCambio: string;
}

export interface Incidente {
  id: number;
  codigoAlerta: string;
  latitud: number;
  longitud: number;
  direccionReferencia: string;
  distrito: string;
  tipoResiduo: string;
  gravedad: GravedadIncidente | string;
  detalles: string;
  evidenciaUrl?: string | null;
  dniReportante?: string | null;
  fiscalizadorEmail?: string | null;
  estado: EstadoIncidente | string;
  fechaRegistro: string;
  fechaAtencion?: string | null;
  observacionesFiscalizacion?: string | null;
  tiempoRespuestaHoras?: number | null;
}

export interface IncidenteSeguimientoDetalle {
  incidente: Incidente;
  historial: SeguimientoItem[];
}

export interface CatalogoItem {
  id: number;
  nombre: string;
  extra?: string | null;
}

export interface CatalogosResponse {
  distritos: CatalogoItem[];
  tiposResiduo: CatalogoItem[];
  estados: CatalogoItem[];
  gravedades: CatalogoItem[];
}

export interface IncidenteFiltros {
  estado?: string;
  tipoResiduo?: string;
  distrito?: string;
}

export interface DashboardMetricas {
  totalAlertas: number;
  puntosCriticos: number;
  alertasAtendidas: number;
  tiempoPromedioRespuesta: string;
  alertasPendientes: number;
  alertasEnProceso: number;
  distribucionResiduos?: Record<string, number>;
  distribucionDistritos?: Record<string, number>;
}
