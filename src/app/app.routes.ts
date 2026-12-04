import { Routes } from '@angular/router';
import { CiudadanoComponent } from './components/ciudadano/ciudadanocomponent';
import { SeguimientoComponent } from './components/seguimiento/seguimientocomponent';
import { FiscalizacionComponent } from './components/fiscalizacion/fiscalizacioncomponent';
import { PersonasComponent } from './components/personas/personascomponent';

export const routes: Routes = [
  { path: '', redirectTo: 'ciudadano', pathMatch: 'full' },
  {
    path: 'ciudadano',
    component: CiudadanoComponent,
    title: 'ECOLIFE | Reporte Ciudadano',
  },
  {
    path: 'seguimiento',
    component: SeguimientoComponent,
    title: 'ECOLIFE | Seguimiento de Alerta',
  },
  {
    path: 'fiscalizacion',
    component: FiscalizacionComponent,
    title: 'ECOLIFE | Panel de Fiscalización',
  },
  {
    path: 'personas',
    component: PersonasComponent,
    title: 'ECOLIFE | Directorio de Personas',
  },
  { path: '**', redirectTo: 'ciudadano' },
];
