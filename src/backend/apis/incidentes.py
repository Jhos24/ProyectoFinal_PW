from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, Query, status

from backend.apis.auth import get_current_user
from backend.schemas.auth import UserResponse
from backend.schemas.incidentes import (
    CatalogosOut,
    DashboardMetricas,
    IncidenteCreate,
    IncidenteOut,
    IncidenteSeguimientoDetalle,
    IncidenteUpdate,
    SeguimientoOut,
)
from backend.services.incidentes import IncidenteService, incidente_service

router = APIRouter(prefix="/incidentes", tags=["incidentes"])


def get_incidente_service() -> IncidenteService:
    return incidente_service


ServiceDep = Annotated[IncidenteService, Depends(get_incidente_service)]


@router.post(
    "",
    response_model=IncidenteOut,
    status_code=status.HTTP_201_CREATED,
    summary="Registrar reporte ciudadano de Alerta Verde",
    description="Permite a los ciudadanos enviar un foco de contaminación con geolocalización, residuo y evidencia.",
)
def registrar_reporte(
    datos: IncidenteCreate,
    service: ServiceDep,
) -> IncidenteOut:
    return service.registrar_reporte(datos)


@router.get(
    "",
    response_model=list[IncidenteOut],
    summary="Listar incidentes ambientales",
    description="Retorna la bandeja de incidentes para el panel de fiscalización con filtros opcionales.",
)
def listar_incidentes(
    service: ServiceDep,
    estado: Annotated[str | None, Query(description="Filtrar por estado (Pendiente, En proceso, Resuelto)")] = None,
    tipo_residuo: Annotated[str | None, Query(description="Filtrar por tipo de residuo")] = None,
    distrito: Annotated[str | None, Query(description="Filtrar por distrito (El Tambo, Chilca, etc.)")] = None,
) -> list[IncidenteOut]:
    return service.listar_incidentes(estado=estado, tipo_residuo=tipo_residuo, distrito=distrito)


@router.get(
    "/catalogos",
    response_model=CatalogosOut,
    summary="Obtener catálogos normalizados (3FN)",
    description="Retorna los distritos, tipos de residuo, estados y niveles de gravedad desde SQL Server.",
)
def obtener_catalogos(service: ServiceDep) -> CatalogosOut:
    return service.obtener_catalogos()


@router.get(
    "/metricas/dashboard",
    response_model=DashboardMetricas,
    summary="Obtener métricas y KPIs del Centro de Monitoreo",
    description="Calcula en tiempo real Total Alertas, Puntos Críticos, Alertas Atendidas y Tiempo Promedio.",
)
def obtener_metricas(service: ServiceDep) -> DashboardMetricas:
    return service.obtener_metricas_dashboard()


@router.get(
    "/codigo/{codigo_alerta}",
    response_model=IncidenteSeguimientoDetalle,
    summary="Consultar incidente e historial por código de seguimiento",
    description="Permite a ciudadanos verificar el estado y trazabilidad de su reporte ECO-HYO-XXXX.",
)
def consultar_por_codigo(
    codigo_alerta: str,
    service: ServiceDep,
) -> IncidenteSeguimientoDetalle:
    return service.consultar_por_codigo(codigo_alerta)


@router.get(
    "/{id_incidente}/historial",
    response_model=list[SeguimientoOut],
    summary="Obtener historial de seguimiento de un incidente",
)
def obtener_historial(
    id_incidente: int,
    service: ServiceDep,
) -> list[SeguimientoOut]:
    return service.obtener_historial(id_incidente)


@router.get(
    "/{id_incidente}",
    response_model=IncidenteOut,
    summary="Obtener detalle de un incidente",
    description="Consulta la información completa de un incidente por su identificador.",
)
def obtener_incidente(
    id_incidente: int,
    service: ServiceDep,
) -> IncidenteOut:
    incidente = service.obtener_incidente(id_incidente)
    if not incidente:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No se encontró el reporte con ID {id_incidente}",
        )
    return incidente


@router.patch(
    "/{id_incidente}/estado",
    response_model=IncidenteOut,
    summary="Actualizar estado del incidente (Fiscalización)",
    description="Requiere sesión de fiscalizador (JWT). Permite cambiar estado y registrar acta en SeguimientoIncidente.",
)
def actualizar_estado(
    id_incidente: int,
    datos: IncidenteUpdate,
    service: ServiceDep,
    current_user: Annotated[UserResponse, Depends(get_current_user)],
) -> IncidenteOut:
    actualizado = service.actualizar_estado(
        id_incidente,
        datos,
        id_usuario_fiscalizador=current_user.id_usuario,
        fiscalizador_email=current_user.email,
    )
    if not actualizado:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No se encontró el reporte con ID {id_incidente}",
        )
    return actualizado
