import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ViewWillEnter } from '@ionic/angular';
import { forkJoin } from 'rxjs';
import { ApiService, Consumo, Recibo } from '../../services/api.service';
import { UiFeedbackService } from '../../services/ui-feedback.service';

@Component({
  selector: 'app-resultado-historial',
  templateUrl: './resultado-historial.page.html',
  styleUrls: ['./resultado-historial.page.scss'],
  standalone: false
})
export class ResultadoHistorialPage implements OnInit, ViewWillEnter {
  reciboId?: number;
  recibo?: Recibo;
  consumos: Consumo[] = [];
  loading: boolean = true;
  saving: boolean = false;
  error: string = '';
  isLatestRecibo: boolean = false;
  showEditModal: boolean = false;
  totales: { totalConsumo: number; totalAseo: number; totalFinal: number } | null = null;

  editKwConsumidos: string = '';
  editPrecioEnergiaConsumida: string = '';
  editPrecioAseo: string = '';
  editLecturas: Record<number, string> = {};

  get precioKW(): number {
    return Number(this.recibo?.precioKw || 0);
  }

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

  ngOnInit() {
    this.route.queryParams.subscribe((params) => {
      const id = params['reciboId'] ? Number(params['reciboId']) : undefined;
      if (id && id !== this.reciboId) {
        this.reciboId = id;
        this.fetchData();
      }
    });
  }

  ionViewWillEnter() {
    this.showEditModal = false;
    this.cdr.markForCheck();
    const queryId = this.route.snapshot.queryParamMap.get('reciboId');
    if (queryId) {
      this.reciboId = Number(queryId);
      this.fetchData();
    } else if (!this.reciboId) {
      this.error = 'No se ha proporcionado un ID de recibo.';
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  fetchData() {
    if (!this.reciboId) return;
    this.loading = true;
    this.error = '';
    this.cdr.markForCheck();

    forkJoin({
      recibosList: this.apiService.getRecibos(),
      resRecibo: this.apiService.getReciboPorId(this.reciboId),
      resConsumos: this.apiService.getConsumosDeRecibo(this.reciboId)
    }).subscribe({
      next: ({ recibosList, resRecibo, resConsumos }) => {
        this.recibo = resRecibo.message;
        this.consumos = resConsumos.message || [];
        if (resConsumos.totales) {
          this.totales = resConsumos.totales;
        }

        // Es el último recibo registrado únicamente si su id coincide con el primer registro de la lista ordenada DESC
        this.isLatestRecibo =
          Array.isArray(recibosList.message) &&
          recibosList.message.length > 0 &&
          recibosList.message[0].idRecibo === this.reciboId;

        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Error al cargar datos del recibo:', err);
        this.error = 'Error al consultar los datos del recibo.';
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }

  openEditModal() {
    if (!this.recibo || !this.isLatestRecibo) return;
    this.editKwConsumidos = String(this.recibo.kwConsumidos || '');
    this.editPrecioEnergiaConsumida = String(this.recibo.precioEnergiaConsumida || '');
    this.editPrecioAseo = String(this.recibo.precioAseo || '');

    const initial: Record<number, string> = {};
    this.consumos.forEach((c) => {
      if (c.idRol === 2) {
        initial[c.Apartamento_idApartamento] = String(c.kw || '');
      }
    });
    this.editLecturas = initial;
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
      this.editKwConsumidos,
      this.editPrecioEnergiaConsumida,
      this.editPrecioAseo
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
      this.esNumeroPositivo(this.editLecturas[c.Apartamento_idApartamento])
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
        c.idRol === 2 ? Number(this.editLecturas[c.Apartamento_idApartamento]) : 0
      );

    this.saving = true;
    this.cdr.markForCheck();

    this.apiService
      .editarConsumo(this.recibo.idRecibo, {
        kwConsumidos: Number(this.editKwConsumidos),
        precioEnergiaConsumida: Number(this.editPrecioEnergiaConsumida),
        precioAseo: Number(this.editPrecioAseo),
        lecturas: this.editLecturas,
        numeroContador
      })
      .subscribe({
        next: async () => {
          this.saving = false;
          this.showEditModal = false;
          this.fetchData();
          this.cdr.markForCheck();
          await this.uiFeedback.showToast('Valores actualizados correctamente', 'success');
        },
        error: async (err) => {
          this.saving = false;
          this.cdr.markForCheck();
          console.error(err);
          await this.uiFeedback.showAlert('Error', err.error?.error || 'Error al actualizar el consumo');
        }
      });
  }
}
