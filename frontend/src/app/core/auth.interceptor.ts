import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { AuthService } from './auth.service';

/** Agrega `Authorization: Bearer <JWT>` a cada petición a la API. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.token();
  const request =
    token && req.url.startsWith('/api')
      ? req.clone({ setHeaders: { Authorization: 'Bearer ' + token } })
      : req;
  return next(request).pipe(
    tap({
      error: (e) => {
        if (e?.status === 401 && token && !req.url.endsWith('/auth/login')) auth.expire();
      },
    }),
  );
};
