class PersonaNotFoundError(Exception):
    """Se lanza cuando no existe una persona con el DNI indicado."""

    def __init__(self, dni: str) -> None:
        self.dni = dni
        super().__init__(f"No se encontró ninguna persona con DNI {dni}.")


class PersonaAlreadyExistsError(Exception):
    """Se lanza al intentar crear una persona cuyo DNI ya está registrado."""

    def __init__(self, dni: str) -> None:
        self.dni = dni
        super().__init__(f"Ya existe una persona registrada con DNI {dni}.")


class IncidenteNotFoundError(Exception):
    """Se lanza cuando no se encuentra un incidente ambiental."""

    def __init__(self, identifier: int | str) -> None:
        self.identifier = identifier
        super().__init__(f"No se encontró el reporte ambiental ({identifier}).")


class InvalidStateTransitionError(Exception):
    """Se lanza cuando una transición de estado o regla de fiscalización es inválida."""

    def __init__(self, detail: str) -> None:
        super().__init__(detail)


class CatalogValueNotFoundError(Exception):
    """Se lanza cuando un valor de catálogo (distrito, residuo, estado) no existe."""

    def __init__(self, detail: str) -> None:
        super().__init__(detail)
