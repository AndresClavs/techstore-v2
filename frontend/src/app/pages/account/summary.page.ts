import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { EmptyComponent, EstadoComponent, LoadingComponent } from '../../shared/ui';

@Component({
  selector: 'app-summary',
  imports: [RouterLink, CurrencyPipe, EstadoComponent, EmptyComponent, LoadingComponent],
  template: `
    <section class="panel seccion-cuenta">
      <h2>Resumen de tu cuenta</h2>
      @if (!auth.canBuy()) {
        <p>Tu cuenta es de personal de la tienda. Usa el panel de gestión para trabajar.</p>
        <a routerLink="/gestion" class="btn btn-primario">Ir a gestión</a>
      } @else if (!data()) {
        <app-loading />
      } @else {
        <p class="nota">Elige una tarjeta para ver el detalle.</p>
        <div class="stats">
          <a class="stat" routerLink="/cuenta/pedidos"><span class="stat-icono" aria-hidden="true">📦</span><strong>{{ data().pedidos }}</strong><span>Pedidos</span></a>
          <a class="stat" routerLink="/cuenta/favoritos"><span class="stat-icono" aria-hidden="true">♥</span><strong>{{ data().favoritos }}</strong><span>Favoritos</span></a>
          <a class="stat" routerLink="/cuenta/direcciones"><span class="stat-icono" aria-hidden="true">📍</span><strong>{{ data().direcciones }}</strong><span>Direcciones</span></a>
          <a class="stat" routerLink="/cuenta/devoluciones"><span class="stat-icono" aria-hidden="true">↩</span><strong>{{ data().devoluciones }}</strong><span>Devoluciones</span></a>
        </div>
        @if (data().ultimo; as o) {
          <div class="ultimo-pedido">
            <div><p class="nota">Tu último pedido</p><strong>{{ o.numero_pedido }} · {{ o.total | currency: 'USD' }}</strong> <app-estado [value]="o.estado" /></div>
            <a class="btn btn-secundario btn-sm" [routerLink]="['/cuenta/pedidos', o.id_pedido]">Ver detalle</a>
          </div>
        } @else {
          <app-empty icon="🛍" text="Aún no has comprado nada. ¡Explora el catálogo!" link="/" linkText="Ir a la tienda" />
        }
      }
    </section>
  `,
})
export class SummaryPage {
  private api = inject(ApiService);
  readonly auth = inject(AuthService);
  readonly data = signal<any>(null);
  constructor() {
    if (this.auth.canBuy()) this.load();
  }
  async load() {
    const id = this.auth.user()!.id_usuario;
    const [orders, favs, dirs, rets] = await Promise.all([
      this.api.page('/pedidos', { limite: 100 }),
      this.api.get<any[]>('/favoritos'),
      this.api.get<any[]>('/usuarios/' + id + '/direcciones'),
      this.api.page('/devoluciones', { limite: 100 }),
    ]);
    this.data.set({ pedidos: orders.meta.total, ultimo: orders.data[0], favoritos: favs.length, direcciones: dirs.length, devoluciones: rets.meta.total });
  }
}
