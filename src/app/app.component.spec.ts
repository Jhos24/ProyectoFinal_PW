import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AppComponent } from './app.component';

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('should create the app and render all modular sections', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(fixture.componentInstance).toBeTruthy();
    expect(compiled.querySelector('#view-citizen')).toBeTruthy();
    expect(compiled.querySelector('#view-dashboard')).toBeTruthy();
    expect(compiled.querySelector('#view-personas')).toBeTruthy();
    expect(compiled.querySelector('header.navbar')).toBeTruthy();
  });

  it('should switch active view between citizen, dashboard and personas', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    fixture.detectChanges();

    expect(app.activeView()).toBe('citizen');

    app.activarVista('dashboard');
    fixture.detectChanges();
    expect(app.activeView()).toBe('dashboard');
    expect(fixture.nativeElement.querySelector('#view-dashboard.active-view')).toBeTruthy();

    app.activarVista('personas');
    fixture.detectChanges();
    expect(app.activeView()).toBe('personas');
    expect(fixture.nativeElement.querySelector('#view-personas.active-view')).toBeTruthy();
  });
});
