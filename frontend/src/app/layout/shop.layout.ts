import { Component, effect, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../core/auth.service';
import { CartService } from '../core/cart.service';
import { DialogService } from '../core/dialog.service';

@Component({
  selector: 'app-shop-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule],
  template: `
    <header class="header">
      <div class="header-container">
        <a class="logo" routerLink="/" aria-label="TechStore Pro, ir al inicio">
          <span class="logo-marca" aria-hidden="true">⚡</span> TechStore <span class="logo-pro">Pro</span>
        </a>
        <form class="buscador-header" role="search" (ngSubmit)="search()">
          <input type="search" name="q" [(ngModel)]="q" placeholder="Buscar productos…" aria-label="Buscar productos" maxlength="80" />
          <button type="submit" aria-label="Buscar">🔍</button>
        </form>
        <nav aria-label="Principal">
          <ul>
            <li><a routerLink="/" routerLinkActive="activo" [routerLinkActiveOptions]="{ exact: true }" class="nav-link">Catálogo</a></li>
            @if (auth.canBuy()) {
              <li><a routerLink="/cuenta/favoritos" routerLinkActive="activo" class="nav-link">♥ Favoritos</a></li>
            }
            @if (auth.isAdminArea()) {
              <li><a routerLink="/gestion" class="nav-link nav-gestion">⚙ Gestión</a></li>
            }
            @if (auth.user(); as u) {
              <li class="menu-usuario">
                <a routerLink="/cuenta" routerLinkActive="activo" class="nav-link" [attr.aria-label]="'Mi cuenta de ' + u.nombres">
                  <span class="avatar-mini" aria-hidden="true">{{ u.nombres[0] }}{{ u.apellidos[0] }}</span> Mi cuenta
                </a>
              </li>
              <li><button type="button" class="nav-link nav-salir" (click)="logout()">Salir</button></li>
            } @else {
              <li><a routerLink="/ingresar" routerLinkActive="activo" class="nav-link">Ingresar</a></li>
              <li><a routerLink="/registro" class="btn btn-secundario btn-sm">Crear cuenta</a></li>
            }
            <li>
              <a routerLink="/carrito" class="btn-carrito" [attr.aria-label]="'Carrito, ' + cart.count() + ' productos'">
                <span aria-hidden="true">🛒</span> Carrito
                <span class="badge" [class.rebote]="bounce()" aria-hidden="true">{{ cart.count() }}</span>
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </header>
    <main id="contenido" class="contenedor">
      <router-outlet />
    </main>
    <footer class="footer">
      <p>&copy; 2026 TechStore Pro · Proyecto de Desarrollo en Plataformas · Hecho con Angular y Express</p>
    </footer>
  `,
})
export class ShopLayout {
  readonly auth = inject(AuthService);
  readonly cart = inject(CartService);
  private router = inject(Router);
  private dialog = inject(DialogService);
  readonly bounce = signal(false);
  q = '';

  constructor() {
    effect(() => {
      if (this.auth.loggedIn()) {
        this.cart.refresh().catch(() => {});
        this.cart.loadFavorites().catch(() => {});
      } else this.cart.setCount(0);
    });
    effect(() => {
      if (!this.cart.bump()) return;
      this.bounce.set(false);
      setTimeout(() => this.bounce.set(true));
    });
  }
  search() {
    this.router.navigate(['/'], { queryParams: { q: this.q.trim() || null } });
  }
  async logout() {
    const ok = await this.dialog.confirm({
      title: '¿Cerrar sesión?',
      message: 'Tendrás que volver a ingresar para comprar.',
      accept: 'Sí, salir',
      cancel: 'Quedarme',
      tone: 'peligro',
    });
    if (ok) this.auth.logout('/');
  }
}
