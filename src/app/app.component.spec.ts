import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AppComponent } from './app.component';
import { routes } from './app.routes';

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('should create the app and render navbar and router-outlet', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(fixture.componentInstance).toBeTruthy();
    expect(compiled.querySelector('header.navbar')).toBeTruthy();
    expect(compiled.querySelector('router-outlet')).toBeTruthy();
    expect(compiled.querySelector('#toggle-citizen-view')).toBeTruthy();
    expect(compiled.querySelector('#toggle-seguimiento-view')).toBeTruthy();
    expect(compiled.querySelector('#toggle-dashboard-view')).toBeTruthy();
    expect(compiled.querySelector('#toggle-personas-view')).toBeTruthy();
  });

  it('should navigate across citizen, seguimiento, fiscalizacion and personas routes', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const router = TestBed.inject(Router);
    fixture.detectChanges();

    await router.navigateByUrl('/ciudadano');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#view-citizen')).toBeTruthy();

    await router.navigateByUrl('/seguimiento');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#view-seguimiento')).toBeTruthy();

    await router.navigateByUrl('/fiscalizacion');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#view-dashboard')).toBeTruthy();

    await router.navigateByUrl('/personas');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#view-personas')).toBeTruthy();
  });
});
