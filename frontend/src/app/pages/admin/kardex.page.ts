import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { FieldComponent } from '../../shared/field.component';
import { checkForm } from '../../shared/validators';
import { EmptyComponent, LoadingComponent } from '../../shared/ui';

const DOCUMENTOS: Record<string, string> = {
  inventario_inicial: 'Inventario inicial',
  recepcion_compra: 'Compra · recepción',
  venta: 'Venta',
  devolucion_cliente: 'Devolución de cliente',
  devolucion_proveedor: 'Anulación / devolución a proveedor',
  ajuste_positivo: 'Ajuste positivo',
  ajuste_negativo: 'Ajuste negativo',
};

@Component({
  selector: 'app-kardex',
  imports: [CurrencyPipe, DatePipe, DecimalPipe, ReactiveFormsModule, FieldComponent, LoadingComponent, EmptyComponent],
  template: `
    <div class="modulo-cabecera">
      <h1>Kardex de inventario</h1>
      <p class="nota">Historial de entradas y salidas de cada producto, con su costo promedio ponderado.</p>
    </div>
    <form [formGroup]="filters" class="panel form-grid kardex-filtros" (ngSubmit)="apply()" novalidate>
      <app-field label="Producto" [wide]="true" [required]="true">
        <select [value]="producto() ?? ''" (change)="pick($any($event.target).value)">
          @for (i of inventory(); track i.id_producto) {
            <option [value]="i.id_producto">{{ i.nombre }} · {{ i.sku }} · stock {{ i.stock_actual }}</option>
          }
        </select>
      </app-field>
      <app-field label="Desde" [control]="filters.controls.desde"><input type="date" formControlName="desde" /></app-field>
      <app-field label="Hasta" [control]="filters.controls.hasta"><input type="date" formControlName="hasta" /></app-field>
      <div class="form-acciones ancho izquierda">
        <button type="submit" class="btn btn-secundario">Filtrar por fechas</button>
        @if (filters.value.desde || filters.value.hasta) { <button type="button" class="btn-link" (click)="filters.reset(); apply()">Quitar fechas</button> }
      </div>
    </form>
    @if (!k()) {
      <app-loading />
    } @else {
      <div class="stats">
        <div class="stat"><strong>{{ k().saldo_actual?.stock_actual ?? 0 | number }}</strong><span>Stock actual</span></div>
        <div class="stat"><strong>{{ k().saldo_actual?.stock_reservado ?? 0 | number }}</strong><span>Reservado</span></div>
        <div class="stat entrada"><strong>{{ resumen().entradas ? '+' : '' }}{{ resumen().entradas | number }}</strong><span>Entradas</span></div>
        <div class="stat salida"><strong>{{ resumen().salidas ? '−' : '' }}{{ resumen().salidas | number }}</strong><span>Salidas</span></div>
        <div class="stat"><strong>{{ resumen().promedio | currency: 'USD' }}</strong><span>Costo promedio</span></div>
        <div class="stat"><strong>{{ resumen().valor | currency: 'USD' }}</strong><span>Valor en bodega</span></div>
      </div>
      @if (resumen().cuadra !== null) {
        <p [class]="resumen().cuadra ? 'nota-ok' : 'nota-error'">
          {{ resumen().cuadra ? '✓ El saldo del kardex (' + resumen().saldo + ') coincide con el stock del inventario.' : '✕ El saldo del kardex no coincide con el inventario.' }}
        </p>
      } @else { <p class="nota">Mostrando movimientos filtrados por fecha.</p> }
      @if (!movs().length) {
        <app-empty icon="📊" text="No hay movimientos en ese periodo." />
      } @else {
        <div class="tabla-scroll">
          <table class="tabla">
            <thead><tr><th>Fecha</th><th>Documento</th><th>Detalle</th><th class="num">Entrada</th><th class="num">Salida</th><th class="num">Costo unit.</th><th class="num">Saldo</th><th class="num">Costo prom.</th><th class="num">Saldo valor</th><th>Usuario</th></tr></thead>
            <tbody>
              @for (m of movs(); track m.id_kardex) {
                <tr>
                  <td>{{ m.fecha_kardex | date: 'short' }}</td>
                  <td>{{ doc(m.tipo_documento) }}</td>
                  <td>{{ m.detalle || (m.id_documento ? '#' + m.id_documento : '—') }}</td>
                  <td class="num entrada">{{ m.cantidad > 0 ? '+' + (m.cantidad | number) : '' }}</td>
                  <td class="num salida">{{ m.cantidad < 0 ? '−' + (-m.cantidad | number) : '' }}</td>
                  <td class="num">{{ m.costo_unitario | currency: 'USD' }}</td>
                  <td class="num"><strong>{{ m.saldo_cantidad | number }}</strong></td>
                  <td class="num">{{ m.saldo_costo_promedio | currency: 'USD' }}</td>
                  <td class="num">{{ m.saldo_valor | currency: 'USD' }}</td>
                  <td>{{ m.usuario?.nombres }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    }
  `,
})
export class KardexPage {
  private api = inject(ApiService);
  private router = inject(Router);
  readonly id = input<string>();
  readonly inventory = signal<any[]>([]);
  readonly producto = signal<number | null>(null);
  readonly k = signal<any>(null);
  readonly filters = new FormGroup(
    { desde: new FormControl(''), hasta: new FormControl('') },
    {
      validators: (g) => {
        const d = g.get('desde')!.value, h = g.get('hasta')!.value;
        const c = g.get('hasta')!;
        if (d && h && d > h) c.setErrors({ mensaje: 'Debe ser posterior a "Desde"' });
        else if (c.errors?.['mensaje']) c.setErrors(null);
        return null;
      },
    },
  );
  readonly movs = computed(() => [...(this.k()?.movimientos || [])].reverse());
  readonly resumen = computed(() => {
    const m = this.k()?.movimientos || [];
    const last = m.at(-1);
    const filtered = !!(this.filters.value.desde || this.filters.value.hasta);
    return {
      entradas: m.filter((x: any) => x.cantidad > 0).reduce((a: number, x: any) => a + x.cantidad, 0),
      salidas: m.filter((x: any) => x.cantidad < 0).reduce((a: number, x: any) => a - x.cantidad, 0),
      promedio: last?.saldo_costo_promedio ?? 0,
      valor: last?.saldo_valor ?? 0,
      saldo: last?.saldo_cantidad ?? 0,
      cuadra: filtered || !last ? null : last.saldo_cantidad === this.k()?.saldo_actual?.stock_actual,
    };
  });
  constructor() {
    this.init();
    effect(() => {
      const id = Number(this.id());
      if (id) {
        this.producto.set(id);
        this.load();
      }
    });
  }
  async init() {
    const inv = await this.api.get<any[]>('/admin/inventario', { limite: 100 });
    this.inventory.set(inv);
    if (!this.producto() && inv[0]) {
      this.producto.set(inv[0].id_producto);
      this.load();
    }
  }
  doc(t: string) {
    return DOCUMENTOS[t] ?? t;
  }
  pick(v: string) {
    this.router.navigate(['/gestion/kardex', v]);
  }
  apply() {
    if (!checkForm(this.filters)) return;
    this.load();
  }
  async load() {
    if (!this.producto()) return;
    this.k.set(null);
    const v = this.filters.value;
    this.k.set(
      await this.api.get('/admin/inventario/' + this.producto() + '/kardex', {
        desde: v.desde || null,
        hasta: v.hasta ? v.hasta + 'T23:59:59' : null,
      }),
    );
  }
}
