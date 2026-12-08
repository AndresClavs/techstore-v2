import { Component, effect, inject, input, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { DialogService } from '../../core/dialog.service';
import { NotifyService } from '../../core/notify.service';
import { FieldComponent } from '../../shared/field.component';
import { V, checkForm } from '../../shared/validators';
import { ESTADOS, EstadoComponent, LoadingComponent, StepsComponent, useAction } from '../../shared/ui';

const FLUJO = ['pendiente', 'pagado', 'preparando', 'enviado', 'entregado'];

@Component({
  selector: 'app-sale',
  imports: [RouterLink, CurrencyPipe, DatePipe, ReactiveFormsModule, FieldComponent, EstadoComponent, LoadingComponent, StepsComponent],
  template: `
    <a routerLink="/gestion/ventas" class="enlace">← Órdenes de venta</a>
    @if (!p()) {
      <app-loading />
    } @else {
      <div class="modulo-cabecera fila-titulo">
        <div>
          <h1>Pedido {{ p().numero_pedido }}</h1>
          <p class="nota">{{ p().direccion_envio?.destinatario }} · {{ p().direccion_envio?.calle_principal }}, {{ p().direccion_envio?.ciudad }} · {{ p().fecha_pedido | date: 'medium' }}</p>
        </div>
        <app-estado [value]="p().estado" />
      </div>
      @if (p().estado !== 'cancelado') { <app-steps [steps]="pasos" [current]="flujo.indexOf(p().estado)" /> }

      <section class="panel siguiente-paso">
        <h2>Siguiente paso</h2>
        @switch (p().estado) {
          @case ('pendiente') {
            @if (pendingPay(); as pay) {
              <p>El cliente registró un pago de <strong>{{ pay.monto | currency: 'USD' }}</strong> que espera tu aprobación.</p>
              @if (auth.hasRole('Administrador')) {
                <div class="form-acciones izquierda">
                  <button type="button" class="btn btn-exito" [class.cargando]="action.busy() === 'aprobar'" (click)="payState(pay, 'aprobado')">✓ Aprobar pago</button>
                  <button type="button" class="btn btn-peligro-suave" (click)="payState(pay, 'rechazado')">✕ Rechazar pago</button>
                </div>
              } @else { <p class="nota">Solo un Administrador puede aprobar pagos.</p> }
            } @else { <p>El cliente aún no registra un pago.</p> }
            <button type="button" class="btn-link" (click)="setState('cancelado')">Cancelar pedido</button>
          }
          @case ('pagado') {
            <p>El pago está aprobado. Elige el transportista para preparar el envío.</p>
            <form [formGroup]="ship" class="form-grid" (ngSubmit)="prepare()" novalidate>
              <app-field label="Transportista" [control]="ship.controls.id_transportista" [required]="true">
                <select formControlName="id_transportista">
                  <option value="">Elige…</option>
                  @for (c of carriers(); track c.id_transportista) { <option [value]="c.id_transportista">{{ c.nombre }}</option> }
                </select>
              </app-field>
              <app-field label="Número de guía" [control]="ship.controls.numero_guia" hint="Opcional · letras, números y guiones">
                <input formControlName="numero_guia" maxlength="50" />
              </app-field>
              <div class="form-acciones ancho izquierda"><button type="submit" class="btn btn-exito" [class.cargando]="action.busy() === 'preparando'">✓ Pasar a preparación</button></div>
            </form>
          }
          @case ('preparando') {
            <p>Cuando el paquete salga de bodega, márcalo como enviado.</p>
            <button type="button" class="btn btn-exito" [class.cargando]="action.busy() === 'enviado'" (click)="setState('enviado')">✓ Marcar como enviado</button>
          }
          @case ('enviado') {
            <p>Confirma cuando el cliente lo reciba.</p>
            <button type="button" class="btn btn-exito" [class.cargando]="action.busy() === 'entregado'" (click)="setState('entregado')">✓ Marcar como entregado</button>
          }
          @default { <p>Este pedido está <strong>{{ etiqueta(p().estado) }}</strong>. No requiere acciones.</p> }
        }
        @if (['pagado', 'preparando', 'enviado', 'entregado'].includes(p().estado)) {
          <p class="nota-ok">✓ La salida de estos productos ya está registrada en el kardex como «Venta».</p>
        }
      </section>

      <div class="grid-2">
        <section class="panel">
          <h2>Productos</h2>
          <table class="tabla">
            <thead><tr><th>Producto</th><th class="num">Cant.</th><th class="num">Precio</th><th class="num">Subtotal</th><th></th></tr></thead>
            <tbody>
              @for (l of p().detalle_pedido; track l.id_detalle) {
                <tr>
                  <td>{{ l.producto.nombre }}</td><td class="num">{{ l.cantidad }}</td>
                  <td class="num">{{ l.precio_unitario | currency: 'USD' }}</td><td class="num">{{ l.subtotal | currency: 'USD' }}</td>
                  <td>@if (bodega) { <a class="btn-link-primario" [routerLink]="['/gestion/kardex', l.id_producto]">Kardex</a> }</td>
                </tr>
              }
            </tbody>
          </table>
          <dl class="totales">
            <div class="fila"><dt>Subtotal</dt><dd>{{ p().subtotal | currency: 'USD' }}</dd></div>
            <div class="fila"><dt>Descuento</dt><dd>{{ p().descuento | currency: 'USD' }}</dd></div>
            <div class="fila"><dt>IVA</dt><dd>{{ p().iva | currency: 'USD' }}</dd></div>
            <div class="fila"><dt>Envío</dt><dd>{{ p().costo_envio | currency: 'USD' }}</dd></div>
            <div class="fila total"><dt>Total</dt><dd>{{ p().total | currency: 'USD' }}</dd></div>
          </dl>
        </section>
        <section class="panel">
          <h2>Historial</h2>
          <ol class="linea-tiempo-vertical">
            @for (h of p().historial_estado_pedido; track h.id_historial) {
              <li><app-estado [value]="h.estado" /> <small class="nota">{{ h.fecha_cambio | date: 'short' }}</small></li>
            }
          </ol>
          <h2>Pagos</h2>
          @for (pay of p().pago; track pay.id_pago) { <p>#{{ pay.id_pago }} · {{ pay.monto | currency: 'USD' }} <app-estado [value]="pay.estado" /></p> } @empty { <p class="nota">Sin pagos.</p> }
          @if (p().factura) { <p>🧾 Factura {{ p().factura.numero_factura }}</p> }
          @if (p().envio?.[0]; as e) { <p>🚚 Envío <app-estado [value]="e.estado" /> · guía {{ e.numero_guia || 'pendiente' }}</p> }
        </section>
      </div>
    }
  `,
})
export class SalePage {
  private api = inject(ApiService);
  private notify = inject(NotifyService);
  private dialog = inject(DialogService);
  readonly auth = inject(AuthService);
  readonly action = useAction();
  readonly id = input.required<string>();
  readonly p = signal<any>(null);
  readonly carriers = signal<any[]>([]);
  readonly flujo = FLUJO;
  readonly pasos = ['Pendiente de pago', 'Pagado', 'Preparando', 'Enviado', 'Entregado'];
  readonly bodega = this.auth.hasRole('Administrador', 'Bodeguero');
  readonly ship = new FormGroup({
    id_transportista: new FormControl('', [V.required]),
    numero_guia: new FormControl('', V.code(3, 50)),
  });
  constructor() {
    effect(() => this.load(this.id()));
  }
  etiqueta(e: string) {
    return ESTADOS[e] ?? e;
  }
  async load(id: string) {
    const [p, c] = await Promise.all([this.api.get('/pedidos/' + id), this.api.get<any[]>('/admin/transportistas')]);
    this.p.set(p);
    this.carriers.set(c.filter((x) => x.activo));
  }
  pendingPay() {
    return this.p().pago.find((x: any) => x.estado === 'pendiente');
  }
  async payState(pay: any, estado: 'aprobado' | 'rechazado') {
    const ok = await this.dialog.confirm(
      estado === 'aprobado'
        ? { title: '¿Aprobar el pago de $' + Number(pay.monto).toFixed(2) + '?', message: 'El pedido pasará a pagado, se descontará el stock y se registrará la salida en el kardex.', accept: 'Sí, aprobar' }
        : { title: '¿Rechazar este pago?', message: 'El cliente deberá registrar un nuevo pago.', accept: 'Sí, rechazar', tone: 'peligro' },
    );
    if (!ok) return;
    this.action.run(estado === 'aprobado' ? 'aprobar' : 'rechazar', async () => {
      await this.api.put('/admin/pagos/' + pay.id_pago + '/estado', { estado });
      if (estado === 'aprobado') this.notify.success('Pago aprobado', 'Stock descontado y kardex actualizado.');
      else this.notify.info('Pago rechazado');
      await this.load(this.id());
    });
  }
  prepare() {
    if (!checkForm(this.ship)) return;
    const v = this.ship.value;
    const body: any = { estado: 'preparando', id_transportista: Number(v.id_transportista) };
    if (v.numero_guia?.trim()) body.numero_guia = v.numero_guia.trim();
    this.action.run('preparando', async () => {
      await this.api.put('/admin/pedidos/' + this.id() + '/estado', body);
      this.notify.success('Pedido en preparación', this.p().numero_pedido);
      await this.load(this.id());
    });
  }
  async setState(estado: string) {
    const cancel = estado === 'cancelado';
    const ok = await this.dialog.confirm(
      cancel
        ? { title: '¿Cancelar ' + this.p().numero_pedido + '?', message: 'Se liberará el stock reservado.', accept: 'Sí, cancelar', tone: 'peligro' }
        : { title: '¿Marcar el pedido como ' + ESTADOS[estado].toLowerCase() + '?', accept: 'Sí, continuar' },
    );
    if (!ok) return;
    this.action.run(estado, async () => {
      await this.api.put('/admin/pedidos/' + this.id() + '/estado', { estado });
      this.notify.success('Pedido ' + ESTADOS[estado].toLowerCase(), this.p().numero_pedido);
      await this.load(this.id());
    });
  }
}
