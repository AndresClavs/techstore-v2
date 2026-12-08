import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { NotifyService } from './notify.service';

/** Exige sesión iniciada; si no, lleva a "Ingresar" y vuelve después. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  if (auth.loggedIn()) return true;
  return inject(Router).createUrlTree(['/ingresar'], { queryParams: { volver: state.url } });
};

/** Exige alguno de los roles indicados en `data.roles` de la ruta. */
export const roleGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.loggedIn()) return router.createUrlTree(['/ingresar'], { queryParams: { volver: state.url } });
  const roles: string[] = route.data['roles'] || [];
  if (!roles.length || auth.hasRole(...roles)) return true;
  inject(NotifyService).warn('Tu cuenta no tiene permiso para entrar a esa sección.', 'Acceso restringido');
  return router.createUrlTree(['/']);
};
