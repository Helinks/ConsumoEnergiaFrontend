import { Injectable, inject, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { UiFeedbackService } from './ui-feedback.service';

@Injectable({ providedIn: 'root' })
export class CompartirTarjetaService {
  readonly ocupada = signal(false);
  private feedback = inject(UiFeedbackService);

  async compartir(elemento: HTMLElement) {
    if (this.ocupada()) return;
    this.ocupada.set(true);
    let canvas: HTMLCanvasElement | undefined;
    try {
      const { default: capturar } = await import('html2canvas');
      await document.fonts.ready;
      const { width, height } = elemento.getBoundingClientRect();
      if (!width || !height) throw new Error('Dimensiones inválidas');
      const scale = Math.min(2, 4096 / Math.max(width, height), Math.sqrt(4000000 / (width * height)));
      canvas = await capturar(elemento, { scale, logging: false, backgroundColor: '#ffffff' });
      const nombre = crypto.randomUUID() + '.png';
      if (Capacitor.isNativePlatform()) {
        const { Filesystem, Directory } = await import('@capacitor/filesystem');
        const { Share } = await import('@capacitor/share');
        if (!(await Share.canShare()).value) throw new Error('Compartir no disponible');
        const directory = Directory.Cache;
        const carpeta = 'tarjetas';
        const path = carpeta + '/' + nombre;
        const { uri } = await Filesystem.writeFile({
          directory,
          path,
          recursive: true,
          data: canvas.toDataURL('image/png').split(',')[1],
        });
        for (const file of (await Filesystem.readdir({ directory, path: carpeta })).files) {
          if (file.type === 'file' && file.mtime < Date.now() - 86400000)
            await Filesystem.deleteFile({ directory, path: carpeta + '/' + file.name }).catch(
              () => undefined
            );
        }
        await Share.share({ files: [uri] });
      } else {
        const blob = await new Promise<Blob>((resolve, reject) =>
          canvas!.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG inválido'))))
        );
        const files = [new File([blob], nombre, { type: 'image/png' })];
        if (navigator.canShare?.({ files }) && navigator.userActivation?.isActive)
          await navigator.share({ files });
        else {
          const enlace = document.createElement('a');
          enlace.href = URL.createObjectURL(blob);
          enlace.download = nombre;
          enlace.click();
          setTimeout(() => URL.revokeObjectURL(enlace.href), 60000);
        }
      }
    } catch (e) {
      if (!(e instanceof Error && (e.name === 'AbortError' || /cancel/i.test(e.message))))
        await this.feedback.showToast('No se pudo compartir la tarjeta.', 'warning');
    } finally {
      if (canvas) canvas.width = canvas.height = 0;
      this.ocupada.set(false);
    }
  }
}
