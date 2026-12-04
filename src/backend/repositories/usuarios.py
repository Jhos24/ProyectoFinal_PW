from typing import NamedTuple
from backend.db.connection import get_db_cursor


class UsuarioRecord(NamedTuple):
    id_usuario: int
    email: str
    password: str
    rol: str = "Fiscalizador"
    dni_persona: str | None = None


class UsuarioRepository:
    """Acceso a datos de la tabla Usuario (normalizada 3FN con Rol y Persona) en SQL Server."""

    def get_by_email(self, email: str) -> UsuarioRecord | None:
        with get_db_cursor() as cursor:
            cursor.execute(
                """
                SELECT u.idUsuario, u.email, u.password, r.nombre AS rol, u.dniPersona
                FROM dbo.Usuario u
                INNER JOIN dbo.Rol r ON r.idRol = u.idRol
                WHERE u.email = ? AND u.activo = 1
                """,
                (email.strip().lower(),),
            )
            row = cursor.fetchone()
            if row is None:
                return None
            return UsuarioRecord(
                id_usuario=int(row[0]),
                email=str(row[1]),
                password=str(row[2]),
                rol=str(row[3]),
                dni_persona=str(row[4]).strip() if row[4] else None,
            )

    def exists(self, email: str) -> bool:
        with get_db_cursor() as cursor:
            cursor.execute(
                "SELECT 1 FROM dbo.Usuario WHERE email = ?",
                (email.strip().lower(),),
            )
            return cursor.fetchone() is not None

    def create(
        self,
        email: str,
        password_hash: str,
        rol: str = "Fiscalizador",
        dni_persona: str | None = None,
    ) -> UsuarioRecord:
        with get_db_cursor(commit=True) as cursor:
            cursor.execute("SELECT idRol FROM dbo.Rol WHERE nombre = ?", (rol,))
            rol_row = cursor.fetchone()
            id_rol = int(rol_row[0]) if rol_row else 2

            cursor.execute(
                """
                INSERT INTO dbo.Usuario (email, password, idRol, dniPersona)
                OUTPUT INSERTED.idUsuario, INSERTED.email, INSERTED.password, INSERTED.dniPersona
                VALUES (?, ?, ?, ?)
                """,
                (email.strip().lower(), password_hash, id_rol, dni_persona),
            )
            row = cursor.fetchone()
            return UsuarioRecord(
                id_usuario=int(row[0]),
                email=str(row[1]),
                password=str(row[2]),
                rol=rol,
                dni_persona=str(row[3]).strip() if row[3] else None,
            )


usuario_repository = UsuarioRepository()
