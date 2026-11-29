import { mensajeErrorApi } from '../../services/mensaje-error-api';
import { Component, input, output, signal, inject, OnInit, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ModalEditarConsumoComponent } from './modal-editar-consumo.component';
import { ApiService, ReciboGas } from '../../services/api.service';

@Component({
  selector: 'app-editar-recibo-gas',
  imports: [FormsModule, ModalEditarConsumoComponent],
  template: `
    <app-modal-editar-consumo titulo="Editar consumo de gas" [esGas]="true" [guardando]="saving()"
      (guardar)="guardar($event)" (cerrado)="cerrado.emit()">
      <p class="modal-subtitle">Valores generales</p>
      <div class="inputs-grid-modal">
        <label>Valor del recibo
          <input class="custom-input" type="number" min="0.01" max="99999999.99" step="0.01" required [(ngModel)]="precio" [disabled]="saving()">
        </label>
      </div>
      <div class="apartments-modal-grid">
        @for (consumo of consumos; track consumo.idApartamento) {
          <div class="apartment-card-modal">
            <h3>{{ consumo.apartamento || ('Apartamento ' + consumo.idApartamento) }}</h3>
            @if (consumo.responsable) {
              <p class="tenant-modal-name">Responsable: <strong>{{ consumo.responsable }}</strong></p>
            }
            <label class="reading-hint">Habitantes
              <input class="custom-input" type="number" min="1" max="2147483647" step="1" required [(ngModel)]="consumo.cantidadHabitantes" [disabled]="saving()">
            </label>
          </div>
        }
      </div>
      @if (error()) { <p role="alert">{{ error() }}</p> }
    </app-modal-editar-consumo>
  `
})
export class EditarReciboGasComponent implements OnInit {
  recibo = input.required<ReciboGas>();
  actualizado = output<ReciboGas>();
  cerrado = output<void>();

  private api = inject(ApiService);
  private modal = viewChild.required(ModalEditarConsumoComponent);
  saving = signal(false);
  error = signal('');
  precio = 0;
  consumos: ReciboGas['consumos'] = [];

  ngOnInit(): void {
    this.precio = Number(this.recibo().precio);
    this.consumos = this.recibo().consumos.map((consumo) => ({ ...consumo }));
  }

  guardar(form: HTMLFormElement): void {
    if (this.saving() || !form.reportValidity()) return;

    const apartamentos = this.consumos.map(({ idApartamento, cantidadHabitantes }) => ({
      idApartamento, cantidadHabitantes
    }));
    this.saving.set(true);
    this.error.set('');
    this.api.editarReciboGas(this.recibo().idReciboGas, { precio: this.precio, apartamentos }).subscribe({
      next: (actualizado) => {
        const anteriores = new Map(this.consumos.map((consumo) => [consumo.idApartamento, consumo]));
        this.saving.set(false);
        this.actualizado.emit({
          ...this.recibo(),
          ...actualizado,
          consumos: actualizado.consumos.map((consumo) => ({ ...anteriores.get(consumo.idApartamento), ...consumo }))
        });
        void this.modal().cerrar('guardado');
      },
      error: (error) => {
        this.saving.set(false);
        this.error.set(mensajeErrorApi(error, 'No se pudo actualizar el recibo de gas.'));
      }
    });
  }
}
