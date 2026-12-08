import { Component, effect, inject, input, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { DialogService } from '../../core/dialog.service';
import { NotifyService } from '../../core/notify.service';
import { FieldComponent } from '../../shared/field.component';
import { V, applyServerErrors, checkForm } from '../../shared/validators';
import { EstadoComponent, LoadingComponent, useAction } from '../../shared/ui';

const FLUJO = ['pendiente', 'pagado', 'preparando', 'enviado', 'entregado'];

@Component({
  selector: 'app-order',
  imports: [RouterLink, CurrencyPipe, DatePipe, ReactiveFormsModule, FieldComponent, EstadoComponent, LoadingComponent],
  template: `
    <section class="panel seccion-cuenta">
      <a routerLink="/cuenta/pedidos" class="enlace">← Mis pedidos</a>
      @if (!p()) {
        <app-loading />
      } @else {
        <div class="cuenta-cabecera sin-fondo">
          <h2>Pedido {{ p().numero_pedido }}</h2>
          <app-estado [value]="p().estado" />
        </div>
        @if (p().estado !== 'cancelado') {
          <ol class="seguimiento" aria-label="Seguimiento del pedido">
            @for (s of flujo; track s; let i = $index) {
              <li [class.hecho]="i <= flujo.indexOf(p().estado)">{{ etiqueta(s) }}</li>
            }
          </ol>
        }
        <dl class="info-grid">
          <div><dt>Fecha</dt><dd>{{ p().fecha_pedido | date: 'medium' }}</dd></div>
          <div><dt>Entrega</dt><dd>{{ p().direccion_envio?.calle_principal }}, {{ p().direccion_envio?.ciudad }}</dd></div>
          <div><dt>Subtotal</dt><dd>{{ p().subtotal | currency: 'USD' }}</dd></div>
          <div><dt>Descuento</dt><dd>{{ p().descuento | currency: 'USD' }}</dd></div>
          <div><dt>IVA</dt><dd>{{ p().iva | currency: 'USD' }}</dd></div>
          <div><dt>Envío</dt><dd>{{ p().costo_envio | currency: 'USD' }}</dd></div>
          <div><dt>Total</dt><dd class="destacado">{{ p().total | currency: 'USD' }}</dd></div>
        </dl>
        <h3>Productos</h3>
        <ul class="lista-simple">
          @for (l of p().detalle_pedido; track l.id_detalle) {
            <li>
              <span>{{ l.producto.nombre }} × {{ l.cantidad }}</span>
              <strong>{{ +l.subtotal + +l.iva | currency: 'USD' }}</strong>
              @if (p().estado === 'entregado') {
                <button type="button" class="btn btn-secundario btn-sm" (click)="startReturn(l)">↩ Solicitar devolución</button>
              }
            </li>
          }
        </ul>
        @if (retLine(); as l) {
          <form [formGroup]="ret" class="panel panel-borde form-grid" (ngSubmit)="sendReturn()" novalidate>
            <h3 class="ancho">Devolver {{ l.producto.nombre }}</h3>
            <app-field label="Cantidad a devolver" [control]="ret.controls.cantidad" [required]="true" [hint]="'Máximo ' + l.cantidad">
              <input type="number" inputmode="numeric" min="1" [max]="l.cantidad" step="1" formControlName="cantidad" />
            </app-field>
            <app-field label="Motivo" [control]="ret.controls.motivo" [required]="true" hint="Entre 5 y 255 caracteres">
              <input formControlName="motivo" maxlength="255" placeholder="Ej. Llegó con fallas" />
            </app-field>
            <div class="form-acciones ancho">
              <button type="button" class="btn btn-secundario" (click)="retLine.set(null)">Cancelar</button>
              <button type="submit" class="btn btn-exito" [class.cargando]="action.busy() === 'ret'">Enviar solicitud</button>
            </div>
          </form>
        }
        @if (p().factura) { <p>🧾 Factura {{ p().factura.numero_factura }} · {{ p().factura.total | currency: 'USD' }}</p> }
        @if (p().envio?.[0]; as e) { <p>🚚 Envío <app-estado [value]="e.estado" /> · guía {{ e.numero_guia || 'pendiente' }}</p> }
        @for (pay of p().pago; track pay.id_pago) { <p>💳 Pago {{ pay.monto | currency: 'USD' }} <app-estado [value]="pay.estado" /></p> }

        @if (p().estado === 'pendiente') {
          <div class="form-acciones">
            @if (!hasPendingPayment()) {
              <app-field label="Forma de pago">
                <select [value]="metodo() ?? ''" (change)="metodo.set(+$any($event.target).value || null)">
                  <option value="">Elige…</option>
                  @for (m of methods(); track m.id_metodo_pago) { <option [value]="m.id_metodo_pago">{{ m.nombre }}</option> }
                </select>
              </app-field>
              <button type="button" class="btn btn-exito" [class.cargando]="action.busy() === 'pay'" (click)="pay()">Pagar pedido</button>
            }
            <button type="button" class="btn btn-peligro-suave" (click)="cancel()">✕ Cancelar pedido</button>
          </div>
        }
      }
    </section>
  `,
})
export class OrderPage {
  private api = inject(ApiService);
  private notify = inject(NotifyService);
  private dialog = inject(DialogService);
  readonly action = useAction();
  readonly id = input.required<string>();
  readonly p = signal<any>(null);
  readonly methods = signal<any[]>([]);
  readonly metodo = signal<number | null>(null);
  readonly retLine = signal<any>(null);
  readonly flujo = FLUJO;
  readonly ret = new FormGroup({
    cantidad: new FormControl<number | null>(1, [V.required]),
    motivo: new FormControl('', [V.required, V.text(5, 255)]),
  });
  constructor() {
    effect(() => this.load(this.id()));
  }
  etiqueta(s: string) {
    return { pendiente: 'Recibido', pagado: 'Pagado', preparando: 'Preparando', enviado: 'Enviado', entregado: 'Entregado' }[s];
  }
  async load(id: string) {
    const [p, m] = await Promise.all([this.api.get('/pedidos/' + id), this.api.get<any[]>('/metodos-pago')]);
    this.p.set(p);
    this.methods.set(m);
  }
  hasPendingPayment() {
    return this.p().pago.some((x: any) => x.estado === 'pendiente');
  }
  startReturn(l: any) {
    this.ret.reset({ cantidad: 1, motivo: '' });
    this.ret.controls.cantidad.setValidators([V.required, V.integer(1, l.cantidad)]);
    this.retLine.set(l);
  }
  sendReturn() {
    if (!checkForm(this.ret)) return;
    const l = this.retLine();
    this.action.run(
      'ret',
      async () => {
        await this.api.post('/devoluciones', { id_detalle: l.id_detalle, cantidad: Number(this.ret.value.cantidad), motivo: this.ret.value.motivo!.trim() });
        this.notify.success('Devolución solicitada', l.producto.nombre, { text: 'Ver devoluciones', url: '/cuenta/devoluciones' });
        this.retLine.set(null);
      },
      (e) => applyServerErrors(this.ret, e),
    );
  }
  pay() {
    if (!this.metodo()) return this.notify.warn('Elige una forma de pago.');
    this.action.run('pay', async () => {
      const r = await this.api.post('/pedidos/' + this.id() + '/pagos', { id_metodo_pago: this.metodo() });
      this.notify.success('Pago registrado', r.estado === 'aprobado' ? 'Tu pedido ya está pagado.' : 'Queda pendiente de aprobación.');
      await this.load(this.id());
    });
  }
  async cancel() {
    const ok = await this.dialog.confirm({ title: '¿Cancelar el pedido ' + this.p().numero_pedido + '?', message: 'Se liberarán los productos reservados. No se puede deshacer.', accept: 'Sí, cancelar pedido', cancel: 'No, mantenerlo', tone: 'peligro' });
    if (!ok) return;
    this.action.run('cancel', async () => {
      await this.api.post('/pedidos/' + this.id() + '/cancelar', {});
      this.notify.info('Pedido cancelado', this.p().numero_pedido);
      await this.load(this.id());
    });
  }
}
