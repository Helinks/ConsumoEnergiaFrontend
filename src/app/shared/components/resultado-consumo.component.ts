import { CommonModule } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { Consumo, Recibo, ReciboGas } from '../../services/api.service';
import { SharedModule } from '../shared.module';

import { CompartirTarjetaService } from '../../services/compartir-tarjeta.service';

@Component({
  selector: 'app-resultado-consumo',
  imports: [CommonModule, SharedModule],
  templateUrl: './resultado-consumo.component.html',
  styleUrl: '../../pages/resultados/resultados.page.scss',
  styles: [':host { display: block; }']
})
export class ResultadoConsumoComponent {
  compartible = input(false);
  compartir = inject(CompartirTarjetaService);
  gas = input<ReciboGas>();
  energia = input<Recibo>();
  consumos = input<Consumo[]>([]);
  totalesHistorial = input<{ consumo: number; aseo: number; final: number }>();

  get totalHabitantes(): number {
    return this.gas()?.consumos.reduce((total, item) => total + Number(item.cantidadHabitantes), 0) ?? 0;
  }

  get precioKW(): number {
    return Number(this.energia()?.precioKw || 0);
  }
}
