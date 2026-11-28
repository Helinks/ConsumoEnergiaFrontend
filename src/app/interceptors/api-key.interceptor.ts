import { HttpInterceptorFn } from '@angular/common/http';
import { environment } from '../../environments/environment';

export const apiKeyInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.url.startsWith(environment.apiUrl) || req.url.includes('/api/')) {
    const apiKey = environment.apiKey?.trim() || '';
    const clonedReq = req.clone({
      setHeaders: {
        'x-api-key': apiKey
      }
    });
    return next(clonedReq);
  }

  return next(req);
};
