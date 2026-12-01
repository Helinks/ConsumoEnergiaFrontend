import { TestBed } from '@angular/core/testing';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { Network } from '@capacitor/network';
import { HistorialService } from './historial.service';
import { ApiService } from './api.service';

vi.mock('@capacitor/network', () => ({ Network: { getStatus: vi.fn() } }));

describe('Sincronización del historial', () => {
  const query = vi.fn();
  const executeSet = vi.fn();
  const get = vi.fn();
  const getReciboGas = vi.fn();
  const getRecibosGas = vi.fn();
  const getRecibos = vi.fn();
  const run = vi.fn();
  let servicio: HistorialService;
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(Network.getStatus).mockResolvedValue({ connected: true, connectionType: 'wifi' });
    TestBed.configureTestingModule({
      providers: [
        { provide: HttpClient, useValue: { get } },
        { provide: ApiService, useValue: { getReciboGas, getRecibosGas, getRecibos } },
      ],
    });
    servicio = TestBed.inject(HistorialService);
    Object.defineProperty(servicio, 'db', { value: async () => ({ query, executeSet, run }) });
    query.mockResolvedValue({ values: [{ cursor: '0', fecha: 0 }] });
  });

  it('persiste el detalle, la baja y el cursor en una sola transacción', async () => {
    get.mockReturnValue(
      of({
        mas: false,
        cambios: [
          { tipo: 'gas', recibo: 7, eliminado: 0, cursor: '1' },
          { tipo: 'energia', recibo: 3, eliminado: 1, cursor: '2' },
        ],
      })
    );
    getReciboGas.mockReturnValue(of({ idReciboGas: 7, precio: '123.45', consumos: [] }));
    await Promise.all([servicio.actualizar(), servicio.actualizar()]);
    expect(get).toHaveBeenCalledOnce();
    expect(executeSet).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ values: ['gas', 7, null, '123.45', expect.any(String)] }),
        expect.objectContaining({ values: ['energia', 3] }),
        expect.objectContaining({ values: ['2', expect.any(Number)] }),
      ]),
      true
    );
    expect(servicio.cambios.value).toBe(1);
  });

  it.each([404, 503])('descarga inicialmente con las rutas existentes ante HTTP %i', async (status) => {
    get.mockReturnValue(throwError(() => new HttpErrorResponse({ status })));
    getRecibosGas.mockReturnValue(of([{ idReciboGas: 7 }]));
    getRecibos.mockReturnValue(of({ message: [] }));
    getReciboGas.mockReturnValue(of({ idReciboGas: 7, precio: 100, consumos: [] }));
    await servicio.actualizar(true);
    expect(executeSet).toHaveBeenCalledOnce();
    expect(run).toHaveBeenCalledWith('UPDATE sincronizacion SET fecha=? WHERE id=1', [expect.any(Number)]);
    expect(servicio.aviso()).toContain('pendiente en el servidor');
  });

  it('conserva el cursor ante un detalle inválido', async () => {
    get.mockReturnValue(of({ mas: false, cambios: [{ tipo: 'gas', recibo: 7, eliminado: 0, cursor: '1' }] }));
    getReciboGas.mockReturnValue(of({ idReciboGas: 8, consumos: [] }));
    await servicio.actualizar();
    expect(executeSet).not.toHaveBeenCalled();
    expect(servicio.cambios.value).toBe(0);
  });

  it('evita la petición mientras la información está fresca', async () => {
    query.mockResolvedValue({ values: [{ cursor: '1', fecha: Date.now() }] });
    await servicio.actualizar();
    expect(get).not.toHaveBeenCalled();
  });
});
