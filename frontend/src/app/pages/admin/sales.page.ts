import { Component, effect, inject, input, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { ESTADOS, EmptyComponent, EstadoComponent, LoadingComponent } from '../../shared/ui';

@Component({
  selector: 'app-sales',
  imports: [RouterLink, CurrencyPipe, DatePipe, FormsModule, EstadoComponent, EmptyComponent, LoadingComponent],
  template: `
    <div class="modulo-cabecera">
      <h1>Órdenes de venta</h1>
      <p class="nota">Pedidos de los clientes. Abre uno para aprobar el pago y avanzar su envío. Al aprobarse el pago se descuenta el stock y se registra la salida en el kardex.</p>
    </div>
    <div class="flujo-ayuda">
      <span>Pendiente de pago</span>→<span>Pagado</span>→<span>Preparando</span>→<span>Enviado</span>→<span>Entregado</span>
    </div>
    <div class="barra-modulo">
      <div class="filtros" role="group" aria-label="Filtrar por estado">
        @for (e of filtros; track e) {
          <button type="button" class="chip" [attr.aria-pressed]="(estado() || '') === e" (click)="setEstado(e)">{{ e ? etiqueta(e) : 'Todos' }}</button>
        }
      </div>
      <input type="search" [(ngModel)]="q" (ngModelChange)="buscar()" placeholder="Buscar por número o correo…" aria-label="Buscar pedido" maxlength="80" />
    </div>
    @if (!rows()) {
      <app-loading />
    } @else if (!rows()!.length) {
      <app-empty icon="🧾" text="No hay pedidos con ese filtro." />
    } @else {
      <div class="tabla-scroll">
        <table class="tabla">
          <thead><tr><th>Número</th><th>Cliente</th><th>Fecha</th><th>Estado</th><th class="num">Total</th><th></th></tr></thead>
          <tbody>
            @for (p of rows(); track p.id_pedido) {
              <tr class="fila-clic" tabindex="0" (click)="open(p)" (keydown.enter)="open(p)">
                <td><strong>{{ p.numero_pedido }}</strong></td>
                <td>{{ p.usuario?.nombres }} {{ p.usuario?.apellidos }}<small class="nota bloque">{{ p.usuario?.email }}</small></td>
                <td>{{ p.fecha_pedido | date: 'short' }}</td>
                <td><app-estado [value]="p.estado" /></td>
                <td class="num">{{ p.total | currency: 'USD' }}</td>
                <td><a class="btn btn-secundario btn-sm" [routerLink]="['/gestion/ventas', p.id_pedido]" (click)="$event.stopPropagation()">Abrir</a></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
})
export class SalesPage {
  private api = inject(ApiService);
  private router = inject(Router);
  readonly estado = input<string>('');
  readonly rows = signal<any[] | null>(null);
  readonly filtros = ['', 'pendiente', 'pagado', 'preparando', 'enviado', 'entregado', 'cancelado'];
  q = '';
  private timer: any;
  constructor() {
    effect(() => {
      this.estado();
      this.load();
    });
  }
  etiqueta(e: string) {
    return e === 'pendiente' ? 'Pendiente de pago' : ESTADOS[e];
  }
  setEstado(e: string) {
    this.router.navigate([], { queryParams: { estado: e || null } });
  }
  buscar() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.load(), 300);
  }
  async load() {
    const r = await this.api.page('/admin/pedidos', { estado: this.estado(), q: this.q.trim(), limite: 100 });
    this.rows.set(r.data);
  }
  open(p: any) {
    this.router.navigate(['/gestion/ventas', p.id_pedido]);
  }
}
