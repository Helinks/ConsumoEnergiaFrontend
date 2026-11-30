import { TestBed } from '@angular/core/testing';
import { CompartirTarjetaService } from './compartir-tarjeta.service';
import { UiFeedbackService } from './ui-feedback.service';
import html2canvas from 'html2canvas';

vi.mock('html2canvas', () => ({ default: vi.fn() }));

describe('Captura individual', () => {
  it('captura solo la selección y desbloquea la acción ante un error', async () => {
    const showToast = vi.fn();
    TestBed.configureTestingModule({ providers: [{ provide: UiFeedbackService, useValue: { showToast } }] });
    const servicio = TestBed.inject(CompartirTarjetaService);
    const tarjeta = document.createElement('article');
    vi.spyOn(tarjeta, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 320, 400));
    Object.defineProperty(document, 'fonts', { configurable: true, value: { ready: Promise.resolve() } });
    vi.mocked(html2canvas).mockRejectedValue(new Error('Fallo simulado'));
    await Promise.all([servicio.compartir(tarjeta), servicio.compartir(document.createElement('article'))]);
    expect(html2canvas).toHaveBeenCalledTimes(1);
    expect(html2canvas).toHaveBeenCalledWith(tarjeta, expect.objectContaining({ scale: 2 }));
    expect(showToast).toHaveBeenCalledOnce();
    expect(servicio.ocupada()).toBe(false);
  });
});
