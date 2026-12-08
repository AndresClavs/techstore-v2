import { Component, computed, inject, input, signal } from '@angular/core';
import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { DialogService } from '../../core/dialog.service';
import { NotifyService } from '../../core/notify.service';
import { FieldComponent } from '../../shared/field.component';
import { V, applyServerErrors, checkForm } from '../../shared/validators';
import { LoadingComponent, useAction } from '../../shared/ui';

@Component({
  selector: 'app-inventory',
  imports: [RouterLink, CurrencyPipe, DecimalPipe, FormsModule, ReactiveFormsModule, FieldComponent, LoadingComponent],
  template: `
    <div class="modulo-cabecera">
      <h1>Inventario</h1>
      <p class="nota">Existencias por producto. Usa "Ajustar" para corregir el stock (queda en el kardex) y define el stock mínimo para recibir alertas.</p>
    </div>
    <div class="barra-modulo">
      <div class="filtros">
        <button type="button" class="chip" [attr.aria-pressed]="!soloBajo()" (click)="soloBajo.set(false)">Todos</button>
        <button type="button" class="chip" [attr.aria-pressed]="soloBajo()" (click)="soloBajo.set(true)">⚠ Bajo stock mínimo</button>
      </div>
      <input type="search" [ngModel]="q()" (ngModelChange)="q.set($event)" placeholder="Buscar producto…" aria-label="Buscar producto" maxlength="80" />
    </div>
    @if (!rows()) {
      <app-loading />
    } @else {
      <div class="tabla-scroll">
        <table class="tabla">
          <thead><tr><th>Producto</th><th class="num">Stock</th><th class="num">Reservado</th><th class="num">Disponible</th><th class="num">Mínimo</th><th class="num">Costo prom.</th><th class="num">Valor</th><th></th></tr></thead>
          <tbody>
            @for (i of visibles(); track i.id_producto) {
              <tr [class.fila-alerta]="i.bajo_stock">
                <td><strong>{{ i.nombre }}</strong><small class="nota bloque">{{ i.sku }}{{ i.ubicacion_bodega ? ' · ' + i.ubicacion_bodega : '' }}</small></td>
                <td class="num">{{ i.stock_actual | number }}</td><td class="num">{{ i.stock_reservado | number }}</td>
                <td class="num">{{ i.stock_disponible | number }}</td>
                <td class="num">{{ i.stock_minimo | number }} @if (i.bajo_stock) { <span class="estado pendiente">Bajo</span> }</td>
                <td class="num">{{ i.costo_promedio | currency: 'USD' }}</td><td class="num">{{ i.valor_inventario | currency: 'USD' }}</td>
                <td class="acciones-fila">
                  <button type="button" class="btn btn-secundario btn-sm" (click)="edit(i)">Ajustar</button>
                  <a class="btn-link-primario" [routerLink]="['/gestion/kardex', i.id_producto]">Kardex</a>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
    @if (sel(); as i) {
      <div class="panel-lateral" role="dialog" aria-modal="true" [attr.aria-label]="'Ajustar ' + i.nombre">
        <div class="panel-lateral-contenido">
          <button type="button" class="dialogo-cerrar" aria-label="Cerrar" (click)="sel.set(null)">×</button>
          <h2>{{ i.nombre }}</h2>
          <p class="nota">Stock actual: <strong>{{ i.stock_actual | number }}</strong> · disponible {{ i.stock_disponible | number }}</p>
          <form [formGroup]="adj" class="form-grid" (ngSubmit)="adjust()" novalidate>
            <h3 class="ancho">Ajuste de inventario</h3>
            <app-field label="Tipo de ajuste" [control]="adj.controls.tipo" [required]="true" [wide]="true">
              <select formControlName="tipo">
                <option value="positivo">➕ Entrada (sumar unidades)</option>
                <option value="negativo">➖ Salida (restar unidades)</option>
              </select>
            </app-field>
            <app-field label="Cantidad" [control]="adj.controls.cantidad" [required]="true" hint="Unidades enteras">
              <input type="number" inputmode="numeric" min="1" step="1" formControlName="cantidad" />
            </app-field>
            <app-field label="Costo unitario ($)" [control]="adj.controls.costo_unitario" hint="Opcional, para entradas">
              <input type="number" inputmode="decimal" min="0" step="0.01" formControlName="costo_unitario" />
            </app-field>
            <app-field label="Motivo" [control]="adj.controls.motivo" [required]="true" [wide]="true" hint="Ej. Conteo físico, producto dañado">
              <input formControlName="motivo" maxlength="255" />
            </app-field>
            <div class="form-acciones ancho"><button type="submit" class="btn btn-exito" [class.cargando]="action.busy() === 'adj'">Registrar ajuste</button></div>
          </form>
          <form [formGroup]="rep" class="form-grid" (ngSubmit)="saveMin()" novalidate>
            <h3 class="ancho">Reposición</h3>
            <app-field label="Stock mínimo" [control]="rep.controls.stock_minimo" [required]="true">
              <input type="number" inputmode="numeric" min="0" step="1" formControlName="stock_minimo" />
            </app-field>
            <app-field label="Ubicación en bodega" [control]="rep.controls.ubicacion_bodega" hint="Opcional · ej. Pasillo A-3">
              <input formControlName="ubicacion_bodega" maxlength="100" />
            </app-field>
            <div class="form-acciones ancho"><button type="submit" class="btn btn-secundario" [class.cargando]="action.busy() === 'min'">Guardar</button></div>
          </form>
        </div>
      </div>
    }
  `,
})
export class InventoryPage {
  private api = inject(ApiService);
  private notify = inject(NotifyService);
  private dialog = inject(DialogService);
  readonly action = useAction();
  readonly bajo = input<string>('');
  readonly rows = signal<any[] | null>(null);
  readonly sel = signal<any>(null);
  readonly soloBajo = signal(false);
  readonly q = signal('');
  readonly visibles = computed(() =>
    (this.rows() || []).filter((i) => (!this.soloBajo() || i.bajo_stock) && (i.nombre + ' ' + i.sku).toLowerCase().includes(this.q().trim().toLowerCase())),
  );
  readonly adj = new FormGroup({
    tipo: new FormControl('positivo', [V.required]),
    cantidad: new FormControl<number | null>(null, [V.required, V.integer(1, 100000)]),
    costo_unitario: new FormControl<number | null>(null, V.decimal(0, 999999)),
    motivo: new FormControl('', [V.required, V.text(3, 255)]),
  });
  readonly rep = new FormGroup({
    stock_minimo: new FormControl<number | null>(0, [V.required, V.integer(0, 100000)]),
    ubicacion_bodega: new FormControl('', V.text(1, 100)),
  });
  constructor() {
    this.load();
  }
  ngOnInit() {
    if (this.bajo()) this.soloBajo.set(true);
  }
  async load() {
    this.rows.set(await this.api.get<any[]>('/admin/inventario', { limite: 100 }));
  }
  edit(i: any) {
    this.adj.reset({ tipo: 'positivo', cantidad: null, costo_unitario: null, motivo: '' });
    this.rep.reset({ stock_minimo: i.stock_minimo, ubicacion_bodega: i.ubicacion_bodega || '' });
    this.sel.set(i);
  }
  async adjust() {
    if (!checkForm(this.adj)) return;
    const i = this.sel(), v = this.adj.value;
    if (v.tipo === 'negativo' && Number(v.cantidad) > i.stock_disponible) {
      this.adj.controls.cantidad.setErrors({ mensaje: `No puedes restar más de lo disponible (${i.stock_disponible})` });
      return;
    }
    const ok = await this.dialog.confirm({ title: '¿Registrar el ajuste?', message: `${v.tipo === 'positivo' ? 'Se sumarán' : 'Se restarán'} ${v.cantidad} unidades de ${i.nombre}. Quedará en el kardex.`, accept: 'Sí, registrar', tone: v.tipo === 'negativo' ? 'peligro' : 'exito' });
    if (!ok) return;
    const body: any = { id_producto: i.id_producto, tipo: v.tipo, cantidad: Number(v.cantidad), motivo: v.motivo!.trim() };
    if (v.costo_unitario != null && v.costo_unitario !== ('' as any)) body.costo_unitario = Number(v.costo_unitario);
    this.action.run(
      'adj',
      async () => {
        await this.api.post('/admin/inventario/ajustes', body);
        this.notify.success('Ajuste registrado', 'El inventario y el kardex se actualizaron.', { text: 'Ver kardex', url: '/gestion/kardex/' + i.id_producto });
        this.sel.set(null);
        await this.load();
      },
      (e) => applyServerErrors(this.adj, e),
    );
  }
  saveMin() {
    if (!checkForm(this.rep)) return;
    const v = this.rep.value, i = this.sel();
    const body: any = { stock_minimo: Number(v.stock_minimo) };
    if (v.ubicacion_bodega?.trim()) body.ubicacion_bodega = v.ubicacion_bodega.trim();
    this.action.run(
      'min',
      async () => {
        await this.api.put('/admin/inventario/' + i.id_producto, body);
        this.notify.success('Reposición guardada', i.nombre);
        this.sel.set(null);
        await this.load();
      },
      (e) => applyServerErrors(this.rep, e),
    );
  }
}
