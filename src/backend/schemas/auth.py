import re
from pydantic import BaseModel, ConfigDict, Field, field_validator


_EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]{2,}$")


class UserRegister(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    email: str = Field(..., min_length=5, max_length=150, examples=["usuario@ejemplo.com"])
    password: str = Field(..., min_length=6, max_length=100, examples=["Huancayo2026"])
    rol: str = Field(default="Fiscalizador", max_length=50)
    dni_persona: str | None = Field(default=None, pattern=r"^\d{8}$")

    @field_validator("email")
    @classmethod
    def validar_email(cls, value: str) -> str:
        normalized = value.strip().lower()
        if not _EMAIL_REGEX.match(normalized):
            raise ValueError("Ingresa un correo electrónico válido (ej. nombre@dominio.com).")
        return normalized

    @field_validator("password")
    @classmethod
    def validar_password_segura(cls, value: str) -> str:
        if len(value) < 6:
            raise ValueError("La contraseña debe tener al menos 6 caracteres.")
        if not any(c.isalpha() for c in value) or not any(c.isdigit() for c in value):
            raise ValueError("La contraseña debe incluir al menos una letra y un número.")
        return value

    @field_validator("rol")
    @classmethod
    def validar_rol(cls, value: str) -> str:
        allowed = {"Ciudadano", "Fiscalizador"}
        if value not in allowed:
            raise ValueError("Rol permitido para registro: Ciudadano o Fiscalizador.")
        return value


class UserLogin(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    email: str = Field(..., min_length=3, max_length=150, examples=["fiscalizador@ecolife.pe"])
    password: str = Field(..., min_length=1, examples=["Huancayo2026"])

    @field_validator("email")
    @classmethod
    def normalizar_email(cls, value: str) -> str:
        normalized = value.strip().lower()
        if not _EMAIL_REGEX.match(normalized):
            raise ValueError("Ingresa un correo electrónico válido.")
        return normalized


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    email: str
    rol: str = "Fiscalizador"
    id_usuario: int | None = None


class UserResponse(BaseModel):
    id_usuario: int
    email: str
    rol: str = "Fiscalizador"
    dni_persona: str | None = None
