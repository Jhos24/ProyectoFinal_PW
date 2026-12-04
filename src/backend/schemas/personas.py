from datetime import date
import re

from pydantic import BaseModel, ConfigDict, Field, field_validator
from pydantic.alias_generators import to_camel

_NOMBRE_REGEX = re.compile(r"^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s.'-]+$")


def _validar_nombre_persona(value: str) -> str:
    clean = " ".join(value.split())
    if len(clean) < 2:
        raise ValueError("El nombre completo debe tener al menos 2 caracteres.")
    if not _NOMBRE_REGEX.match(clean):
        raise ValueError("El nombre solo puede contener letras, espacios y signos básicos (. ' -).")
    return clean


def _validar_fecha_nacimiento(value: date) -> date:
    if value > date.today():
        raise ValueError("La fecha de nacimiento no puede ser una fecha futura.")
    if value < date(1900, 1, 1):
        raise ValueError("La fecha de nacimiento debe ser posterior a 1900-01-01.")
    return value


class PersonaBase(BaseModel):
    model_config = ConfigDict(
        str_strip_whitespace=True,
        populate_by_name=True,
        alias_generator=to_camel,
    )

    dni: str = Field(
        ...,
        pattern=r"^\d{8}$",
        description="Documento Nacional de Identidad (8 dígitos).",
        examples=["12345678"],
    )
    nombre: str = Field(..., min_length=2, max_length=100, examples=["Ana Torres"])
    fecha_nacimiento: date = Field(..., examples=["1990-05-17"])

    @field_validator("nombre")
    @classmethod
    def check_nombre(cls, value: str) -> str:
        return _validar_nombre_persona(value)

    @field_validator("fecha_nacimiento")
    @classmethod
    def check_fecha_nacimiento(cls, value: date) -> date:
        return _validar_fecha_nacimiento(value)


class PersonaCreate(PersonaBase):
    """Datos necesarios para crear una persona."""


class PersonaUpdate(BaseModel):
    """Datos modificables de una persona (el DNI no se puede cambiar)."""

    model_config = ConfigDict(
        str_strip_whitespace=True,
        populate_by_name=True,
        alias_generator=to_camel,
    )

    nombre: str = Field(..., min_length=2, max_length=100, examples=["Ana Torres"])
    fecha_nacimiento: date = Field(..., examples=["1990-05-17"])

    @field_validator("nombre")
    @classmethod
    def check_nombre(cls, value: str) -> str:
        return _validar_nombre_persona(value)

    @field_validator("fecha_nacimiento")
    @classmethod
    def check_fecha_nacimiento(cls, value: date) -> date:
        return _validar_fecha_nacimiento(value)


class Persona(PersonaBase):
    """Representación de una persona almacenada."""
