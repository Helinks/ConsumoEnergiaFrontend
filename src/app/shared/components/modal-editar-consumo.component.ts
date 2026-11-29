import { Component, ViewEncapsulation, input, output, viewChild } from '@angular/core';
import { IonModal, IonicModule } from '@ionic/angular/lazy';

@Component({
  selector: 'app-modal-editar-consumo',
  imports: [IonicModule],
  encapsulation: ViewEncapsulation.None,
  styleUrl: './modal-editar-consumo.component.scss',
  template: `
    <ion-modal class="modal-editar-consumo" [class.consumo-gas]="esGas()" [isOpen]="true" [canDismiss]="puedeCerrar"
      aria-labelledby="titulo-editar-consumo" (didDismiss)="cerrado.emit()">
      <ng-template>
        <form class="custom-modal" (submit)="enviar($event)" novalidate ngNoForm>
          <div class="modal-header">
            <h2 id="titulo-editar-consumo">{{ titulo() }}</h2>
            <button type="button" class="close-btn" aria-label="Cerrar" (click)="cerrar()" [disabled]="guardando()">×</button>
          </div>
          <div class="modal-body"><ng-content /></div>
          <div class="modal-footer">
            <button type="button" class="secondary-button" (click)="cerrar()" [disabled]="guardando()">Cancelar</button>
            <button type="submit" class="primary-button" [disabled]="guardando()">
              {{ guardando() ? 'Guardando…' : 'Guardar cambios' }}
            </button>
          </div>
        </form>
      </ng-template>
    </ion-modal>
  `
})
export class ModalEditarConsumoComponent {
  titulo = input.required<string>();
  guardando = input(false);
  esGas = input(false);
  guardar = output<HTMLFormElement>();
  cerrado = output<void>();

  private modal = viewChild.required(IonModal);
  puedeCerrar = async (_data?: unknown, role?: string) => role === 'guardado' || !this.guardando();

  cerrar(role?: string): Promise<boolean> {
    return this.modal().dismiss(undefined, role);
  }

  enviar(event: SubmitEvent): void {
    event.preventDefault();
    if (!this.guardando()) this.guardar.emit(event.target as HTMLFormElement);
  }
}
