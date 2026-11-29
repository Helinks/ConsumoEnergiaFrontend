import { mensajeErrorApi } from '../../services/mensaje-error-api';
import { ResultadoConsumoComponent } from '../../shared/components/resultado-consumo.component';
import { Component, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ViewWillEnter } from '@ionic/angular';
import { ApiService, Apartamento, ReciboGas } from '../../services/api.service';
import { UiFeedbackService } from '../../services/ui-feedback.service';

import { CommonModule } from '@angular/common';
import { NumeroConMilesDirective } from '../../shared/numero-con-miles.directive';
import { FormsModule } from '@angular/forms';
import { SharedModule } from '../../shared/shared.module';
import { EditarReciboGasComponent } from '../../shared/components/editar-recibo-gas.component';

@Component({
  host: { '[class.consumo-gas]': 'esGas', '[class.consumo-energia]': '!esGas' },
  imports: [ResultadoConsumoComponent, CommonModule, FormsModule, NumeroConMilesDirective, SharedModule, EditarReciboGasComponent],
  templateUrl: './formulario-consumo.page.html',
  styleUrl: './formulario-consumo.page.scss'
})
export class FormularioConsumoPage implements ViewWillEnter {
  valorRecibo = '';
  showingSummary = false;
  editando = false;
  recibo?: ReciboGas;

  apartments: Apartamento[] = [];
  loading: boolean = true;
  errorCarga = '';
  submitting: boolean = false;

  kwConsumidos: string = '';
  precioEnergiaConsumida: string = '';
  precioAseo: string = '';

  contadores: Record<number, string> = {};

  constructor(
    private route: ActivatedRoute,
    private apiService: ApiService,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private uiFeedback: UiFeedbackService
  ) {}

  get esGas(): boolean {
    return this.route.snapshot.data['servicio'] === 'gas';
  }

  get apartamentosOcupados(): Apartamento[] {
    return this.apartments.filter((apt) => apt.idRol === 2 || (this.esGas && apt.idRol === 1));
  }

  ionViewWillEnter() {
    this.valorRecibo = '';
    this.showingSummary = false;
    this.editando = false;
    this.recibo = undefined;
    this.contadores = {};
    this.kwConsumidos = '';
    this.precioEnergiaConsumida = '';
    this.precioAseo = '';
    this.cdr.markForCheck();
    this.fetchApartments();
  }

  fetchApartments() {
    this.loading = true;
    this.errorCarga = '';
    this.cdr.markForCheck();
    this.apiService.getApartamentosCalcular().subscribe({
      next: (data) => {
        if (Array.isArray(data.message)) {
          this.apartments = data.message;
          const initial: Record<number, string> = {};
          data.message.forEach((apt) => {
            initial[apt.idApartamento] = '';
          });
          this.contadores = initial;
        }
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.apartments = [];
        this.errorCarga = mensajeErrorApi(err, 'No se pudieron consultar los apartamentos.');
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }

  private esNumeroPositivo(value: string | number | null | undefined): boolean {
    const num = Number(value);
    return /^\d*(?:\.\d+)?$/.test(String(value ?? '')) && Number.isFinite(num) && num > 0;
  }

  async handleCalculate() {
    if (this.submitting) return;
    if (this.esGas) return this.guardarRecibo();

    const generalesValidos = [
      this.kwConsumidos,
      this.precioEnergiaConsumida,
      this.precioAseo
    ].every((value) => this.esNumeroPositivo(value));

    if (!generalesValidos) {
      await this.uiFeedback.showAlert('Datos incompletos', 'Ingresa valores numéricos mayores a 0 en KW y precios.');
      return;
    }

    const tenantApartments = this.apartments.filter((apt) => apt.idRol === 2);
    if (tenantApartments.length === 0) {
      await this.uiFeedback.showAlert(
        'Sin apartamentos ocupados',
        'No hay apartamentos con inquilinos asignados para calcular el consumo.'
      );
      return;
    }

    const allTenantsHaveReading = tenantApartments.every((apt) =>
      this.esNumeroPositivo(this.contadores[apt.idApartamento])
    );

    if (!allTenantsHaveReading) {
      await this.uiFeedback.showAlert('Lecturas pendientes', 'Ingresa las lecturas de todos los apartamentos.');
      return;
    }

    const numeroContador = this.apartments
      .slice()
      .sort((a, b) => a.idApartamento - b.idApartamento)
      .map((apt) => Number(this.contadores[apt.idApartamento] || 0));

    this.submitting = true;
    this.cdr.markForCheck();

    this.apiService
      .crearRecibo({
        kwConsumidos: Number(this.kwConsumidos),
        precioEnergiaConsumida: Number(this.precioEnergiaConsumida),
        precioAseo: Number(this.precioAseo),
        lecturas: this.contadores,
        numeroContador
      })
      .subscribe({
        next: async (result) => {
          this.submitting = false;
          this.kwConsumidos = '';
          this.precioEnergiaConsumida = '';
          this.precioAseo = '';
          this.contadores = {};
          this.cdr.markForCheck();
          await this.uiFeedback.showToast('Cálculo registrado exitosamente', 'success');
          this.router.navigate(['/resultados'], {
            queryParams: { reciboId: result.reciboId }
          });
        },
        error: async (err) => {
          this.submitting = false;
          this.cdr.markForCheck();
          console.error(err);
          await this.uiFeedback.showAlert('Error al calcular', mensajeErrorApi(err, 'Ocurrió un error al procesar el cálculo.'));
        }
      });
  }

  get apartamentosResumen() {
    return (this.recibo?.consumos || []).map((consumo) => ({
      ...consumo,
      descripcion: this.apartments.find((item) => item.idApartamento === consumo.idApartamento)?.descripcion || `Apartamento ${consumo.idApartamento}`,
      nombreResponsable: this.apartments.find((item) => item.idApartamento === consumo.idApartamento)?.nombres ||
        this.apartments.find((item) => item.idApartamento === consumo.idApartamento)?.responsable_nombre || ''
    }));
  }

  async guardarRecibo(): Promise<void> {
    if (this.submitting) return;
    const valor = Number(this.valorRecibo);
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(String(valor)) || valor <= 0) {
      await this.uiFeedback.showAlert('Dato requerido', 'Ingresa un valor del recibo mayor a cero, con hasta ocho dígitos y dos decimales.');
      return;
    }
    if (this.apartamentosOcupados.length === 0) {
      await this.uiFeedback.showAlert('Sin apartamentos ocupados', 'No hay apartamentos ocupados para calcular.');
      return;
    }
    if (this.apartamentosOcupados.some((apartamento) =>
      !Number.isInteger(Number(this.contadores[apartamento.idApartamento])) ||
      Number(this.contadores[apartamento.idApartamento]) <= 0 ||
      Number(this.contadores[apartamento.idApartamento]) > 2147483647
    )) {
      await this.uiFeedback.showAlert('Datos incompletos', 'Ingresa un número entero de habitantes mayor a cero en cada apartamento.');
      return;
    }

    const apartamentos = this.apartamentosOcupados.map((apartamento) => ({
      idApartamento: apartamento.idApartamento,
      cantidadHabitantes: Number(this.contadores[apartamento.idApartamento])
    }));
    this.submitting = true;
    this.cdr.markForCheck();
    this.apiService.crearReciboGas({ precio: valor, apartamentos }).subscribe({
      next: async (recibo) => {
        this.recibo = recibo;
        this.valorRecibo = '';
        this.contadores = {};
        this.showingSummary = true;
        this.submitting = false;
        this.cdr.markForCheck();
        await this.uiFeedback.showToast('Recibo de gas guardado', 'success');
      },
      error: async (error) => {
        this.submitting = false;
        this.cdr.markForCheck();
        await this.uiFeedback.showAlert('Error al guardar', mensajeErrorApi(error, 'No se pudo guardar el recibo de gas.'));
      }
    });
  }

  get reciboParaEditar(): ReciboGas | undefined {
    if (!this.recibo) return undefined;
    return {
      ...this.recibo,
      consumos: this.apartamentosResumen.map(({ descripcion, nombreResponsable, ...consumo }) => ({
        ...consumo, apartamento: descripcion, responsable: nombreResponsable
      }))
    };
  }

  salir(): void {
    this.router.navigate(['/calcular-consumo']);
  }
}
