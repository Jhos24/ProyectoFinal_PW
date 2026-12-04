from __future__ import annotations

from datetime import datetime, timedelta
import logging
import time
from backend.db.bootstrap import initialize_database
from backend.db.connection import get_db_cursor
from backend.schemas.incidentes import (
    CatalogoItem,
    CatalogosOut,
    EstadoIncidente,
    GravedadIncidente,
    IncidenteCreate,
    IncidenteOut,
    SeguimientoOut,
    TipoResiduo,
)
from backend.services.exceptions import CatalogValueNotFoundError

logger = logging.getLogger(__name__)

_SELECT_DETALLE_SQL = """
    SELECT
        id, codigo_alerta, latitud, longitud, direccion_referencia,
        distrito, tipo_residuo, gravedad, estado, detalles, evidencia_url,
        dni_reportante, fiscalizador_email, fecha_registro, fecha_atencion,
        observaciones_fiscalizacion
    FROM dbo.vw_IncidentesDetalle
"""


class IncidenteRepository:
    """Acceso a datos de incidentes ambientales normalizados (3FN) en SQL Server."""

    def __init__(self, use_memory_only: bool = False) -> None:
        self._table_initialized = False
        self._db_available: bool | None = False if use_memory_only else None
        self._last_db_check: float = 0.0
        self._memory_only = use_memory_only
        self._memory_cache: list[IncidenteOut] = []
        self._memory_history: dict[int, list[SeguimientoOut]] = {}
        self._seed_initial_data()

    def _seed_initial_data(self) -> None:
        """Carga datos de demostración en memoria como respaldo ante indisponibilidad de BD."""
        base_time = datetime.now() - timedelta(days=2)
        demo_items = [
            IncidenteOut(
                id=1,
                codigo_alerta="ECO-HYO-1001",
                latitud=-12.0678,
                longitud=-75.2091,
                direccion_referencia="Av. Ferrocarril c/ Jr. Puno",
                distrito="Huancayo Centro",
                tipo_residuo=TipoResiduo.PLASTICOS,
                gravedad=GravedadIncidente.MEDIA,
                detalles="Acumulación de envases plásticos y bolsas que obstruyen la cuneta pluvial tras día de feria.",
                evidencia_url="https://images.unsplash.com/photo-1530587191325-3db32d826c18?auto=format&fit=crop&w=600&q=80",
                estado=EstadoIncidente.PENDIENTE,
                fecha_registro=base_time + timedelta(hours=3),
            ),
            IncidenteOut(
                id=2,
                codigo_alerta="ECO-HYO-1002",
                latitud=-12.0543,
                longitud=-75.2165,
                direccion_referencia="Riberas del Río Shullcas, altura Jr. Tarapacá",
                distrito="El Tambo",
                tipo_residuo=TipoResiduo.PELIGROSOS,
                gravedad=GravedadIncidente.CRITICA,
                detalles="Vertido clandestino de jeringas, apósitos y restos hospitalarios en el talud del río.",
                evidencia_url="https://images.unsplash.com/photo-1618477461853-cf6ed80faba5?auto=format&fit=crop&w=600&q=80",
                estado=EstadoIncidente.PENDIENTE,
                fecha_registro=base_time + timedelta(hours=8),
            ),
            IncidenteOut(
                id=3,
                codigo_alerta="ECO-HYO-1003",
                latitud=-12.0812,
                longitud=-75.1983,
                direccion_referencia="Av. 9 de Diciembre y Av. Próceres",
                distrito="Chilca",
                tipo_residuo=TipoResiduo.ESCOMBROS,
                gravedad=GravedadIncidente.ALTA,
                detalles="Descarga no autorizada de 2 camiones de desmonte y concreto obstruyendo la berma central.",
                evidencia_url="https://images.unsplash.com/photo-1590496793929-36417d3117de?auto=format&fit=crop&w=600&q=80",
                estado=EstadoIncidente.EN_PROCESO,
                fiscalizador_email="fiscalizador@ecolife.pe",
                fecha_registro=base_time + timedelta(hours=14),
                observaciones_fiscalizacion="Brigada de limpieza y volquete municipal asignados en ruta.",
            ),
            IncidenteOut(
                id=4,
                codigo_alerta="ECO-HYO-1004",
                latitud=-12.0421,
                longitud=-75.2289,
                direccion_referencia="Subida Quebrada Honda, vía a San Pedro",
                distrito="El Tambo",
                tipo_residuo=TipoResiduo.LLANTAS,
                gravedad=GravedadIncidente.ALTA,
                detalles="Más de 40 neumáticos fuera de uso abandonados en la quebrada con riesgo de quema ilegal.",
                evidencia_url="https://images.unsplash.com/photo-1578328819058-b69f3a3b0f6b?auto=format&fit=crop&w=600&q=80",
                estado=EstadoIncidente.RESUELTO,
                fiscalizador_email="fiscalizador@ecolife.pe",
                fecha_registro=base_time - timedelta(days=1),
                fecha_atencion=base_time - timedelta(days=1) + timedelta(hours=4),
                observaciones_fiscalizacion="Retiro completado por personal de medio ambiente y trasladado a centro de acopio.",
                tiempo_respuesta_horas=4.0,
            ),
        ]
        self._memory_cache = demo_items
        for item in demo_items:
            self._memory_history[item.id] = [
                SeguimientoOut(
                    id_seguimiento=item.id * 10,
                    estado_anterior=None,
                    estado_nuevo=EstadoIncidente.PENDIENTE.value,
                    observaciones="Registro inicial de Alerta Verde ciudadana.",
                    fecha_cambio=item.fecha_registro,
                )
            ]

    def ensure_table(self) -> bool:
        """Verifica que el esquema 3FN esté disponible en SQL Server."""
        if self._memory_only:
            return False
        if self._table_initialized and self._db_available:
            return True

        ahora = time.time()
        if self._db_available is False and (ahora - self._last_db_check < 45):
            return False

        self._last_db_check = ahora
        ok = initialize_database()
        self._table_initialized = ok
        self._db_available = ok
        return ok

    @staticmethod
    def _row_to_incidente(row) -> IncidenteOut:
        f_reg = row[13]
        f_ate = row[14]
        t_resp = None
        if f_ate and f_reg:
            delta = f_ate - f_reg
            t_resp = round(max(0.0, delta.total_seconds() / 3600), 2)
        return IncidenteOut(
            id=int(row[0]),
            codigo_alerta=str(row[1]),
            latitud=float(row[2]),
            longitud=float(row[3]),
            direccion_referencia=str(row[4]),
            distrito=str(row[5]),
            tipo_residuo=TipoResiduo(str(row[6])),
            gravedad=GravedadIncidente(str(row[7])),
            estado=EstadoIncidente(str(row[8])),
            detalles=str(row[9]),
            evidencia_url=str(row[10]) if row[10] else None,
            dni_reportante=str(row[11]).strip() if row[11] else None,
            fiscalizador_email=str(row[12]) if row[12] else None,
            fecha_registro=f_reg,
            fecha_atencion=f_ate,
            observaciones_fiscalizacion=str(row[15]) if row[15] else None,
            tiempo_respuesta_horas=t_resp,
        )

    def codigo_exists(self, codigo_alerta: str) -> bool:
        if self.ensure_table():
            try:
                with get_db_cursor() as cursor:
                    cursor.execute(
                        "SELECT 1 FROM dbo.IncidenteAmbiental WHERE codigo_alerta = ?",
                        (codigo_alerta,),
                    )
                    return cursor.fetchone() is not None
            except Exception as e:
                logger.warning("Fallo verificando código en SQL Server: %s", e)

        return any(i.codigo_alerta == codigo_alerta for i in self._memory_cache)

    def list(
        self,
        estado: str | None = None,
        tipo_residuo: str | None = None,
        distrito: str | None = None,
    ) -> list[IncidenteOut]:
        """Obtiene la lista de incidentes aplicando filtros opcionales."""
        if self.ensure_table():
            try:
                query = f"{_SELECT_DETALLE_SQL} WHERE 1=1"
                params: list[str] = []
                if estado:
                    query += " AND estado = ?"
                    params.append(estado)
                if tipo_residuo:
                    query += " AND tipo_residuo = ?"
                    params.append(tipo_residuo)
                if distrito:
                    query += " AND distrito = ?"
                    params.append(distrito)

                query += " ORDER BY fecha_registro DESC"

                with get_db_cursor() as cursor:
                    cursor.execute(query, tuple(params))
                    rows = cursor.fetchall()
                    return [self._row_to_incidente(row) for row in rows]
            except Exception as e:
                logger.warning("Fallo en consulta SQL Server list: %s. Usando memoria.", e)

        filtered = self._memory_cache
        if estado:
            filtered = [i for i in filtered if i.estado.value == estado]
        if tipo_residuo:
            filtered = [i for i in filtered if i.tipo_residuo.value == tipo_residuo]
        if distrito:
            filtered = [i for i in filtered if distrito.lower() in i.distrito.lower()]
        return sorted(filtered, key=lambda x: x.fecha_registro, reverse=True)

    def get_by_id(self, incidente_id: int) -> IncidenteOut | None:
        if self.ensure_table():
            try:
                with get_db_cursor() as cursor:
                    cursor.execute(
                        f"{_SELECT_DETALLE_SQL} WHERE id = ?",
                        (incidente_id,),
                    )
                    row = cursor.fetchone()
                    return self._row_to_incidente(row) if row else None
            except Exception as e:
                logger.warning("Fallo en consulta SQL Server get_by_id: %s", e)

        for item in self._memory_cache:
            if item.id == incidente_id:
                return item
        return None

    def get_by_codigo(self, codigo_alerta: str) -> IncidenteOut | None:
        codigo_clean = codigo_alerta.strip().upper()
        if self.ensure_table():
            try:
                with get_db_cursor() as cursor:
                    cursor.execute(
                        f"{_SELECT_DETALLE_SQL} WHERE UPPER(codigo_alerta) = ?",
                        (codigo_clean,),
                    )
                    row = cursor.fetchone()
                    return self._row_to_incidente(row) if row else None
            except Exception as e:
                logger.warning("Fallo en consulta SQL Server get_by_codigo: %s", e)

        for item in self._memory_cache:
            if item.codigo_alerta.upper() == codigo_clean:
                return item
        return None

    def get_historial(self, incidente_id: int) -> list[SeguimientoOut]:
        if self.ensure_table():
            try:
                with get_db_cursor() as cursor:
                    cursor.execute(
                        """
                        SELECT
                            s.idSeguimiento,
                            ea.nombre AS estado_anterior,
                            en.nombre AS estado_nuevo,
                            u.email AS usuario_email,
                            s.observaciones,
                            s.fechaCambio
                        FROM dbo.SeguimientoIncidente s
                        LEFT JOIN dbo.EstadoIncidente ea ON ea.idEstado = s.idEstadoAnterior
                        INNER JOIN dbo.EstadoIncidente en ON en.idEstado = s.idEstadoNuevo
                        LEFT JOIN dbo.Usuario u ON u.idUsuario = s.idUsuario
                        WHERE s.idIncidente = ?
                        ORDER BY s.fechaCambio ASC, s.idSeguimiento ASC
                        """,
                        (incidente_id,),
                    )
                    return [
                        SeguimientoOut(
                            id_seguimiento=int(r[0]),
                            estado_anterior=str(r[1]) if r[1] else None,
                            estado_nuevo=str(r[2]),
                            usuario_email=str(r[3]) if r[3] else None,
                            observaciones=str(r[4]) if r[4] else None,
                            fecha_cambio=r[5],
                        )
                        for r in cursor.fetchall()
                    ]
            except Exception as e:
                logger.warning("Fallo obteniendo historial en SQL Server: %s", e)

        return list(self._memory_history.get(incidente_id, []))

    def get_catalogos(self) -> CatalogosOut:
        if self.ensure_table():
            try:
                with get_db_cursor() as cursor:
                    cursor.execute(
                        "SELECT idDistrito, nombre, codigoUbigeo FROM dbo.Distrito WHERE activo = 1 ORDER BY nombre"
                    )
                    distritos = [
                        CatalogoItem(id=int(r[0]), nombre=str(r[1]), extra=str(r[2]))
                        for r in cursor.fetchall()
                    ]

                    cursor.execute(
                        """
                        SELECT tr.idTipoResiduo, tr.nombre, ng.nombre
                        FROM dbo.TipoResiduo tr
                        INNER JOIN dbo.NivelGravedad ng ON ng.idGravedad = tr.idGravedadDefault
                        ORDER BY tr.idTipoResiduo
                        """
                    )
                    tipos = [
                        CatalogoItem(id=int(r[0]), nombre=str(r[1]), extra=str(r[2]))
                        for r in cursor.fetchall()
                    ]

                    cursor.execute(
                        "SELECT idEstado, nombre, CAST(esEstadoFinal AS VARCHAR(1)) FROM dbo.EstadoIncidente ORDER BY ordenFlujo"
                    )
                    estados = [
                        CatalogoItem(id=int(r[0]), nombre=str(r[1]), extra=str(r[2]))
                        for r in cursor.fetchall()
                    ]

                    cursor.execute(
                        "SELECT idGravedad, nombre, colorHex FROM dbo.NivelGravedad ORDER BY nivelPrioridad"
                    )
                    gravedades = [
                        CatalogoItem(id=int(r[0]), nombre=str(r[1]), extra=str(r[2]))
                        for r in cursor.fetchall()
                    ]

                    return CatalogosOut(
                        distritos=distritos,
                        tipos_residuo=tipos,
                        estados=estados,
                        gravedades=gravedades,
                    )
            except Exception as e:
                logger.warning("Fallo leyendo catálogos desde SQL Server: %s", e)

        return CatalogosOut(
            distritos=[
                CatalogoItem(id=idx + 1, nombre=name)
                for idx, name in enumerate(
                    [
                        "Huancayo Centro",
                        "El Tambo",
                        "Chilca",
                        "Pilcomayo",
                        "San Agustín de Cajas",
                        "Huancán",
                    ]
                )
            ],
            tipos_residuo=[
                CatalogoItem(id=idx + 1, nombre=t.value)
                for idx, t in enumerate(TipoResiduo)
            ],
            estados=[
                CatalogoItem(id=idx + 1, nombre=e.value)
                for idx, e in enumerate(EstadoIncidente)
            ],
            gravedades=[
                CatalogoItem(id=idx + 1, nombre=g.value)
                for idx, g in enumerate(GravedadIncidente)
            ],
        )

    def create(
        self,
        datos: IncidenteCreate,
        codigo_alerta: str,
        gravedad: GravedadIncidente,
    ) -> IncidenteOut:
        """Inserta un nuevo reporte ciudadano normalizado en SQL Server."""
        fecha_ahora = datetime.now()

        if self.ensure_table():
            try:
                with get_db_cursor(commit=True) as cursor:
                    cursor.execute(
                        "SELECT idDistrito FROM dbo.Distrito WHERE nombre = ?",
                        (datos.distrito,),
                    )
                    dist_row = cursor.fetchone()
                    if not dist_row:
                        raise CatalogValueNotFoundError(
                            f"El distrito '{datos.distrito}' no existe en el catálogo."
                        )

                    cursor.execute(
                        "SELECT idTipoResiduo FROM dbo.TipoResiduo WHERE nombre = ?",
                        (datos.tipo_residuo.value,),
                    )
                    res_row = cursor.fetchone()
                    if not res_row:
                        raise CatalogValueNotFoundError(
                            f"El tipo de residuo '{datos.tipo_residuo.value}' no existe en el catálogo."
                        )

                    cursor.execute(
                        "SELECT idEstado FROM dbo.EstadoIncidente WHERE nombre = ?",
                        (EstadoIncidente.PENDIENTE.value,),
                    )
                    est_row = cursor.fetchone()
                    id_estado = int(est_row[0])

                    cursor.execute(
                        """
                        INSERT INTO dbo.IncidenteAmbiental (
                            codigo_alerta, latitud, longitud, direccion_referencia,
                            idDistrito, idTipoResiduo, idEstado, detalles, evidencia_url,
                            dniReportante, fecha_registro
                        )
                        OUTPUT INSERTED.id, INSERTED.fecha_registro
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            codigo_alerta,
                            datos.latitud,
                            datos.longitud,
                            datos.direccion_referencia,
                            int(dist_row[0]),
                            int(res_row[0]),
                            id_estado,
                            datos.detalles,
                            datos.evidencia_url,
                            datos.dni_reportante,
                            fecha_ahora,
                        ),
                    )
                    row = cursor.fetchone()
                    new_id = int(row[0])

                    cursor.execute(
                        """
                        INSERT INTO dbo.SeguimientoIncidente (
                            idIncidente, idEstadoAnterior, idEstadoNuevo, observaciones, fechaCambio
                        )
                        VALUES (?, NULL, ?, ?, ?)
                        """,
                        (
                            new_id,
                            id_estado,
                            "Registro inicial de Alerta Verde ciudadana.",
                            row[1],
                        ),
                    )

                created = self.get_by_id(new_id)
                if created:
                    return created
            except CatalogValueNotFoundError:
                raise
            except Exception as e:
                logger.warning("Fallo al insertar en SQL Server: %s. Almacenando en memoria.", e)

        new_id = (max([i.id for i in self._memory_cache], default=0)) + 1
        nuevo = IncidenteOut(
            id=new_id,
            codigo_alerta=codigo_alerta,
            latitud=datos.latitud,
            longitud=datos.longitud,
            direccion_referencia=datos.direccion_referencia,
            distrito=datos.distrito,
            tipo_residuo=datos.tipo_residuo,
            gravedad=gravedad,
            detalles=datos.detalles,
            evidencia_url=datos.evidencia_url,
            dni_reportante=datos.dni_reportante,
            estado=EstadoIncidente.PENDIENTE,
            fecha_registro=fecha_ahora,
        )
        self._memory_cache.insert(0, nuevo)
        self._memory_history[new_id] = [
            SeguimientoOut(
                id_seguimiento=new_id * 10,
                estado_anterior=None,
                estado_nuevo=EstadoIncidente.PENDIENTE.value,
                observaciones="Registro inicial de Alerta Verde ciudadana.",
                fecha_cambio=fecha_ahora,
            )
        ]
        return nuevo

    def update_status(
        self,
        incidente_id: int,
        nuevo_estado: EstadoIncidente,
        observaciones: str | None = None,
        id_usuario_fiscalizador: int | None = None,
        fiscalizador_email: str | None = None,
    ) -> IncidenteOut | None:
        """Actualiza el estado, observaciones y auditoría de un incidente."""
        fecha_atencion = datetime.now() if nuevo_estado == EstadoIncidente.RESUELTO else None

        if self.ensure_table():
            try:
                with get_db_cursor(commit=True) as cursor:
                    cursor.execute(
                        "SELECT idEstado FROM dbo.IncidenteAmbiental WHERE id = ?",
                        (incidente_id,),
                    )
                    actual_row = cursor.fetchone()
                    if not actual_row:
                        return None
                    id_estado_anterior = int(actual_row[0])

                    cursor.execute(
                        "SELECT idEstado FROM dbo.EstadoIncidente WHERE nombre = ?",
                        (nuevo_estado.value,),
                    )
                    nuevo_est_row = cursor.fetchone()
                    if not nuevo_est_row:
                        raise CatalogValueNotFoundError(
                            f"El estado '{nuevo_estado.value}' no existe en el catálogo."
                        )
                    id_estado_nuevo = int(nuevo_est_row[0])

                    cursor.execute(
                        """
                        UPDATE dbo.IncidenteAmbiental
                        SET idEstado = ?,
                            fecha_atencion = ?,
                            observaciones_fiscalizacion = COALESCE(?, observaciones_fiscalizacion),
                            idUsuarioFiscalizador = COALESCE(?, idUsuarioFiscalizador)
                        WHERE id = ?
                        """,
                        (
                            id_estado_nuevo,
                            fecha_atencion,
                            observaciones,
                            id_usuario_fiscalizador,
                            incidente_id,
                        ),
                    )

                    cursor.execute(
                        """
                        INSERT INTO dbo.SeguimientoIncidente (
                            idIncidente, idEstadoAnterior, idEstadoNuevo, idUsuario, observaciones
                        )
                        VALUES (?, ?, ?, ?, ?)
                        """,
                        (
                            incidente_id,
                            id_estado_anterior,
                            id_estado_nuevo,
                            id_usuario_fiscalizador,
                            observaciones,
                        ),
                    )

                return self.get_by_id(incidente_id)
            except CatalogValueNotFoundError:
                raise
            except Exception as e:
                logger.warning("Fallo al actualizar SQL Server: %s", e)

        for idx, item in enumerate(self._memory_cache):
            if item.id == incidente_id:
                t_resp = None
                if nuevo_estado == EstadoIncidente.RESUELTO:
                    f_ate = fecha_atencion or datetime.now()
                    delta = f_ate - item.fecha_registro
                    t_resp = round(max(0.0, delta.total_seconds() / 3600), 2)
                else:
                    f_ate = None

                actualizado = item.model_copy(
                    update={
                        "estado": nuevo_estado,
                        "fecha_atencion": f_ate,
                        "observaciones_fiscalizacion": observaciones
                        if observaciones is not None
                        else item.observaciones_fiscalizacion,
                        "fiscalizador_email": fiscalizador_email or item.fiscalizador_email,
                        "tiempo_respuesta_horas": t_resp,
                    }
                )
                self._memory_cache[idx] = actualizado
                hist = self._memory_history.setdefault(incidente_id, [])
                hist.append(
                    SeguimientoOut(
                        id_seguimiento=len(hist) + 1,
                        estado_anterior=item.estado.value,
                        estado_nuevo=nuevo_estado.value,
                        usuario_email=fiscalizador_email,
                        observaciones=observaciones,
                        fecha_cambio=datetime.now(),
                    )
                )
                return actualizado

        return None


incidente_repository = IncidenteRepository()
