import { Component, computed, inject } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CartService } from '../../core/cart.service';
import { EmptyComponent, useAction } from '../../shared/ui';

@Component({
  selector: 'app-favorites',
  imports: [RouterLink, CurrencyPipe, EmptyComponent],
  template: `
    <section class="panel seccion-cuenta">
      <h2>Mis favoritos</h2>
      <p class="nota">Productos que guardaste con ♥ en la tienda.</p>
      @if (!list().length) {
        <app-empty icon="♡" text="Aún no tienes favoritos. En la tienda, toca el corazón de un producto." link="/" linkText="Ir a la tienda" />
      } @else {
        <div class="favoritos-lista">
          @for (p of list(); track p.id_producto) {
            <article class="mini-card mini-card-acciones">
              <img [src]="p.imagen_principal || 'assets/img/placeholder.svg'" [alt]="p.nombre" loading="lazy" />
              <div><h3><a [routerLink]="['/producto', p.id_producto]">{{ p.nombre }}</a></h3><p class="precio">{{ p.precio_venta | currency: 'USD' }}</p></div>
              <div class="mini-acciones">
                <button type="button" class="btn btn-primario btn-sm" [disabled]="!p.stock_disponible" [class.cargando]="action.busy() === 'add' + p.id_producto" (click)="action.run('add' + p.id_producto, () => cart.add(p))">🛒 Añadir</button>
                <button type="button" class="btn btn-peligro-suave btn-sm" (click)="action.run('del' + p.id_producto, () => cart.toggleFavorite(p))">Quitar</button>
              </div>
            </article>
          }
        </div>
      }
    </section>
  `,
})
export class FavoritesPage {
  readonly cart = inject(CartService);
  readonly action = useAction();
  readonly list = computed(() => [...this.cart.favorites().values()]);
  constructor() {
    this.cart.loadFavorites();
  }
}
