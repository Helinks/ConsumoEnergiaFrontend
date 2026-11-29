import { CommonModule } from '@angular/common';
import { Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Consumo } from '../../services/api.service';

export interface DatosEdicionEnergia {
  editKwConsumidos: string;
  editPrecioEnergiaConsumida: string;
  editPrecioAseo: string;
  editLecturas: Record<number, string>;
}

@Component({
  selector: 'app-campos-editar-energia',
  imports: [CommonModule, FormsModule],
  templateUrl: './campos-editar-energia.component.html'
})
export class CamposEditarEnergiaComponent {
  datos = input.required<DatosEdicionEnergia>();
  consumos = input.required<Consumo[]>();
}
