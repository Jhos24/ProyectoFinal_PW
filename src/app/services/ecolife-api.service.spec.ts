import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EcolifeApiService } from './ecolife-api.service';

describe('EcolifeApiService', () => {
  let service: EcolifeApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [EcolifeApiService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(EcolifeApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should persist token, email and rol on login', async () => {
    const loginPromise = service.login('fiscalizador@ecolife.pe', 'Huancayo2026');

    const req = httpMock.expectOne((r) => r.url.endsWith('/auth/login'));
    expect(req.request.method).toBe('POST');
    req.flush({
      access_token: 'jwt-demo-token',
      token_type: 'bearer',
      email: 'fiscalizador@ecolife.pe',
      rol: 'Fiscalizador',
    });

    const res = await loginPromise;
    expect(res.access_token).toBe('jwt-demo-token');
    expect(service.getCurrentUser()).toEqual({
      token: 'jwt-demo-token',
      email: 'fiscalizador@ecolife.pe',
      rol: 'Fiscalizador',
    });

    service.logout();
    expect(service.getCurrentUser()).toEqual({ token: null, email: null, rol: null });
  });

  it('should attach Bearer token when updating incident status', async () => {
    localStorage.setItem('ecolife_token', 'jwt-demo-token');
    localStorage.setItem('ecolife_user_email', 'fiscalizador@ecolife.pe');

    const patchPromise = service.actualizarEstado(1, {
      estado: 'En proceso',
      observacionesFiscalizacion: 'Brigada enviada al sector.',
    });

    const req = httpMock.expectOne((r) => r.url.endsWith('/incidentes/1/estado'));
    expect(req.request.method).toBe('PATCH');
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-demo-token');
    req.flush({
      id: 1,
      codigoAlerta: 'ECO-HYO-1001',
      latitud: -12.0678,
      longitud: -75.2091,
      direccionReferencia: 'Av. Ferrocarril',
      distrito: 'Huancayo Centro',
      tipoResiduo: 'Plásticos y Microplásticos',
      gravedad: 'Media',
      detalles: 'Detalle prueba',
      estado: 'En proceso',
      fechaRegistro: '2026-12-03T10:00:00',
    });

    const updated = await patchPromise;
    expect(updated.estado).toBe('En proceso');
  });

  it('should list personas from /personas endpoint', async () => {
    const listPromise = service.listarPersonas();

    const req = httpMock.expectOne((r) => r.url.endsWith('/personas'));
    expect(req.request.method).toBe('GET');
    req.flush([{ dni: '12345678', nombre: 'Ana Torres', fechaNacimiento: '1990-05-17' }]);

    const personas = await listPromise;
    expect(personas.length).toBe(1);
    expect(personas[0]?.dni).toBe('12345678');
  });
});
