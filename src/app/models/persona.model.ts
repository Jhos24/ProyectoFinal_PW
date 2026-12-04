/**
 * Modelos de Personas (espejo de src/backend/schemas/personas.py)
 */
export interface Persona {
  dni: string;
  nombre: string;
  fechaNacimiento?: string;
  fecha_nacimiento?: string;
}

export interface PersonaCreatePayload {
  dni: string;
  nombre: string;
  fechaNacimiento: string;
}

export interface PersonaUpdatePayload {
  nombre: string;
  fechaNacimiento: string;
}
