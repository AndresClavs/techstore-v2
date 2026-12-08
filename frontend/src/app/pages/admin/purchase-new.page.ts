import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiError, ApiService } from '../../core/api.service';
import { DialogService } from '../../core/dialog.service';
import { NotifyService } from '../../core/notify.service';
import { FieldComponent } from '../../shared/field.component';
import { V, applyServerErrors, checkForm } from '../../shared/validators';
import { LoadingComponent, StepsComponent, useAction } from '../../shared/ui';
import { LIMITE_UNIDADES } from './purchases.page';

interface Linea {
  id_producto: number;
  nombre: string;
  cantidad_solicitada: number;
  costo_unitario: number;
  iva: number;
}

@Component({
  selector: 'app-purchase-new',
  imports: [RouterLink, CurrencyPipe, DecimalPipe, ReactiveFormsModule, FieldComponent, StepsComponent, LoadingComponent],
  template: `
    <a routerLink="/gestion/compras" class="enlace">← Órdenes de compra</a>
    <div class="modulo-cabecera"><h1>Nueva orden de compra</h1></div>
    <app-steps [steps]="['Proveedor', 'Productos', 'Revisar y guardar']" [current]="step()" />
    @if (!suppliers()) {
      <app-loading />
    } @else {
      <section class="panel">
        @switch (step()) {
          @case (0) {
            <h2>1. ¿A qué proveedor le compras?</h2>
            @if (!suppliers()!.length) {
              <p class="alerta-error">No hay proveedores activos. <a routerLink="/gestion/proveedores" class="enlace">Registra uno primero</a>.</p>
            }
            <form [formGroup]="head" class="form-grid" (ngSubmit)="next()" novalidate>
              <app-field label="Proveedor" [control]="head.controls.id_proveedor" [required]="true" [wide]="true" hint="Solo aparecen proveedores activos">
                <select formControlName="id_proveedor">
                  <option value="">Selecciona un proveedor…</option>
                  @for (s of suppliers(); track s.id_proveedor) { <option [value]="s.id_proveedor">{{ s.razon_social }} · RUC {{ s.ruc }}</option> }
                </select>
              </app-field>
              <app-field label="Fecha de entrega esperada" [control]="head.controls.fecha_entrega_esperada" hint="Opcional · desde hoy">
                <input type="date" formControlName="fecha_entrega_esperada" [min]="today" />
              </app-field>
              <app-field label="Observaciones" [control]="head.controls.observaciones" hint="Opcional · máximo 500 caracteres">
                <input formControlName="observaciones" maxlength="500" />
              </app-field>
              <div class="form-acciones ancho"><button type="submit" class="btn btn-primario" [class.cargando]="action.busy() === 'linked'">Continuar a productos →</button></div>
            </form>
          }
          @case (1) {
            <h2>2. Agrega los productos</h2>
            <p class="politica"><strong>Política de la empresa:</strong> máximo {{ limite | number }} unidades por orden de compra a un proveedor.</p>
            <form [formGroup]="line" class="linea-oc" (ngSubmit)="addLine()" novalidate>
              <app-field label="Producto" [control]="line.controls.id_producto" [required]="true">
                <select formControlName="id_producto" (change)="prefillCost()">
                  <option value="">Selecciona un producto…</option>
                  @if (linkedProducts().length) {
                    <optgroup label="Productos de este proveedor">
                      @for (p of linkedProducts(); track p.id_producto) { <option [value]="p.id_producto">{{ p.nombre }} · {{ p.sku }}</option> }
                    </optgroup>
                  }
                  <optgroup label="Otros productos">
                    @for (p of otherProducts(); track p.id_producto) { <option [value]="p.id_producto">{{ p.nombre }} · {{ p.sku }}</option> }
                  </optgroup>
                </select>
              </app-field>
              <app-field label="Cantidad" [control]="line.controls.cantidad" [required]="true" hint="Unidades enteras">
                <input type="number" inputmode="numeric" min="1" step="1" formControlName="cantidad" placeholder="Ej. 50" />
              </app-field>
              <app-field label="Costo unitario ($)" [control]="line.controls.costo" [required]="true" hint="Hasta 2 decimales">
                <input type="number" inputmode="decimal" min="0.01" step="0.01" formControlName="costo" placeholder="0.00" />
              </app-field>
              <button type="submit" class="btn btn-primario">+ Agregar</button>
            </form>
            <div class="medidor" [class.alerta]="units() > limite * 0.8 && units() <= limite" [class.excedido]="units() > limite">
              <p><strong>Unidades en la orden: {{ units() | number }} / {{ limite | number }}</strong> · disponible {{ (limite - units()) | number }}</p>
              <div class="medidor-barra"><span [style.width.%]="(units() / limite) * 100"></span></div>
            </div>
            @if (lines().length) {
              <div class="tabla-scroll">
                <table class="tabla">
                  <thead><tr><th>Producto</th><th class="num">Cantidad</th><th class="num">Costo</th><th class="num">Subtotal</th><th></th></tr></thead>
                  <tbody>
                    @for (l of lines(); track l.id_producto) {
                      <tr>
                        <td>{{ l.nombre }}</td><td class="num">{{ l.cantidad_solicitada | number }}</td>
                        <td class="num">{{ l.costo_unitario | currency: 'USD' }}</td><td class="num">{{ l.cantidad_solicitada * l.costo_unitario | currency: 'USD' }}</td>
                        <td><button type="button" class="btn btn-peligro-suave btn-sm" (click)="removeLine(l)">Quitar</button></td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <p class="nota centrado">Todavía no agregas productos.</p>
            }
            <div class="form-acciones">
              <button type="button" class="btn btn-secundario" (click)="step.set(0)">← Cambiar proveedor</button>
              <button type="button" class="btn btn-primario" (click)="review()">Revisar orden →</button>
            </div>
          }
          @case (2) {
            <h2>3. Revisa y guarda</h2>
            <dl class="info-grid">
              <div><dt>Proveedor</dt><dd>{{ supplier()?.razon_social }}</dd></div>
              <div><dt>Entrega esperada</dt><dd>{{ head.value.fecha_entrega_esperada || '—' }}</dd></div>
              <div><dt>Unidades</dt><dd>{{ units() | number }}</dd></div>
              <div><dt>Subtotal</dt><dd>{{ totals().sub | currency: 'USD' }}</dd></div>
              <div><dt>IVA</dt><dd>{{ totals().iva | currency: 'USD' }}</dd></div>
              <div><dt>Total</dt><dd class="destacado">{{ totals().sub + totals().iva | currency: 'USD' }}</dd></div>
            </dl>
            <ul class="lista-simple">
              @for (l of lines(); track l.id_producto) { <li><span>{{ l.cantidad_solicitada | number }} × {{ l.nombre }}</span><strong>{{ l.cantidad_solicitada * l.costo_unitario | currency: 'USD' }}</strong></li> }
            </ul>
            <div class="form-acciones">
              <button type="button" class="btn btn-secundario" (click)="step.set(1)">← Editar productos</button>
              <button type="button" class="btn btn-secundario" [class.cargando]="action.busy() === 'draft'" (click)="save(false)">Guardar como borrador</button>
              <button type="button" class="btn btn-exito" [class.cargando]="action.busy() === 'send'" (click)="save(true)">✓ Guardar y enviar al proveedor</button>
            </div>
          }
        }
      </section>
    }
  `,
})
export class PurchaseNewPage {
  private api = inject(ApiService);
  private notify = inject(NotifyService);
  private dialog = inject(DialogService);
  private router = inject(Router);
  readonly action = useAction();
  readonly limite = LIMITE_UNIDADES;
  readonly today = new Date().toISOString().slice(0, 10);
  readonly step = signal(0);
  readonly suppliers = signal<any[] | null>(null);
  readonly products = signal<any[]>([]);
  readonly linked = signal<any[]>([]);
  readonly lines = signal<Linea[]>([]);
  readonly head = new FormGroup({
    id_proveedor: new FormControl('', [V.required]),
    fecha_entrega_esperada: new FormControl('', V.futureDate),
    observaciones: new FormControl('', V.text(3, 500)),
  });
  readonly line = new FormGroup({
    id_producto: new FormControl('', [V.required]),
    cantidad: new FormControl<number | null>(null, [V.required, V.integer(1, LIMITE_UNIDADES)]),
    costo: new FormControl<number | null>(null, [V.required, V.decimal(0.01, 999999)]),
  });
  readonly units = computed(() => this.lines().reduce((a, l) => a + l.cantidad_solicitada, 0));
  readonly totals = computed(() => ({
    sub: this.lines().reduce((a, l) => a + l.cantidad_solicitada * l.costo_unitario, 0),
    iva: this.lines().reduce((a, l) => a + l.cantidad_solicitada * l.costo_unitario * (l.iva / 100), 0),
  }));
  readonly linkedProducts = computed(() => this.products().filter((p) => this.linked().some((l) => l.id_producto === p.id_producto)));
  readonly otherProducts = computed(() => this.products().filter((p) => !this.linked().some((l) => l.id_producto === p.id_producto)));
  supplier() {
    return this.suppliers()?.find((s) => s.id_proveedor === Number(this.head.value.id_proveedor));
  }

  constructor() {
    this.load();
  }
  async load() {
    const [s, p] = await Promise.all([this.api.get<any[]>('/admin/proveedores', { limite: 100 }), this.api.get<any[]>('/productos', { limite: 100 })]);
    this.products.set(p);
    this.suppliers.set(s.filter((x) => x.activo));
  }
  next() {
    if (!checkForm(this.head)) return;
    this.action.run('linked', async () => {
      this.linked.set(await this.api.get<any[]>('/admin/proveedores/' + this.head.value.id_proveedor + '/productos'));
      this.step.set(1);
    });
  }
  prefillCost() {
    const l = this.linked().find((x) => x.id_producto === Number(this.line.value.id_producto));
    if (l) this.line.controls.costo.setValue(Number(l.costo_compra));
  }
  private policy(total: number) {
    return this.dialog.alert(
      'Política de la empresa',
      `No se pueden comprar más de ${this.limite.toLocaleString('es-EC')} unidades a un proveedor en una misma orden de compra. Con esta línea la orden sumaría ${total.toLocaleString('es-EC')} unidades.`,
      'peligro',
    );
  }
  addLine() {
    if (!checkForm(this.line)) return;
    const id = Number(this.line.value.id_producto),
      qty = Number(this.line.value.cantidad),
      cost = Number(this.line.value.costo);
    const total = this.units() + qty;
    if (total > this.limite) {
      this.policy(total);
      return;
    }
    const p = this.products().find((x) => x.id_producto === id);
    const existing = this.lines().find((l) => l.id_producto === id);
    this.lines.update((list) =>
      existing
        ? list.map((l) => (l === existing ? { ...l, cantidad_solicitada: l.cantidad_solicitada + qty, costo_unitario: cost } : l))
        : [...list, { id_producto: id, nombre: p.nombre, cantidad_solicitada: qty, costo_unitario: cost, iva: Number(p.porcentaje_iva ?? 15) }],
    );
    this.notify.show('exito', existing ? 'Cantidad sumada' : 'Producto agregado', `${p.nombre} · ${qty.toLocaleString('es-EC')} u.`, undefined, 2000);
    this.line.reset({ id_producto: '', cantidad: null, costo: null });
  }
  removeLine(l: Linea) {
    this.lines.update((list) => list.filter((x) => x !== l));
  }
  review() {
    if (!this.lines().length) return this.notify.warn('Agrega al menos un producto a la orden.', 'Orden vacía');
    this.step.set(2);
  }
  save(send: boolean) {
    const v = this.head.value;
    const body: any = {
      id_proveedor: Number(v.id_proveedor),
      detalles: this.lines().map(({ id_producto, cantidad_solicitada, costo_unitario }) => ({ id_producto, cantidad_solicitada, costo_unitario })),
    };
    if (v.fecha_entrega_esperada) body.fecha_entrega_esperada = v.fecha_entrega_esperada;
    if (v.observaciones?.trim()) body.observaciones = v.observaciones.trim();
    this.action.run(
      send ? 'send' : 'draft',
      async () => {
        const oc = await this.api.post('/admin/ordenes-compra', body);
        if (send) await this.api.post('/admin/ordenes-compra/' + oc.id_orden_compra + '/enviar', {});
        this.notify.success('Orden de compra creada', oc.numero_orden + (send ? ' fue enviada al proveedor.' : ' quedó como borrador.'));
        this.router.navigate(['/gestion/compras', oc.id_orden_compra]);
      },
      (e) => {
        if (e instanceof ApiError && e.message.startsWith('Política')) {
          this.dialog.alert('Política de la empresa', e.message, 'peligro');
          return true;
        }
        return applyServerErrors(this.head, e);
      },
    );
  }
}
