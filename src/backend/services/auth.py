from fastapi import HTTPException, status
from backend.core.security import (
    create_access_token,
    hash_password,
    verify_password,
)
from backend.repositories.personas import PersonaRepository, persona_repository
from backend.repositories.usuarios import UsuarioRepository, usuario_repository
from backend.schemas.auth import Token, UserLogin, UserRegister, UserResponse


class AuthService:
    """Reglas de negocio para registro y autenticación con Argon2 y JWT."""

    def __init__(
        self,
        repository: UsuarioRepository | None = None,
        personas_repo: PersonaRepository | None = None,
    ) -> None:
        self._repo = repository or usuario_repository
        self._personas_repo = personas_repo or persona_repository

    def registrar(self, datos: UserRegister) -> Token:
        if self._repo.exists(datos.email):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="El correo electrónico ya se encuentra registrado.",
            )

        if datos.dni_persona and not self._personas_repo.exists(datos.dni_persona):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"El DNI {datos.dni_persona} no está registrado en el padrón de personas.",
            )

        hashed = hash_password(datos.password)
        if datos.rol == "Fiscalizador" and datos.dni_persona is None:
            usuario = self._repo.create(datos.email, hashed)
        else:
            usuario = self._repo.create(
                datos.email,
                hashed,
                rol=datos.rol,
                dni_persona=datos.dni_persona,
            )

        token = create_access_token(
            {"sub": usuario.email, "uid": usuario.id_usuario, "rol": usuario.rol}
        )
        return Token(
            access_token=token,
            email=usuario.email,
            rol=usuario.rol,
            id_usuario=usuario.id_usuario,
        )

    def login(self, datos: UserLogin) -> Token:
        usuario = self._repo.get_by_email(datos.email)
        if usuario is None or not verify_password(datos.password, usuario.password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Credenciales incorrectas (correo o contraseña inválidos).",
            )

        token = create_access_token(
            {"sub": usuario.email, "uid": usuario.id_usuario, "rol": usuario.rol}
        )
        return Token(
            access_token=token,
            email=usuario.email,
            rol=usuario.rol,
            id_usuario=usuario.id_usuario,
        )

    def obtener_perfil(self, email: str) -> UserResponse:
        usuario = self._repo.get_by_email(email)
        if usuario is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Usuario no encontrado.",
            )
        return UserResponse(
            id_usuario=usuario.id_usuario,
            email=usuario.email,
            rol=usuario.rol,
            dni_persona=usuario.dni_persona,
        )


auth_service = AuthService()
