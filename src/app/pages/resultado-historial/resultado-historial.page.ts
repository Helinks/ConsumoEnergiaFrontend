import { mensajeErrorApi } from '../../services/mensaje-error-api';
import { CommonModule } from '@angular/common';
import { SharedModule } from '../../shared/shared.module';
import { ResultadoConsumoComponent } from '../../shared/components/resultado-consumo.component';
import { EditarReciboGasComponent } from '../../shared/components/editar-recibo-gas.component';
import { ModalEditarConsumoComponent } from '../../shared/components/modal-editar-consumo.component';
import { CamposEditarEnergiaComponent, DatosEdicionEnergia } from '../../shared/components/campos-editar-energia.component';
import { Component, inject, ChangeDetectorRef, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ViewWillEnter, ViewWillLeave } from '@ionic/angular';
import { catchError, forkJoin, of, switchMap, Subscription } from 'rxjs';
import { ApiService, Consumo, Recibo, ReciboGas } from '../../services/api.service';
import { UiFeedbackService } from '../../services/ui-feedback.service';

import { HistorialService } from '../../services/historial.service';

@Component({
  host: { '[class.consumo-gas]': 'esGas', '[class.consumo-energia]': '!esGas' },
  imports: [CommonModule, RouterLink, SharedModule, ResultadoConsumoComponent, EditarReciboGasComponent, ModalEditarConsumoComponent, CamposEditarEnergiaComponent],
  selector: 'app-resultado-historial',
  templateUrl: './resultado-historial.page.html',
  styleUrl: '../resultados/resultados.page.scss'
})
export class ResultadoHistorialPage implements ViewWillEnter, ViewWillLeave {
  historial = inject(HistorialService);
  reciboId?: number;
  recibo?: Recibo;
  reciboGas?: ReciboGas;
  private carga?: Subscription;
  private parametros?: Subscription;

  get esGas(): boolean {
    return this.route.snapshot.data['servicio'] === 'gas';
  }

  get rutaHistorial(): string {
    return this.esGas ? '/historial-consumo-gas' : '/historial-consumo-energia';
  }
  consumos: Consumo[] = [];
  loading: boolean = true;
  saving: boolean = false;
  error: string = '';
  isLatestRecibo: boolean = false;
  showEditModal: boolean = false;
  private editModal = viewChild(ModalEditarConsumoComponent);
  totales: { totalConsumo: number; totalAseo: number; totalFinal: number } | null = null;

  datosEdicion: DatosEdicionEnergia = {
    editKwConsumidos: '',
    editPrecioEnergiaConsumida: '',
    editPrecioAseo: '',
    editLecturas: {}
  };


  get totalConsumo(): number {
    return (
      this.totales?.totalConsumo ??
      this.consumos.reduce((sum, c) => sum + Number(c.precioConsumo || 0), 0)
    );
  }

  get totalAseo(): number {
    return (
      this.totales?.totalAseo ??
      this.consumos.reduce((sum, c) => sum + Number(c.precioAseo || 0), 0)
    );
  }

  get totalFinal(): number {
    return (
      this.totales?.totalFinal ??
      this.consumos.reduce((sum, c) => sum + Number(c.precioConsumoFinal || 0), 0)
    );
  }

  constructor(
    private route: ActivatedRoute,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef,
    private uiFeedback: UiFeedbackService
  ) {}

  ionViewWillEnter(): void {
    this.parametros?.unsubscribe();
    this.parametros = this.route.queryParamMap.subscribe((params) => {
      this.showEditModal = false;
      this.reciboId = Number(params.get('reciboId'));
      this.fetchData();
    });
  }

  ionViewWillLeave(): void {
    this.parametros?.unsubscribe();
    this.carga?.unsubscribe();
  }

  fetchData(): void {
    this.carga?.unsubscribe();
    const id = this.reciboId;
    this.isLatestRecibo = false;
    this.error = '';
    if (!id || !Number.isSafeInteger(id) || id < 1) {
      this.error = 'El identificador del recibo es inválido.';
      this.loading = false;
      this.cdr.markForCheck();
      return;
    }

    if (this.historial.nativo) {
      this.carga = this.historial.cambios.pipe(switchMap(() => this.historial.detalle(this.esGas,id))).subscribe({
        next: fila => {
          this.loading = false;
          this.error = fila ? '' : 'Detalle pendiente de descarga.';
          this.reciboGas = fila?.datos.gas;
          this.recibo = fila?.datos.energia;
          this.consumos = fila?.datos.consumos?.message ?? [];
          this.totales = fila?.datos.consumos?.totales ?? null;
          this.isLatestRecibo = fila?.ultimo ?? false;
          this.cdr.markForCheck();
        },
        error: error => this.mostrarErrorCarga(error)
      });
      void this.historial.actualizar();
      return;
    }
    this.loading = true;
    this.cdr.markForCheck();
    if (this.esGas) {
      this.carga = forkJoin({
        recibo: this.apiService.getReciboGas(id),
        lista: this.apiService.getRecibosGas().pipe(catchError(() => of([])))
      }).subscribe({
        next: ({ recibo, lista }) => {
          this.reciboGas = recibo;
          this.isLatestRecibo = lista[0]?.idReciboGas === id;
          this.loading = false;
          this.cdr.markForCheck();
        },
        error: (error) => this.mostrarErrorCarga(error)
      });
      return;
    }

    this.carga = forkJoin({
      recibosList: this.apiService.getRecibos(),
      resRecibo: this.apiService.getReciboPorId(id),
      resConsumos: this.apiService.getConsumosDeRecibo(id)
    }).subscribe({
      next: ({ recibosList, resRecibo, resConsumos }) => {
        this.recibo = resRecibo.message;
        this.consumos = resConsumos.message || [];
        this.totales = resConsumos.totales ?? null;
        this.isLatestRecibo = recibosList.message?.[0]?.idRecibo === id;

        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (error) => this.mostrarErrorCarga(error)
    });
  }

  private mostrarErrorCarga(error: unknown): void {
    this.error = mensajeErrorApi(error, 'No se pudo consultar el recibo.');
    this.loading = false;
    this.cdr.markForCheck();
  }

  openEditModal() {
    if (this.esGas) {
      this.showEditModal = this.isLatestRecibo && Boolean(this.reciboGas?.consumos.length);
      return;
    }
    if (!this.recibo || !this.isLatestRecibo) return;
    this.datosEdicion.editKwConsumidos = String(this.recibo.kwConsumidos || '');
    this.datosEdicion.editPrecioEnergiaConsumida = String(this.recibo.precioEnergiaConsumida || '');
    this.datosEdicion.editPrecioAseo = String(this.recibo.precioAseo || '');

    const initial: Record<number, string> = {};
    this.consumos.forEach((c) => {
      if (c.idRol === 2) {
        initial[c.Apartamento_idApartamento] = String(c.kw || '');
      }
    });
    this.datosEdicion.editLecturas = initial;
    this.showEditModal = true;
    this.cdr.markForCheck();
  }

  closeEditModal() {
    if (this.saving) return;
    this.showEditModal = false;
    this.cdr.markForCheck();
  }

  private esNumeroPositivo(value: string | number | null | undefined): boolean {
    const num = Number(value);
    return Number.isFinite(num) && num > 0;
  }

  async saveEditConsumo() {
    if (this.saving || !this.recibo?.idRecibo || !this.isLatestRecibo) return;

    const generalesValidos = [
      this.datosEdicion.editKwConsumidos,
      this.datosEdicion.editPrecioEnergiaConsumida,
      this.datosEdicion.editPrecioAseo
    ].every((value) => this.esNumeroPositivo(value));

    if (!generalesValidos) {
      await this.uiFeedback.showAlert('Datos incompletos', 'Ingresa valores numéricos mayores a 0 en KW y precios.');
      return;
    }

    const tenantConsumos = this.consumos.filter((c) => c.idRol === 2);
    if (tenantConsumos.length === 0) {
      await this.uiFeedback.showAlert(
        'Sin apartamentos ocupados',
        'No hay consumos de inquilinos para editar en este recibo.'
      );
      return;
    }

    const allTenantsHaveReading = tenantConsumos.every((c) =>
      this.esNumeroPositivo(this.datosEdicion.editLecturas[c.Apartamento_idApartamento])
    );

    if (!allTenantsHaveReading) {
      await this.uiFeedback.showAlert('Lecturas incompletas', 'Ingresa las lecturas de todos los apartamentos.');
      return;
    }

    // El back espera el arreglo en el orden de los apartamentos (idApartamento ASC).
    const numeroContador = this.consumos
      .slice()
      .sort((a, b) => a.Apartamento_idApartamento - b.Apartamento_idApartamento)
      .map((c) =>
        c.idRol === 2 ? Number(this.datosEdicion.editLecturas[c.Apartamento_idApartamento]) : 0
      );

    this.saving = true;
    this.cdr.markForCheck();

    this.apiService
      .editarConsumo(this.recibo.idRecibo, {
        kwConsumidos: Number(this.datosEdicion.editKwConsumidos),
        precioEnergiaConsumida: Number(this.datosEdicion.editPrecioEnergiaConsumida),
        precioAseo: Number(this.datosEdicion.editPrecioAseo),
        lecturas: this.datosEdicion.editLecturas,
        numeroContador
      })
      .subscribe({
        next: async () => {
          this.saving = false;
          await this.editModal()?.cerrar('guardado');
          this.datosEdicion = { editKwConsumidos: '', editPrecioEnergiaConsumida: '', editPrecioAseo: '', editLecturas: {} };
          this.fetchData();
          this.cdr.markForCheck();
          await this.uiFeedback.showToast('Valores actualizados correctamente', 'success');
        },
        error: async (err) => {
          this.saving = false;
          this.cdr.markForCheck();
          console.error(err);
          await this.uiFeedback.showAlert('Error', mensajeErrorApi(err, 'Error al actualizar el consumo'));
        }
      });
  }
}
