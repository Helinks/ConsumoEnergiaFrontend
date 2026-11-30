import { mensajeErrorApi } from '../../services/mensaje-error-api';
import { CommonModule, registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ViewWillEnter } from '@ionic/angular';
import { map, Observable, Subscription, switchMap } from 'rxjs';
import { ApiService } from '../../services/api.service';
import { SharedModule } from '../../shared/shared.module';

import { HistorialService } from '../../services/historial.service';

registerLocaleData(localeEs);

interface FilaRecibo {
  id?: number;
  fechaCreacion?: string;
  total: number | string;
}

@Component({
  host: { '[class.consumo-gas]': 'esGas', '[class.consumo-energia]': '!esGas' },
  imports: [CommonModule, RouterLink, SharedModule],
  styleUrl: './lista-consumos.page.scss',
  templateUrl: './lista-consumos.page.html'
})
export class ListaConsumosPage implements ViewWillEnter {
  historial = inject(HistorialService);
  private carga?: Subscription;
  ionViewWillLeave() { this.carga?.unsubscribe(); }
  private api = inject(ApiService);
  private cdr = inject(ChangeDetectorRef);
  private route = inject(ActivatedRoute);

  recibos: FilaRecibo[] = [];
  loading = true;
  error = '';

  get esGas(): boolean {
    return this.route.snapshot.data['servicio'] === 'gas';
  }

  ionViewWillEnter(): void {
    this.loading = true;
    this.error = '';
    this.carga?.unsubscribe();
    if (this.historial.nativo) {
      this.carga = this.historial.cambios.pipe(switchMap(() => this.historial.listar(this.esGas))).subscribe({
        next: filas => { this.recibos = filas; this.loading = false; this.cdr.markForCheck(); },
        error: () => { this.error = 'No se pudo leer el historial local.'; this.loading = false; this.cdr.markForCheck(); }
      });
      void this.historial.actualizar();
      return;
    }
    const recibos: Observable<FilaRecibo[]> = this.esGas
      ? this.api.getRecibosGas().pipe(map((items) => items.map((item) => ({
          id: item.idReciboGas, fechaCreacion: item.fechaCreacion, total: item.precio
        }))))
      : this.api.getRecibos().pipe(map(({ message }) => (message || []).map((item) => ({
          id: item.idRecibo, fechaCreacion: item.fechaCreacion,
          total: item.precioTotal
        }))));

    this.carga = recibos.subscribe({
      next: (items) => {
        this.recibos = items;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (error) => {
        this.error = mensajeErrorApi(error, 'No se pudo cargar el historial de consumo.');
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }
}
