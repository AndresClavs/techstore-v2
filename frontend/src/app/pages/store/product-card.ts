import { Component, inject, input, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CartService } from '../../core/cart.service';
import { useAction } from '../../shared/ui';

/** Tarjeta de producto: imagen, precio, stock, favorito y añadir al carrito. */
@Component({
  selector: 'app-product-card',
  imports: [CurrencyPipe, RouterLink],
  template: `
    <article class="producto-card">
      <a class="img-contenedor" [routerLink]="['/producto', p().id_producto]" [attr.aria-label]="'Ver ' + p().nombre">
        <img class="img-producto" [src]="p().imagen_principal || 'assets/img/placeholder.svg'" [alt]="p().nombre" loading="lazy" (error)="fallback($event)" />
        <span class="categoria">{{ p().categoria?.nombre }}</span>
      </a>
      <button type="button" class="btn-fav" [attr.aria-pressed]="cart.isFavorite(p().id_producto)"
        [attr.aria-label]="(cart.isFavorite(p().id_producto) ? 'Quitar de favoritos: ' : 'Guardar en favoritos: ') + p().nombre"
        [class.cargando]="action.busy() === 'fav'" (click)="action.run('fav', () => cart.toggleFavorite(p()))">
        {{ cart.isFavorite(p().id_producto) ? '♥' : '♡' }}
      </button>
      <div class="producto-info">
        <p class="marca">{{ p().marca?.nombre }}</p>
        <h3><a [routerLink]="['/producto', p().id_producto]">{{ p().nombre }}</a></h3>
        <p class="descripcion">{{ p().descripcion }}</p>
        <div class="meta">
          <p class="precio">{{ p().precio_venta | currency: 'USD' : 'symbol' : '1.2-2' }} <small>+ IVA</small></p>
          <span class="stock" [class.agotado]="p().stock_disponible === 0" [class.pocas]="p().stock_disponible > 0 && p().stock_disponible <= 5">
            {{ p().stock_disponible === 0 ? 'Agotado' : p().stock_disponible <= 5 ? '¡Últimas ' + p().stock_disponible + '!' : p().stock_disponible + ' disponibles' }}
          </span>
        </div>
        <button type="button" class="btn btn-primario btn-bloque" [class.agregado]="added()" [class.cargando]="action.busy() === 'add'"
          [disabled]="p().stock_disponible === 0" (click)="add()">
          {{ p().stock_disponible === 0 ? 'Agotado' : added() ? '✓ Añadido al carrito' : '🛒 Añadir al carrito' }}
        </button>
      </div>
    </article>
  `,
})
export class ProductCardComponent {
  readonly p = input.required<any>();
  readonly cart = inject(CartService);
  readonly action = useAction();
  readonly added = signal(false);
  async add() {
    const ok = await this.action.run('add', () => this.cart.add(this.p()));
    if (!ok) return;
    this.added.set(true);
    setTimeout(() => this.added.set(false), 1800);
  }
  fallback(e: Event) {
    (e.target as HTMLImageElement).src = 'assets/img/placeholder.svg';
  }
}
