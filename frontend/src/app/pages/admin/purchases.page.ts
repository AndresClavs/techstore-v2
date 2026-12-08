import { Component, effect, inject, input, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { ESTADOS, EmptyComponent, EstadoComponent, LoadingComponent } from '../../shared/ui';

export const LIMITE_UNIDADES = 10000;

@Component({
  selector: 'app-purchases',
  imports: [RouterLink, CurrencyPipe, DatePipe, EstadoComponent, EmptyComponent, LoadingComponent],
  template: `
    <div class="modulo-cabecera fila-titulo">
      <div>
        <h1>Órdenes de compra</h1>
        <p class="nota">Pide mercadería a tus proveedores. Al registrar la recepción, el stock aumenta y queda registrado en el kardex.</p>
      </div>
      <a class="btn btn-exito" routerLink="/gestion/compras/nueva">+ Nueva orden de compra</a>
    </div>
    <p class="politica"><strong>Política de la empresa:</strong> máximo {{ limite.toLocaleString('es-EC') }} unidades por orden de compra a un proveedor.</p>
    <div class="flujo-ayuda"><span>Borrador</span>→<span>Enviada</span>→<span>Recibida parcial</span>→<span>Recibida total</span></div>
    <div class="filtros" role="group" aria-label="Filtrar por estado">
      @for (e of filtros; track e) {
        <button type="button" class="chip" [attr.aria-pressed]="(estado() || '') === e" (click)="setEstado(e)">{{ e ? etiquetas[e] : 'Todas' }}</button>
      }
    </div>
    @if (!rows()) {
      <app-loading />
    } @else if (!rows()!.length) {
      <app-empty icon="🚚" text="No hay órdenes con ese filtro." link="/gestion/compras/nueva" linkText="Crear una orden" />
    } @else {
      <div class="tabla-scroll">
        <table class="tabla">
          <thead><tr><th>Número</th><th>Proveedor</th><th>Emisión</th><th>Entrega esperada</th><th>Estado</th><th class="num">Total</th><th></th></tr></thead>
          <tbody>
            @for (o of rows(); track o.id_orden_compra) {
              <tr class="fila-clic" tabindex="0" (click)="open(o)" (keydown.enter)="open(o)">
                <td><strong>{{ o.numero_orden }}</strong></td>
                <td>{{ o.proveedor?.razon_social }}</td>
                <td>{{ o.fecha_emision | date: 'shortDate' }}</td>
                <td>{{ o.fecha_entrega_esperada ? (o.fecha_entrega_esperada | date: 'shortDate' : 'UTC') : '—' }}</td>
                <td><app-estado [value]="o.estado" /></td>
                <td class="num">{{ o.total | currency: 'USD' }}</td>
                <td><a class="btn btn-secundario btn-sm" [routerLink]="['/gestion/compras', o.id_orden_compra]" (click)="$event.stopPropagation()">{{ accion(o.estado) }}</a></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
})
export class PurchasesPage {
  private api = inject(ApiService);
  private router = inject(Router);
  readonly estado = input<string>('');
  readonly rows = signal<any[] | null>(null);
  readonly limite = LIMITE_UNIDADES;
  readonly etiquetas = ESTADOS;
  readonly filtros = ['', 'borrador', 'enviada', 'recibida_parcial', 'recibida_total', 'cancelada'];
  constructor() {
    effect(() => this.load(this.estado()));
  }
  accion(e: string) {
    return { borrador: 'Enviar', enviada: 'Recibir', recibida_parcial: 'Recibir' }[e] ?? 'Ver';
  }
  setEstado(e: string) {
    this.router.navigate([], { queryParams: { estado: e || null } });
  }
  async load(estado: string) {
    this.rows.set((await this.api.page('/admin/ordenes-compra', { estado, limite: 100 })).data);
  }
  open(o: any) {
    this.router.navigate(['/gestion/compras', o.id_orden_compra]);
  }
}
