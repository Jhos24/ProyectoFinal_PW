"""Inicializador idempotente del esquema 3FN y datos semilla en SQL Server."""

from datetime import date, datetime, timedelta
from pathlib import Path
import logging
import re
import pyodbc

from backend.core.config import db_settings
from backend.core.security import hash_password
from backend.db.connection import _connect_with_fallback, get_db_cursor

logger = logging.getLogger(__name__)

SCHEMA_SQL_PATH = Path(__file__).resolve().parent / "schema_ecolife_3fn.sql"


def ensure_database_exists() -> None:
    """Crea la base de datos configurada si aún no existe en la instancia SQL Server."""
    db_name = db_settings.database
    if not db_name or not re.fullmatch(r"[A-Za-z0-9_]+", db_name):
        raise ValueError(f"Nombre de base de datos inválido: {db_name!r}")

    master_conn_str = db_settings.connection_string.replace(
        f"DATABASE={db_name};", "DATABASE=master;"
    )
    conn = _connect_with_fallback(master_conn_str)
    conn.autocommit = True
    try:
        cursor = conn.cursor()
        try:
            cursor.execute(
                f"IF DB_ID(N'{db_name}') IS NULL CREATE DATABASE [{db_name}];"
            )
        finally:
            cursor.close()
    finally:
        conn.close()


def apply_3fn_schema() -> None:
    """Ejecuta el script DDL 3FN sobre la base de datos configurada."""
    ensure_database_exists()
    sql_text = SCHEMA_SQL_PATH.read_text(encoding="utf-8")

    # Reemplazar EcoLifeDB fijo por el nombre configurado en .env si difiere
    db_name = db_settings.database
    sql_text = sql_text.replace("N'EcoLifeDB'", f"N'{db_name}'")
    sql_text = sql_text.replace("CREATE DATABASE EcoLifeDB;", f"CREATE DATABASE [{db_name}];")
    sql_text = sql_text.replace("USE EcoLifeDB;", f"USE [{db_name}];")

    batches = [
        b.strip()
        for b in re.split(r"(?im)^\s*GO\s*$", sql_text)
        if b.strip()
    ]

    with get_db_cursor(commit=True) as cursor:
        for batch in batches:
            cursor.execute(batch)


def seed_demo_data() -> None:
    """Inserta datos de demostración coherentes y normalizados (3FN) si las tablas están vacías."""
    with get_db_cursor(commit=True) as cursor:
        # 1. Personas iniciales
        cursor.execute("SELECT COUNT(*) FROM dbo.Persona")
        if cursor.fetchone()[0] == 0:
            personas = [
                ("44556677", "Carlos Mendoza Quispe", date(1988, 4, 12)),
                ("71234567", "Lucia Fernandez Rojas", date(1995, 9, 23)),
                ("48123456", "Marco Antonio Perez Huaman", date(1991, 1, 18)),
                ("72345678", "Valeria Castro Chavez", date(1998, 11, 5)),
            ]
            for dni, nombre, fnac in personas:
                cursor.execute(
                    "INSERT INTO dbo.Persona (dni, nombre, fechaNacimiento) VALUES (?, ?, ?)",
                    (dni, nombre, fnac),
                )

        # 2. Usuario fiscalizador de demostración
        cursor.execute(
            "SELECT idUsuario FROM dbo.Usuario WHERE email = ?",
            ("fiscalizador@ecolife.pe",),
        )
        fisc_row = cursor.fetchone()
        if fisc_row is None:
            cursor.execute("SELECT idRol FROM dbo.Rol WHERE nombre = N'Fiscalizador'")
            rol_row = cursor.fetchone()
            id_rol = int(rol_row[0]) if rol_row else 2
            cursor.execute(
                """
                INSERT INTO dbo.Usuario (email, password, idRol, dniPersona)
                OUTPUT INSERTED.idUsuario
                VALUES (?, ?, ?, ?)
                """,
                (
                    "fiscalizador@ecolife.pe",
                    hash_password("Huancayo2026"),
                    id_rol,
                    "44556677",
                ),
            )
            fisc_id = int(cursor.fetchone()[0])
        else:
            fisc_id = int(fisc_row[0])

        # 3. Incidentes ambientales iniciales (usando FKs de Distrito, TipoResiduo, EstadoIncidente)
        cursor.execute("SELECT COUNT(*) FROM dbo.IncidenteAmbiental")
        if cursor.fetchone()[0] == 0:
            base_time = datetime.now() - timedelta(days=2)

            cursor.execute("SELECT nombre, idDistrito FROM dbo.Distrito")
            distritos = {row[0]: int(row[1]) for row in cursor.fetchall()}

            cursor.execute("SELECT nombre, idTipoResiduo FROM dbo.TipoResiduo")
            residuos = {row[0]: int(row[1]) for row in cursor.fetchall()}

            cursor.execute("SELECT nombre, idEstado FROM dbo.EstadoIncidente")
            estados = {row[0]: int(row[1]) for row in cursor.fetchall()}

            demo_incidentes = [
                (
                    "ECO-HYO-1001",
                    -12.0678,
                    -75.2091,
                    "Av. Ferrocarril c/ Jr. Puno",
                    "Huancayo Centro",
                    "Plásticos y Microplásticos",
                    "Pendiente",
                    "Acumulación de envases plásticos y bolsas que obstruyen la cuneta pluvial tras día de feria.",
                    "https://images.unsplash.com/photo-1530587191325-3db32d826c18?auto=format&fit=crop&w=600&q=80",
                    "71234567",
                    None,
                    base_time + timedelta(hours=3),
                    None,
                    None,
                ),
                (
                    "ECO-HYO-1002",
                    -12.0543,
                    -75.2165,
                    "Riberas del Río Shullcas, altura Jr. Tarapacá",
                    "El Tambo",
                    "Residuos Peligrosos y Hospitalarios",
                    "Pendiente",
                    "Vertido clandestino de jeringas, apósitos y restos hospitalarios en el talud del río.",
                    "https://images.unsplash.com/photo-1618477461853-cf6ed80faba5?auto=format&fit=crop&w=600&q=80",
                    "48123456",
                    None,
                    base_time + timedelta(hours=8),
                    None,
                    None,
                ),
                (
                    "ECO-HYO-1003",
                    -12.0812,
                    -75.1983,
                    "Av. 9 de Diciembre y Av. Próceres",
                    "Chilca",
                    "Escombros y Construcción",
                    "En proceso",
                    "Descarga no autorizada de 2 camiones de desmonte y concreto obstruyendo la berma central.",
                    "https://images.unsplash.com/photo-1590496793929-36417d3117de?auto=format&fit=crop&w=600&q=80",
                    "72345678",
                    fisc_id,
                    base_time + timedelta(hours=14),
                    None,
                    "Brigada de limpieza y volquete municipal asignados en ruta.",
                ),
                (
                    "ECO-HYO-1004",
                    -12.0421,
                    -75.2289,
                    "Subida Quebrada Honda, vía a San Pedro",
                    "El Tambo",
                    "Neumáticos y Llantas",
                    "Resuelto",
                    "Más de 40 neumáticos fuera de uso abandonados en la quebrada con riesgo de quema ilegal.",
                    "https://images.unsplash.com/photo-1578328819058-b69f3a3b0f6b?auto=format&fit=crop&w=600&q=80",
                    "71234567",
                    fisc_id,
                    base_time - timedelta(days=1),
                    base_time - timedelta(days=1) + timedelta(hours=4),
                    "Retiro completado por personal de medio ambiente y trasladado a centro de acopio.",
                ),
                (
                    "ECO-HYO-1005",
                    -12.0734,
                    -75.2072,
                    "Exteriores Mercado Mayorista, Av. Huancavelica",
                    "Huancayo Centro",
                    "Orgánicos y Agrícolas",
                    "Resuelto",
                    "Cúmulo de residuos vegetales y cáscaras en descomposición generando lixiviados y malos olores.",
                    "https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=600&q=80",
                    "48123456",
                    fisc_id,
                    base_time - timedelta(days=1) + timedelta(hours=6),
                    base_time - timedelta(days=1) + timedelta(hours=9),
                    "Lavado y desinfección de calzada realizado con cisternas municipales.",
                ),
                (
                    "ECO-HYO-1006",
                    -12.0589,
                    -75.2410,
                    "Margen izquierda Río Mantaro, Puente Comuneros II",
                    "Pilcomayo",
                    "Basura Domiciliaria Voluminosa",
                    "Pendiente",
                    "Microbasural espontáneo con bolsas de residuos domiciliarios y colchones cerca al puente.",
                    "https://images.unsplash.com/photo-1605600659908-0ef719419d41?auto=format&fit=crop&w=600&q=80",
                    "72345678",
                    None,
                    base_time + timedelta(hours=22),
                    None,
                    None,
                ),
            ]

            for (
                codigo,
                lat,
                lng,
                direccion,
                dist_nombre,
                res_nombre,
                est_nombre,
                detalles,
                evidencia,
                dni_rep,
                id_fisc,
                f_reg,
                f_ate,
                obs,
            ) in demo_incidentes:
                cursor.execute(
                    """
                    INSERT INTO dbo.IncidenteAmbiental (
                        codigo_alerta, latitud, longitud, direccion_referencia,
                        idDistrito, idTipoResiduo, idEstado, detalles, evidencia_url,
                        dniReportante, idUsuarioFiscalizador, fecha_registro,
                        fecha_atencion, observaciones_fiscalizacion
                    )
                    OUTPUT INSERTED.id
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        codigo,
                        lat,
                        lng,
                        direccion,
                        distritos[dist_nombre],
                        residuos[res_nombre],
                        estados[est_nombre],
                        detalles,
                        evidencia,
                        dni_rep,
                        id_fisc,
                        f_reg,
                        f_ate,
                        obs,
                    ),
                )
                inc_id = int(cursor.fetchone()[0])
                cursor.execute(
                    """
                    INSERT INTO dbo.SeguimientoIncidente (
                        idIncidente, idEstadoAnterior, idEstadoNuevo, idUsuario, observaciones, fechaCambio
                    )
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (
                        inc_id,
                        None,
                        estados["Pendiente"],
                        None,
                        "Registro inicial de Alerta Verde ciudadana.",
                        f_reg,
                    ),
                )
                if est_nombre != "Pendiente":
                    cursor.execute(
                        """
                        INSERT INTO dbo.SeguimientoIncidente (
                            idIncidente, idEstadoAnterior, idEstadoNuevo, idUsuario, observaciones, fechaCambio
                        )
                        VALUES (?, ?, ?, ?, ?, ?)
                        """,
                        (
                            inc_id,
                            estados["Pendiente"],
                            estados[est_nombre],
                            id_fisc,
                            obs,
                            f_ate or (f_reg + timedelta(hours=2)),
                        ),
                    )


def initialize_database() -> bool:
    """Inicializa el esquema 3FN y datos semilla. Retorna True si SQL Server está operativo."""
    try:
        apply_3fn_schema()
        seed_demo_data()
        return True
    except pyodbc.Error as exc:
        logger.warning("No se pudo inicializar SQL Server (%s).", exc)
        return False
    except Exception as exc:
        logger.warning("Error inesperado inicializando SQL Server (%s).", exc)
        return False


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    ok = initialize_database()
    print("SQL Server 3FN inicializado:", ok)
