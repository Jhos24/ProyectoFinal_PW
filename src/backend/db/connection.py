from contextlib import contextmanager
from typing import Any, Generator
import pyodbc

from backend.core.config import db_settings


def _connect_with_fallback(conn_str: str) -> pyodbc.Connection:
    """Intenta conectar con la cadena principal y fallbacks locales estándar de SQL Server."""
    try:
        return pyodbc.connect(conn_str, timeout=5)
    except Exception as primary_error:
        if db_settings.server in (".", "localhost", "127.0.0.1"):
            for instance in (r".\SQLEXPRESS", r".\SQL2025"):
                alt_conn = conn_str.replace(
                    f"SERVER={db_settings.server};", f"SERVER={instance};"
                )
                try:
                    return pyodbc.connect(alt_conn, timeout=5)
                except Exception:
                    pass
        raise primary_error


def get_db_connection() -> pyodbc.Connection:
    """Abre y retorna una conexión directa pyodbc a SQL Server."""
    return _connect_with_fallback(db_settings.connection_string)


@contextmanager
def get_db_cursor(commit: bool = False) -> Generator[pyodbc.Cursor, None, None]:
    """Context manager para ejecutar operaciones con pyodbc sin ORM.

    Garantiza el cierre adecuado del cursor y de la conexión, y realiza commit
    o rollback automáticamente si se solicita.
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        yield cursor
        if commit:
            conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()


def check_connection() -> dict[str, Any]:
    """Verifica la conectividad con SQL Server ejecutando una consulta simple."""
    with get_db_cursor() as cursor:
        cursor.execute("SELECT @@VERSION AS version, DB_NAME() AS current_db")
        row = cursor.fetchone()
        return {
            "status": "connected",
            "database": row.current_db if row else None,
            "version": row.version if row else None,
        }
