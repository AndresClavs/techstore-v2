import { Component, effect, inject, input, signal } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { DialogService } from '../../core/dialog.service';
import { NotifyService } from '../../core/notify.service';
import { FieldComponent } from '../../shared/field.component';
import { V, checkForm } from '../../shared/validators';
import { EstadoComponent, LoadingComponent, StepsComponent, useAction } from '../../shared/ui';

const FLUJO = ['borrador', 'enviada', 'recibida_parcial', 'recibida_total'];

@Component({
  selector: 'app-purchase',
  imports: [RouterLink, CurrencyPipe, DatePipe, DecimalPipe, ReactiveFormsModule, FieldComponent, EstadoComponent, LoadingComponent, StepsComponent],
  template: `
    <a routerLink="/gestion/compras" class="enlace">← Órdenes de compra</a>
    @if (!oc()) {
      <app-loading />
    } @else {
      <div class="modulo-cabecera fila-titulo">
        <div>
          <h1>Orden {{ oc().numero_orden }}</h1>
          <p class="nota">{{ oc().proveedor.razon_social }} · RUC {{ oc().proveedor.ruc }} · emitida {{ oc().fecha_emision | date: 'medium' }}</p>
        </div>
        <app-estado [value]="oc().estado" />
      </div>
      @if (oc().estado !== 'cancelada') { <app-steps [steps]="['Borrador', 'Enviada', 'Recibida parcial', 'Recibida total']" [current]="flujo.indexOf(oc().estado)" /> }

      <section class="panel siguiente-paso">
        <h2>Siguiente paso</h2>
        @switch (oc().estado) {
          @case ('borrador') {
            <p>La orden aún no se envía. Revísala y envíala al proveedor.</p>
            <div class="form-acciones izquierda">
              <button type="button" class="btn btn-exito" [class.cargando]="action.busy() === 'send'" (click)="send()">✓ Enviar al proveedor</button>
              <button type="button" class="btn btn-peligro-suave" (click)="cancel()">✕ Cancelar orden</button>
            </div>
          }
          @case ('recibida_total') { <p>✓ Toda la mercadería fue recibida. Las entradas ya están en el kardex.</p> }
          @case ('cancelada') { <p>Esta orden fue cancelada.</p> }
          @default {
            <p>Registra lo que llegó. Solo las unidades <strong>aceptadas</strong> entran al inventario y al kardex.</p>
            <form [formGroup]="rec" (ngSubmit)="receive()" novalidate>
              <div formArrayName="lineas" class="recepcion-lineas">
                @for (g of lineas.controls; track $index; let i = $index) {
                  <div class="recepcion-fila" [formGroupName]="i">
                    <div><strong>{{ pending()[i].producto.nombre }}</strong><small class="nota bloque">Pendiente: {{ pending()[i].pend | number }}</small></div>
                    <app-field label="Aceptadas" [control]="g.get('ok')"><input type="number" inputmode="numeric" min="0" [max]="pending()[i].pend" step="1" formControlName="ok" /></app-field>
                    <app-field label="Rechazadas" [control]="g.get('bad')"><input type="number" inputmode="numeric" min="0" step="1" formControlName="bad" /></app-field>
                  </div>
                }
              </div>
              <app-field label="Guía de remisión del proveedor" [control]="rec.controls.guia" hint="Opcional · letras, números y guiones">
                <input formControlName="guia" maxlength="50" />
              </app-field>
              <div class="form-acciones">
                @if (oc().estado === 'enviada') { <button type="button" class="btn btn-peligro-suave" (click)="cancel()">✕ Cancelar orden</button> }
                <button type="submit" class="btn btn-exito" [class.cargando]="action.busy() === 'rec'">✓ Registrar recepción</button>
              </div>
            </form>
          }
        }
      </section>

      <section class="panel">
        <h2>Productos ({{ units() | number }} unidades)</h2>
        <div class="tabla-scroll">
          <table class="tabla">
            <thead><tr><th>Producto</th><th class="num">Solicitada</th><th class="num">Recibida</th><th class="num">Pendiente</th><th class="num">Costo</th><th class="num">Subtotal</th><th></th></tr></thead>
            <tbody>
              @for (l of oc().detalle_orden_compra; track l.id_detalle_oc) {
                <tr>
                  <td>{{ l.producto.nombre }}</td>
                  <td class="num">{{ l.cantidad_solicitada | number }}</td><td class="num">{{ l.cantidad_recibida | number }}</td>
                  <td class="num">{{ l.cantidad_solicitada - l.cantidad_recibida | number }}</td>
                  <td class="num">{{ l.costo_unitario | currency: 'USD' }}</td><td class="num">{{ l.subtotal | currency: 'USD' }}</td>
                  <td><a class="btn-link-primario" [routerLink]="['/gestion/kardex', l.id_producto]">Ver kardex</a></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <dl class="totales">
          <div class="fila"><dt>Subtotal</dt><dd>{{ oc().subtotal | currency: 'USD' }}</dd></div>
          <div class="fila"><dt>IVA</dt><dd>{{ oc().iva | currency: 'USD' }}</dd></div>
          <div class="fila total"><dt>Total</dt><dd>{{ oc().total | currency: 'USD' }}</dd></div>
        </dl>
        @if (oc().observaciones) { <p class="nota">Observaciones: {{ oc().observaciones }}</p> }
      </section>

      @if (oc().recepcion_compra.length) {
        <section class="panel">
          <h2>Recepciones</h2>
          <table class="tabla">
            <thead><tr><th>Número</th><th>Fecha</th><th>Guía</th><th>Estado</th><th></th></tr></thead>
            <tbody>
              @for (r of oc().recepcion_compra; track r.id_recepcion) {
                <tr>
                  <td>{{ r.numero_recepcion }}</td><td>{{ r.fecha_recepcion | date: 'short' }}</td><td>{{ r.guia_remision_proveedor || '—' }}</td>
                  <td><app-estado [value]="r.estado" /></td>
                  <td>@if (r.estado === 'completada') { <button type="button" class="btn btn-peligro-suave btn-sm" (click)="annul(r)">Anular</button> }</td>
                </tr>
              }
            </tbody>
          </table>
        </section>
      }
    }
  `,
})
export class PurchasePage {
  private api = inject(ApiService);
  private notify = inject(NotifyService);
  private dialog = inject(DialogService);
  readonly action = useAction();
  readonly id = input.required<string>();
  readonly oc = signal<any>(null);
  readonly pending = signal<any[]>([]);
  readonly flujo = FLUJO;
  readonly lineas = new FormArray<FormGroup>([]);
  readonly rec = new FormGroup({ lineas: this.lineas, guia: new FormControl('', V.code(3, 50)) });
  constructor() {
    effect(() => this.load(this.id()));
  }
  units() {
    return this.oc().detalle_orden_compra.reduce((a: number, l: any) => a + l.cantidad_solicitada, 0);
  }
  async load(id: string) {
    const oc = await this.api.get('/admin/ordenes-compra/' + id);
    const pend = oc.detalle_orden_compra
      .map((l: any) => ({ ...l, pend: l.cantidad_solicitada - l.cantidad_recibida }))
      .filter((l: any) => l.pend > 0);
    this.lineas.clear();
    for (const l of pend)
      this.lineas.push(
        new FormGroup({
          ok: new FormControl<number | null>(l.pend, [V.required, V.integer(0, l.pend)]),
          bad: new FormControl<number | null>(0, [V.required, V.integer(0, 1000000)]),
        }),
      );
    this.rec.controls.guia.reset('');
    this.pending.set(pend);
    this.oc.set(oc);
  }
  async send() {
    if (!(await this.dialog.confirm({ title: '¿Enviar la orden ' + this.oc().numero_orden + '?', message: 'Después ya no podrás editar sus productos.', accept: 'Sí, enviar' }))) return;
    this.action.run('send', async () => {
      await this.api.post('/admin/ordenes-compra/' + this.id() + '/enviar', {});
      this.notify.success('Orden enviada al proveedor', this.oc().proveedor.razon_social);
      await this.load(this.id());
    });
  }
  async cancel() {
    if (!(await this.dialog.confirm({ title: '¿Cancelar la orden ' + this.oc().numero_orden + '?', message: 'La orden quedará anulada y no podrá recibirse.', accept: 'Sí, cancelar', tone: 'peligro' }))) return;
    this.action.run('cancel', async () => {
      await this.api.delete('/admin/ordenes-compra/' + this.id());
      this.notify.info('Orden cancelada', this.oc().numero_orden);
      await this.load(this.id());
    });
  }
  async receive() {
    if (!checkForm(this.rec)) return;
    const detalles = this.pending()
      .map((l, i) => ({ id_detalle_oc: l.id_detalle_oc, cantidad_recibida: Number(this.lineas.at(i).value.ok), cantidad_rechazada: Number(this.lineas.at(i).value.bad) }))
      .filter((d) => d.cantidad_recibida + d.cantidad_rechazada > 0);
    if (!detalles.length) return this.notify.warn('Indica al menos una cantidad recibida o rechazada.', 'Recepción vacía');
    const total = detalles.reduce((a, d) => a + d.cantidad_recibida, 0);
    if (!(await this.dialog.confirm({ title: '¿Registrar la recepción?', message: `${total.toLocaleString('es-EC')} unidades entrarán al inventario y se registrarán en el kardex.`, accept: 'Sí, registrar' }))) return;
    const body: any = { detalles };
    if (this.rec.value.guia?.trim()) body.guia_remision_proveedor = this.rec.value.guia.trim();
    this.action.run('rec', async () => {
      const r = await this.api.post('/admin/ordenes-compra/' + this.id() + '/recepciones', body);
      this.notify.success('Recepción ' + r.numero_recepcion + ' registrada', `${total.toLocaleString('es-EC')} unidades ingresaron al inventario. El kardex se actualizó.`);
      await this.load(this.id());
    });
  }
  async annul(r: any) {
    if (!(await this.dialog.confirm({ title: '¿Anular la recepción ' + r.numero_recepcion + '?', message: 'Se descontarán esas unidades del inventario con movimientos inversos en el kardex.', accept: 'Sí, anular', tone: 'peligro' }))) return;
    this.action.run('annul', async () => {
      await this.api.post('/admin/recepciones/' + r.id_recepcion + '/anular', {});
      this.notify.info('Recepción anulada', 'El kardex se actualizó.');
      await this.load(this.id());
    });
  }
}
