import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';
import { PendingChangesGuard } from './guards/pending-changes.guard';

const routes: Routes = [
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },
  {
    path: 'dashboard',
    loadChildren: () => import('./pages/dashboard/dashboard.module').then(m => m.DashboardPageModule)
  },
  {
    path: 'calcular-consumo',
    loadComponent: () => import('./pages/calcular-consumo/calcular-consumo.page').then(m => m.CalcularConsumoPage)
  },
  {
    path: 'calcular-consumo-energia',
    data: { servicio: 'energia' },
    loadComponent: () => import('./pages/calcular-consumo/formulario-consumo.page').then(m => m.FormularioConsumoPage)
  },
  {
    path: 'calcular-gas',
    data: { servicio: 'gas' },
    loadComponent: () => import('./pages/calcular-consumo/formulario-consumo.page').then(m => m.FormularioConsumoPage)
  },
  {
    path: 'resultados',
    loadChildren: () => import('./pages/resultados/resultados.module').then(m => m.ResultadosPageModule),
    canDeactivate: [PendingChangesGuard]
  },
  {
    path: 'inquilinos',
    loadChildren: () => import('./pages/gestionar-inquilinos/gestionar-inquilinos.module').then(m => m.GestionarInquilinosPageModule)
  },
  {
    path: 'apartamentos',
    loadChildren: () => import('./pages/gestionar-apartamentos/gestionar-apartamentos.module').then(m => m.GestionarApartamentosPageModule)
  },
  {
    path: 'historial',
    redirectTo: 'historial-consumo',
    pathMatch: 'full'
  },
  {
    path: 'historial-consumo',
    loadComponent: () => import('./pages/historial-consumo/historial-consumo.page').then(m => m.HistorialConsumoPage)
  },
  {
    path: 'historial-consumo-energia',
    data: { servicio: 'energia' },
    loadComponent: () => import('./pages/historial-consumo/lista-consumos.page').then(m => m.ListaConsumosPage)
  },
  {
    path: 'historial-consumo-gas',
    data: { servicio: 'gas' },
    loadComponent: () => import('./pages/historial-consumo/lista-consumos.page').then(m => m.ListaConsumosPage)
  },
  {
    path: 'resultado-historial-gas',
    data: { servicio: 'gas' },
    loadComponent: () => import('./pages/resultado-historial/resultado-historial.page').then(m => m.ResultadoHistorialPage)
  },
  {
    path: 'resultado-historial',
    data: { servicio: 'energia' },
    loadComponent: () => import('./pages/resultado-historial/resultado-historial.page').then(m => m.ResultadoHistorialPage)
  },
  {
    path: '**',
    redirectTo: 'dashboard'
  }
];

@NgModule({
  imports: [
    RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })
  ],
  exports: [RouterModule]
})
export class AppRoutingModule {}
