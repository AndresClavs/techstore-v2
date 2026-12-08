import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { EmptyComponent, EstadoComponent, LoadingComponent } from '../../shared/ui';

@Component({
  selector: 'app-orders',
  imports: [RouterLink, CurrencyPipe, DatePipe, EstadoComponent, EmptyComponent, LoadingComponent],
  template: `
    <section class="panel seccion-cuenta">
      <h2>Mis pedidos</h2>
      <p class="nota">Toca un pedido para ver su estado, factura y envío.</p>
      @if (!orders()) {
        <app-loading />
      } @else if (!orders()!.length) {
        <app-empty icon="📦" text="Aún no tienes pedidos." link="/" linkText="Ir a la tienda" />
      } @else {
        <ul class="lista-pedidos">
          @for (p of orders(); track p.id_pedido) {
            <li>
              <a class="pedido-fila" [routerLink]="['/cuenta/pedidos', p.id_pedido]">
                <span><strong>{{ p.numero_pedido }}</strong><small>{{ p.fecha_pedido | date: 'mediumDate' }}</small></span>
                <span class="pedido-derecha"><strong>{{ p.total | currency: 'USD' }}</strong><app-estado [value]="p.estado" /></span>
              </a>
            </li>
          }
        </ul>
      }
    </section>
  `,
})
export class OrdersPage {
  private api = inject(ApiService);
  readonly orders = signal<any[] | null>(null);
  constructor() {
    this.api.page('/pedidos', { limite: 100 }).then((r) => this.orders.set(r.data));
  }
}
