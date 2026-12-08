import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { EstadoComponent, LoadingComponent } from '../../shared/ui';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, CurrencyPipe, DecimalPipe, EstadoComponent, LoadingComponent],
  template: `
    <div class="modulo-cabecera">
      <h1>Hola, {{ auth.user()?.nombres }} 👋</h1>
      <p class="nota">Esto es lo que necesita tu atención hoy.</p>
    </div>
    @if (!d()) {
      <app-loading />
    } @else {
      <h2 class="subtitulo">Tareas pendientes</h2>
      <div class="tareas">
        @if (ventas) {
          <a class="tarea" routerLink="/gestion/ventas" [queryParams]="{ estado: 'pendiente' }" [class.urgente]="t().pagos > 0">
            <strong>{{ t().pagos }}</strong><span>Pedidos esperando aprobación de pago</span><em>Revisar →</em>
          </a>
          <a class="tarea" routerLink="/gestion/ventas" [queryParams]="{ estado: 'pagado' }" [class.urgente]="t().despachar > 0">
            <strong>{{ t().despachar }}</strong><span>Pedidos pagados por despachar</span><em>Preparar →</em>
          </a>
        }
        @if (bodega) {
          <a class="tarea" routerLink="/gestion/compras" [queryParams]="{ estado: 'enviada' }" [class.urgente]="t().recibir > 0">
            <strong>{{ t().recibir }}</strong><span>Órdenes de compra por recibir</span><em>Recibir →</em>
          </a>
          <a class="tarea" routerLink="/gestion/inventario" [queryParams]="{ bajo: 1 }" [class.urgente]="d().productos_stock_bajo > 0">
            <strong>{{ d().productos_stock_bajo }}</strong><span>Productos bajo el stock mínimo</span><em>Reponer →</em>
          </a>
        }
      </div>

      <h2 class="subtitulo">Acciones rápidas</h2>
      <div class="acciones-rapidas">
        @if (bodega) {
          <a class="btn btn-exito" routerLink="/gestion/compras/nueva">+ Nueva orden de compra</a>
          <a class="btn btn-secundario" routerLink="/gestion/kardex">📊 Consultar kardex</a>
        }
        @if (ventas) {
          <a class="btn btn-secundario" routerLink="/gestion/ventas">🧾 Ver órdenes de venta</a>
          <a class="btn btn-secundario" routerLink="/gestion/productos">📦 Productos</a>
        }
        @if (auth.hasRole('Administrador')) { <a class="btn btn-secundario" routerLink="/gestion/usuarios">👥 Usuarios y roles</a> }
      </div>

      <h2 class="subtitulo">Indicadores</h2>
      <div class="stats">
        <div class="stat"><strong>{{ d().ventas_mes | currency: 'USD' }}</strong><span>Ventas del mes</span></div>
        <div class="stat"><strong>{{ d().pedidos_pendientes }}</strong><span>Pedidos pendientes</span></div>
        <div class="stat"><strong>{{ d().valor_inventario | currency: 'USD' }}</strong><span>Valor del inventario</span></div>
        <div class="stat"><strong>{{ d().productos_stock_bajo }}</strong><span>Bajo stock mínimo</span></div>
      </div>
      <div class="grid-2">
        <section class="panel">
          <h3>Pedidos por estado</h3>
          <ul class="lista-simple">
            @for (e of estados(); track e[0]) { <li><app-estado [value]="e[0]" /><strong>{{ e[1] }}</strong></li> }
          </ul>
        </section>
        <section class="panel">
          <h3>Ventas de los últimos 30 días</h3>
          <div class="barras">
            @for (v of serie(); track v.fecha) {
              <div class="barra" [style.height.%]="v.pct" [attr.title]="v.fecha + ': $' + (v.total | number: '1.2-2')"></div>
            } @empty { <p class="nota">Sin ventas en este periodo.</p> }
          </div>
        </section>
      </div>
    }
  `,
})
export class DashboardPage {
  private api = inject(ApiService);
  readonly auth = inject(AuthService);
  readonly d = signal<any>(null);
  readonly t = signal({ pagos: 0, despachar: 0, recibir: 0 });
  readonly estados = signal<[string, number][]>([]);
  readonly serie = signal<any[]>([]);
  readonly ventas = this.auth.hasRole('Administrador', 'Vendedor');
  readonly bodega = this.auth.hasRole('Administrador', 'Bodeguero');
  constructor() {
    this.load();
  }
  async load() {
    const d = await this.api.get('/admin/dashboard');
    const total = (r: any) => r?.meta?.total ?? 0;
    const [pend, pag, env, parc] = await Promise.all([
      this.ventas ? this.api.page('/admin/pedidos', { estado: 'pendiente', limite: 1 }) : null,
      this.ventas ? this.api.page('/admin/pedidos', { estado: 'pagado', limite: 1 }) : null,
      this.bodega ? this.api.page('/admin/ordenes-compra', { estado: 'enviada', limite: 1 }) : null,
      this.bodega ? this.api.page('/admin/ordenes-compra', { estado: 'recibida_parcial', limite: 1 }) : null,
    ]);
    this.t.set({ pagos: total(pend), despachar: total(pag), recibir: total(env) + total(parc) });
    this.estados.set(Object.entries(d.pedidos_por_estado || {}) as [string, number][]);
    const rows = (d.ventas_ultimos_30_dias || []).map((r: any) => ({ fecha: String(r.fecha ?? r.dia ?? '').slice(0, 10), total: Number(r.total ?? r.ventas ?? 0) }));
    const max = Math.max(1, ...rows.map((r: any) => r.total));
    this.serie.set(rows.map((r: any) => ({ ...r, pct: Math.max(4, (r.total / max) * 100) })));
    this.d.set(d);
  }
}
