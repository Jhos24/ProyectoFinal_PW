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

  it('should persist token and email on login', async () => {
    const loginPromise = service.login('fiscalizador@ecolife.pe', 'Huancayo2026');

    const req = httpMock.expectOne((r) => r.url.endsWith('/auth/login'));
    expect(req.request.method).toBe('POST');
    req.flush({
      access_token: 'jwt-demo-token',
      token_type: 'bearer',
      email: 'fiscalizador@ecolife.pe',
    });

    const res = await loginPromise;
    expect(res.access_token).toBe('jwt-demo-token');
    expect(service.getCurrentUser()).toEqual({
      token: 'jwt-demo-token',
      email: 'fiscalizador@ecolife.pe',
    });

    service.logout();
    expect(service.getCurrentUser()).toEqual({ token: null, email: null });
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
