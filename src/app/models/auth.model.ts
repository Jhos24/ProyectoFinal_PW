/**
 * Modelos de Autenticación (espejo de src/backend/schemas/auth.py)
 */
export interface UserCredentials {
  email: string;
  password: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  email: string;
  rol?: string;
  id_usuario?: number;
}

export interface CurrentUser {
  token: string | null;
  email: string | null;
  rol: string | null;
}

export type AppView = 'citizen' | 'seguimiento' | 'dashboard' | 'personas';
