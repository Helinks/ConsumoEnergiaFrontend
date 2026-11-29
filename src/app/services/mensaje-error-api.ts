import { HttpErrorResponse } from '@angular/common/http';

export function mensajeErrorApi(error: unknown, alternativo: string): string {
  if (!(error instanceof HttpErrorResponse)) return alternativo;

  if (error.status === 0) return 'No se pudo contactar al servidor. Revisa tu conexión.';
  if (error.status === 401 || error.status === 403) return 'El servidor rechazó el acceso a la aplicación.';
  if (error.status === 404) return 'No se encontró el recurso solicitado.';
  if (error.status >= 500) return 'El servidor no pudo completar la solicitud. Intenta de nuevo más tarde.';

  const detalle = error.error?.error;
  return typeof detalle === 'string' && detalle.trim() ? detalle : alternativo;
}
