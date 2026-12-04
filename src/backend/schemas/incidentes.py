from datetime import datetime
from enum import Enum
from pydantic import BaseModel, ConfigDict, Field, field_validator
from pydantic.alias_generators import to_camel


class TipoResiduo(str, Enum):
    PLASTICOS = "Plásticos y Microplásticos"
    ESCOMBROS = "Escombros y Construcción"
    ORGANICOS = "Orgánicos y Agrícolas"
    PELIGROSOS = "Residuos Peligrosos y Hospitalarios"
    DOMICILIARIOS = "Basura Domiciliaria Voluminosa"
    LLANTAS = "Neumáticos y Llantas"
    OTROS = "Otros Residuos Contaminantes"


class EstadoIncidente(str, Enum):
    PENDIENTE = "Pendiente"
    EN_PROCESO = "En proceso"
    RESUELTO = "Resuelto"


class GravedadIncidente(str, Enum):
    BAJA = "Baja"
    MEDIA = "Media"
    ALTA = "Alta"
    CRITICA = "Crítica"


DISTRITOS_VALIDOS = {
    "Huancayo Centro",
    "El Tambo",
    "Chilca",
    "Pilcomayo",
    "San Agustín de Cajas",
    "Huancán",
}


class IncidenteBase(BaseModel):
    model_config = ConfigDict(
        str_strip_whitespace=True,
        populate_by_name=True,
        alias_generator=to_camel,
    )

    latitud: float = Field(
        ...,
        ge=-90.0,
        le=90.0,
        description="Latitud GPS del foco contaminante.",
        examples=[-12.0653],
    )
    longitud: float = Field(
        ...,
        ge=-180.0,
        le=180.0,
        description="Longitud GPS del foco contaminante.",
        examples=[-75.2049],
    )
    direccion_referencia: str = Field(
        ...,
        min_length=3,
        max_length=255,
        description="Dirección o punto de referencia en Huancayo.",
        examples=["Av. Ferrocarril c/ Jr. Puno, Huancayo Centro"],
    )
    distrito: str = Field(
        default="Huancayo Centro",
        min_length=2,
        max_length=100,
        description="Distrito del foco (El Tambo, Chilca, Huancayo Centro, Pilcomayo, etc.).",
        examples=["Huancayo Centro"],
    )
    tipo_residuo: TipoResiduo = Field(
        ...,
        description="Categoría del residuo contaminante identificado.",
        examples=[TipoResiduo.PLASTICOS],
    )
    detalles: str = Field(
        ...,
        min_length=5,
        max_length=1500,
        description="Descripción detallada de la contaminación y su impacto.",
        examples=["Acumulación excesiva de plásticos y botellas tapando la cuneta de desagüe fluvial."],
    )
    evidencia_url: str | None = Field(
        default=None,
        description="URL o Data URI (base64) de la fotografía de evidencia.",
    )
    dni_reportante: str | None = Field(
        default=None,
        pattern=r"^\d{8}$",
        description="DNI opcional del ciudadano reportante registrado en el padrón.",
        examples=["71234567"],
    )

    @field_validator("distrito")
    @classmethod
    def normalizar_distrito(cls, value: str) -> str:
        clean = " ".join(value.split())
        if clean.lower() == "huancayo":
            clean = "Huancayo Centro"
        if clean not in DISTRITOS_VALIDOS:
            valid_list = ", ".join(sorted(DISTRITOS_VALIDOS))
            raise ValueError(f"Distrito no reconocido. Opciones válidas: {valid_list}.")
        return clean

    @field_validator("direccion_referencia")
    @classmethod
    def validar_direccion(cls, value: str) -> str:
        clean = " ".join(value.split())
        if len(clean) < 3:
            raise ValueError("La dirección o referencia debe tener al menos 3 caracteres.")
        return clean

    @field_validator("detalles")
    @classmethod
    def validar_detalles(cls, value: str) -> str:
        clean = value.strip()
        if len(clean) < 5 or not any(ch.isalnum() for ch in clean):
            raise ValueError("Describe el incidente con al menos 5 caracteres alfanuméricos.")
        return clean

    @field_validator("evidencia_url")
    @classmethod
    def validar_evidencia_url(cls, value: str | None) -> str | None:
        if value is None or value == "":
            return None
        if not (
            value.startswith("https://")
            or value.startswith("http://")
            or value.startswith("data:image/")
        ):
            raise ValueError(
                "La evidencia debe ser una URL http(s) válida o una imagen en base64 (data:image/...)."
            )
        if len(value) > 5_000_000:
            raise ValueError("La imagen de evidencia excede el tamaño permitido.")
        return value


class IncidenteCreate(IncidenteBase):
    """Datos enviados por el ciudadano en el formulario Alerta Verde."""


class IncidenteUpdate(BaseModel):
    """Datos actualizables desde el Panel de Fiscalización."""

    model_config = ConfigDict(
        str_strip_whitespace=True,
        populate_by_name=True,
        alias_generator=to_camel,
    )

    estado: EstadoIncidente | None = Field(
        default=None,
        description="Nuevo estado del incidente.",
    )
    observaciones_fiscalizacion: str | None = Field(
        default=None,
        max_length=1000,
        description="Comentarios, orden de remediación o resolución del fiscalizador.",
    )


class SeguimientoOut(BaseModel):
    """Registro de auditoría de cambio de estado en SeguimientoIncidente."""

    model_config = ConfigDict(
        str_strip_whitespace=True,
        populate_by_name=True,
        alias_generator=to_camel,
    )

    id_seguimiento: int
    estado_anterior: str | None = None
    estado_nuevo: str
    usuario_email: str | None = None
    observaciones: str | None = None
    fecha_cambio: datetime


class IncidenteOut(IncidenteBase):
    """Respuesta con la información completa del incidente."""

    id: int = Field(..., description="Identificador único en base de datos.")
    codigo_alerta: str = Field(..., description="Código cívico legible de seguimiento (ej. ECO-HYO-1001).")
    gravedad: GravedadIncidente = Field(
        default=GravedadIncidente.MEDIA,
        description="Nivel de gravedad asignado según el tipo de residuo.",
    )
    estado: EstadoIncidente = Field(
        default=EstadoIncidente.PENDIENTE,
        description="Estado actual del reporte ambiental.",
    )
    fiscalizador_email: str | None = Field(
        default=None,
        description="Correo del fiscalizador que atendió el incidente.",
    )
    fecha_registro: datetime = Field(..., description="Fecha y hora de creación del reporte.")
    fecha_atencion: datetime | None = Field(
        default=None,
        description="Fecha y hora en que fue marcado como Resuelto.",
    )
    observaciones_fiscalizacion: str | None = Field(
        default=None,
        description="Notas del equipo de fiscalización ambiental.",
    )
    tiempo_respuesta_horas: float | None = Field(
        default=None,
        description="Tiempo en horas desde el registro hasta la atención.",
    )


class IncidenteSeguimientoDetalle(BaseModel):
    """Respuesta consolidada para seguimiento ciudadano por código."""

    model_config = ConfigDict(
        str_strip_whitespace=True,
        populate_by_name=True,
        alias_generator=to_camel,
    )

    incidente: IncidenteOut
    historial: list[SeguimientoOut] = Field(default_factory=list)


class CatalogoItem(BaseModel):
    model_config = ConfigDict(
        str_strip_whitespace=True,
        populate_by_name=True,
        alias_generator=to_camel,
    )

    id: int
    nombre: str
    extra: str | None = None


class CatalogosOut(BaseModel):
    model_config = ConfigDict(
        str_strip_whitespace=True,
        populate_by_name=True,
        alias_generator=to_camel,
    )

    distritos: list[CatalogoItem]
    tipos_residuo: list[CatalogoItem]
    estados: list[CatalogoItem]
    gravedades: list[CatalogoItem]


class DashboardMetricas(BaseModel):
    """Métricas KPI para el Centro de Monitoreo de Fiscalización."""

    model_config = ConfigDict(
        str_strip_whitespace=True,
        populate_by_name=True,
        alias_generator=to_camel,
    )

    total_alertas: int = Field(..., description="Total de alertas recibidas.")
    puntos_criticos: int = Field(..., description="Alertas pendientes con gravedad Alta o Crítica.")
    alertas_atendidas: int = Field(..., description="Total de alertas resueltas.")
    tiempo_promedio_respuesta: str = Field(..., description="Tiempo promedio de remediación (ej: '3.8 horas').")
    alertas_pendientes: int = Field(..., description="Alertas pendientes de inspección.")
    alertas_en_proceso: int = Field(..., description="Alertas actualmente bajo intervención.")
    distribucion_residuos: dict[str, int] = Field(default_factory=dict)
    distribucion_distritos: dict[str, int] = Field(default_factory=dict)
