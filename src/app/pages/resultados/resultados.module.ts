import { ResultadoConsumoComponent } from '../../shared/components/resultado-consumo.component';
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ModalEditarConsumoComponent } from '../../shared/components/modal-editar-consumo.component';
import { CamposEditarEnergiaComponent } from '../../shared/components/campos-editar-energia.component';
import { IonicModule } from '@ionic/angular/lazy';
import { RouterModule, Routes } from '@angular/router';
import { ResultadosPage } from './resultados.page';
import { SharedModule } from '../../shared/shared.module';

const routes: Routes = [
  {
    path: '',
    component: ResultadosPage
  }
];

@NgModule({
  imports: [
    ResultadoConsumoComponent,
    CommonModule,
    ModalEditarConsumoComponent,
    CamposEditarEnergiaComponent,
    IonicModule,
    SharedModule,
    RouterModule.forChild(routes)
  ],
  declarations: [ResultadosPage]
})
export class ResultadosPageModule {}
