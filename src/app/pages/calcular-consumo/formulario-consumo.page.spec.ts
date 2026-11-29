import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { UiFeedbackService } from '../../services/ui-feedback.service';
import { FormularioConsumoPage } from './formulario-consumo.page';

describe('Envío de recibos desde el formulario', () => {
  let fixture: ComponentFixture<FormularioConsumoPage>;
  let http: HttpTestingController;
  let navegar: ReturnType<typeof vi.spyOn>;
  let servicio: string;

  beforeEach(() => {
    servicio = 'energia';
    TestBed.configureTestingModule({
      imports: [FormularioConsumoPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { data: { get servicio() { return servicio; } } } } },
        { provide: UiFeedbackService, useValue: { showAlert: vi.fn(), showToast: vi.fn() } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => http.verify());

  async function abrir(tipo: string) {
    servicio = tipo;
    fixture = TestBed.createComponent(FormularioConsumoPage);
    fixture.componentInstance.ionViewWillEnter();
    http.expectOne(environment.apiUrl + '/apartamentos/calcular').flush({
      message: [
        { idApartamento: 20, descripcion: 'Apartamento 20', idRol: 2 },
        { idApartamento: 10, descripcion: 'Dueño', idRol: 1 }
      ]
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return Array.from(fixture.nativeElement.querySelectorAll('input')) as HTMLInputElement[];
  }

  function escribir(input: HTMLInputElement, valor: string) {
    input.value = valor;
    input.setSelectionRange(valor.length, valor.length);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function calcular() {
    (fixture.nativeElement.querySelector('.calculate-btn') as HTMLButtonElement).click();
  }

  it.each(['energia', 'gas'])('rechaza letras sin borrar el número ya ingresado en %s', async (tipo) => {
    const [campo] = await abrir(tipo);
    escribir(campo, '1234.50');
    escribir(campo, '1,234.50a');
    expect(campo.value).toBe('1,234.50');
  });

  it('envía lecturas y precios de energía con su precisión y abre el recibo creado', async () => {
    const inputs = await abrir('energia');
    ['1234.56', '1234567.89', '24567.5', '6554.25'].forEach((valor, pos) => escribir(inputs[pos], valor));
    expect(inputs.map((input) => input.value)).toEqual(['1,234.56', '1,234,567.89', '24,567.5', '6,554.25']);
    calcular();

    const req = http.expectOne({ method: 'POST', url: environment.apiUrl + '/recibos/crear' });
    expect(req.request.body).toEqual({
      kwConsumidos: 1234.56,
      precioEnergiaConsumida: 1234567.89,
      precioAseo: 24567.5,
      lecturas: { 10: '', 20: '6554.25' },
      numeroContador: [0, 6554.25]
    });
    req.flush({ reciboId: 12 });
    await fixture.whenStable();
    expect(navegar).toHaveBeenCalledWith(['/resultados'], { queryParams: { reciboId: 12 } });
    expect(fixture.componentInstance.contadores).toEqual({});
  });

  it('envía el precio y los habitantes de gas, incluido el dueño, y conserva el formulario si falla', async () => {
    const inputs = await abrir('gas');
    ['1234567.89', '1250', '3'].forEach((valor, pos) => escribir(inputs[pos], valor));
    expect(inputs.map((input) => input.value)).toEqual(['1,234,567.89', '1,250', '3']);
    calcular();

    const ruta = { method: 'POST', url: environment.apiUrl + '/recibos-gas/crear' };
    const req = http.expectOne(ruta);
    expect(req.request.body).toEqual({
      precio: 1234567.89,
      apartamentos: [
        { idApartamento: 20, cantidadHabitantes: 1250 },
        { idApartamento: 10, cantidadHabitantes: 3 }
      ]
    });
    req.flush({ error: 'Error simulado' }, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(inputs.map((input) => input.value)).toEqual(['1,234,567.89', '1,250', '3']);
    expect(fixture.componentInstance.showingSummary).toBe(false);
    calcular();

    const reintento = http.expectOne(ruta);
    expect(reintento.request.body).toEqual(req.request.body);
    reintento.flush({ idReciboGas: 13, precio: '1234567.89', consumos: [] });
    fixture.detectChanges();
    expect(fixture.componentInstance.recibo?.idReciboGas).toBe(13);
    expect(fixture.componentInstance.showingSummary).toBe(true);
    expect(fixture.componentInstance.valorRecibo).toBe('');
  });
});
