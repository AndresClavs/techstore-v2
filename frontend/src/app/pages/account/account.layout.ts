import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { DialogService } from '../../core/dialog.service';

@Component({
  selector: 'app-account-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    @if (auth.user(); as u) {
      <section class="panel cuenta-cabecera">
        <div class="quien">
          <span class="avatar" aria-hidden="true">{{ u.nombres[0] }}{{ u.apellidos[0] }}</span>
          <div>
            <h1>Hola, {{ u.nombres }} {{ u.apellidos }}</h1>
            <p class="nota">{{ u.email }} · {{ u.roles.join(', ') }}</p>
          </div>
        </div>
        <div class="acciones">
          @if (auth.isAdminArea()) { <a routerLink="/gestion" class="btn btn-secundario">⚙ Abrir gestión de tienda</a> }
          <button type="button" class="btn btn-peligro-suave" (click)="logout()">Cerrar sesión</button>
        </div>
      </section>
      <div class="cuenta-layout">
        <nav class="menu-cuenta" aria-label="Secciones de mi cuenta">
          <a routerLink="/cuenta" routerLinkActive="activo" [routerLinkActiveOptions]="{ exact: true }"><span aria-hidden="true">🏠</span> Resumen</a>
          @if (auth.canBuy()) {
            <a routerLink="/cuenta/pedidos" routerLinkActive="activo"><span aria-hidden="true">📦</span> Mis pedidos</a>
            <a routerLink="/cuenta/favoritos" routerLinkActive="activo"><span aria-hidden="true">♥</span> Mis favoritos</a>
            <a routerLink="/cuenta/direcciones" routerLinkActive="activo"><span aria-hidden="true">📍</span> Mis direcciones</a>
            <a routerLink="/cuenta/devoluciones" routerLinkActive="activo"><span aria-hidden="true">↩</span> Devoluciones</a>
          }
          <a routerLink="/cuenta/perfil" routerLinkActive="activo"><span aria-hidden="true">👤</span> Mi perfil y contraseña</a>
        </nav>
        <div class="cuenta-contenido"><router-outlet /></div>
      </div>
    }
  `,
})
export class AccountLayout {
  readonly auth = inject(AuthService);
  private dialog = inject(DialogService);
  async logout() {
    const ok = await this.dialog.confirm({ title: '¿Cerrar sesión?', message: 'Tendrás que volver a ingresar para comprar.', accept: 'Sí, salir', cancel: 'Quedarme', tone: 'peligro' });
    if (ok) this.auth.logout('/');
  }
}
