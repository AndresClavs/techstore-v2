import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiError, ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { CartService } from '../../core/cart.service';
import { DialogService } from '../../core/dialog.service';
import { NotifyService } from '../../core/notify.service';
import { AddressFormComponent } from '../../shared/address-form';
import { FieldComponent } from '../../shared/field.component';
import { V } from '../../shared/validators';
import { EmptyComponent, LoadingComponent, StepsComponent, useAction } from '../../shared/ui';

@Component({
  selector: 'app-cart',
  imports: [CurrencyPipe, RouterLink, ReactiveFormsModule, FieldComponent, AddressFormComponent, StepsComponent, LoadingComponent, EmptyComponent],
  template: `
    @if (!auth.loggedIn()) {
      <section class="panel centrado">
        <p class="vacio-icono" aria-hidden="true">🛒</p>
        <h1>Tu carrito te espera</h1>
        <p>Para comprar necesitas una cuenta. Es gratis y toma menos de un minuto.</p>
        <div class="form-acciones centrado">
          <a class="btn btn-primario" routerLink="/ingresar" [queryParams]="{ volver: '/carrito' }">Ingresar</a>
          <a class="btn btn-secundario" routerLink="/registro" [queryParams]="{ volver: '/carrito' }">Crear cuenta</a>
        </div>
      </section>
    } @else if (done(); as o) {
      <section class="panel centrado exito-compra" aria-live="polite">
        <div class="dialogo-icono exito" aria-hidden="true">✓</div>
        <h1>{{ o.paid ? '¡Compra realizada!' : '¡Pedido registrado!' }}</h1>
        <p>{{ o.paid ? 'Tu pago fue aprobado. Te avisaremos cuando enviemos tu pedido.' : 'Tu pedido quedó reservado. El pago está pendiente de aprobación por la tienda.' }}</p>
        <dl class="resumen-pedido">
          <dt>Pedido</dt><dd>{{ o.numero }}</dd>
          <dt>Total</dt><dd class="destacado">{{ o.total | currency: 'USD' }}</dd>
          <dt>Pago</dt><dd>{{ o.paid ? 'Aprobado ✓' : 'Pendiente' }}</dd>
        </dl>
        <div class="form-acciones centrado">
          <a class="btn btn-secundario" routerLink="/">Seguir comprando</a>
          <a class="btn btn-exito" [routerLink]="['/cuenta/pedidos', o.id]">Ver mi pedido</a>
        </div>
      </section>
    } @else if (!cart()) {
      <app-loading text="Cargando tu carrito…" />
    } @else if (!cart().items.length) {
      <section class="panel"><app-empty icon="🛒" text="Tu carrito está vacío. Agrega productos desde el catálogo." link="/" linkText="Ir al catálogo" /></section>
    } @else {
      <h1 class="titulo-pagina">Finalizar compra</h1>
      <app-steps [steps]="steps" [current]="step()" />
      <div class="checkout-layout">
        <section class="panel" aria-live="polite">
          @switch (step()) {
            @case (0) {
              <div class="panel-cabecera">
                <h2>1. Revisa tu carrito</h2>
                <button type="button" class="btn btn-peligro-suave btn-sm" (click)="empty()">🗑 Vaciar carrito</button>
              </div>
              <ul class="lista-carrito">
                @for (i of cart().items; track i.id_item) {
                  <li class="item-carrito">
                    <img [src]="i.imagen || 'assets/img/placeholder.svg'" [alt]="i.nombre" />
                    <div>
                      <h3>{{ i.nombre }}</h3>
                      <p class="unitario">{{ i.precio_actual | currency: 'USD' }} c/u · {{ i.stock_disponible }} disponibles</p>
                      @if (i.precio_cambio) { <p class="aviso-precio">⚠ El precio cambió desde que lo añadiste.</p> }
                    </div>
                    <p class="linea-total">{{ i.subtotal | currency: 'USD' }}</p>
                    <div class="item-controles" role="group" [attr.aria-label]="'Cantidad de ' + i.nombre">
                      <button type="button" class="btn-qty" (click)="change(i, i.cantidad - 1)" [disabled]="!!action.busy()" [attr.aria-label]="'Quitar una unidad de ' + i.nombre">−</button>
                      <span class="cantidad-valor">{{ i.cantidad }}</span>
                      <button type="button" class="btn-qty" (click)="change(i, i.cantidad + 1)" [disabled]="!!action.busy() || i.cantidad >= i.stock_disponible" [attr.aria-label]="'Añadir una unidad de ' + i.nombre">+</button>
                      <button type="button" class="btn btn-peligro-suave btn-sm" (click)="remove(i)">✕ Quitar</button>
                    </div>
                  </li>
                }
              </ul>
              <div class="form-acciones">
                <a routerLink="/" class="btn btn-secundario">← Seguir comprando</a>
                <button type="button" class="btn btn-primario" (click)="go(1)">Continuar con la entrega →</button>
              </div>
            }
            @case (1) {
              <h2>2. ¿Dónde lo entregamos?</h2>
              @if (dirs().length && !addingAddress()) {
                <fieldset class="opciones" [class.grupo-invalido]="showErrors() && !envio()">
                  <legend class="sr-only">Dirección de entrega</legend>
                  @for (d of dirs(); track d.id_direccion) {
                    <label class="opcion">
                      <input type="radio" name="dir" [checked]="envio() === d.id_direccion" (change)="envio.set(d.id_direccion)" />
                      <span><strong>{{ d.destinatario }}</strong><small>{{ d.calle_principal }}, {{ d.ciudad }} · {{ d.provincia }}</small></span>
                      @if (d.es_predeterminada) { <span class="estado aprobado">Principal</span> }
                    </label>
                  }
                </fieldset>
                @if (showErrors() && !envio()) { <small class="campo-error" role="alert">✕ Elige una dirección de entrega</small> }
                <button type="button" class="btn-link-primario" (click)="addingAddress.set(true)">+ Usar una dirección nueva</button>
                <label class="check">
                  <input type="checkbox" [checked]="sameBilling()" (change)="sameBilling.set(!sameBilling())" /> Facturar a la misma dirección
                </label>
                @if (!sameBilling()) {
                  <app-field label="Dirección de facturación" [required]="true">
                    <select [value]="factura() ?? ''" (change)="factura.set(+$any($event.target).value || null)">
                      <option value="">Elige una dirección…</option>
                      @for (d of dirs(); track d.id_direccion) { <option [value]="d.id_direccion">{{ d.destinatario }} · {{ d.calle_principal }}</option> }
                    </select>
                  </app-field>
                  @if (showErrors() && !factura()) { <small class="campo-error" role="alert">✕ Elige la dirección de facturación</small> }
                }
              } @else {
                <p class="nota">{{ dirs().length ? 'Agrega la nueva dirección:' : 'Aún no tienes direcciones. Agrega una para continuar:' }}</p>
                <app-address-form [cancelable]="dirs().length > 0" (saved)="addressSaved($event)" (cancel)="addingAddress.set(false)" />
              }
              <h3 class="subtitulo">Método de envío</h3>
              <fieldset class="opciones" [class.grupo-invalido]="showErrors() && !envioMetodo()">
                <legend class="sr-only">Método de envío</legend>
                @for (m of shipping(); track m.id_metodo_envio) {
                  <label class="opcion">
                    <input type="radio" name="envio" [checked]="envioMetodo() === m.id_metodo_envio" (change)="envioMetodo.set(m.id_metodo_envio)" />
                    <span><strong>{{ m.nombre }}</strong><small>{{ m.dias_estimados ? 'Llega en ' + m.dias_estimados + (m.dias_estimados === 1 ? ' día' : ' días') : 'Retira hoy mismo' }}</small></span>
                    <span class="opcion-precio">{{ m.costo_base > 0 ? (m.costo_base | currency: 'USD') : 'Gratis' }}</span>
                  </label>
                }
              </fieldset>
              @if (showErrors() && !envioMetodo()) { <small class="campo-error" role="alert">✕ Elige cómo quieres recibirlo</small> }
              <div class="form-acciones">
                <button type="button" class="btn btn-secundario" (click)="go(0)">← Volver al carrito</button>
                <button type="button" class="btn btn-primario" (click)="go(2)">Continuar al pago →</button>
              </div>
            }
            @case (2) {
              <h2>3. ¿Cómo quieres pagar?</h2>
              <fieldset class="opciones" [class.grupo-invalido]="showErrors() && !pago()">
                <legend class="sr-only">Forma de pago</legend>
                @for (m of methods(); track m.id_metodo_pago) {
                  <label class="opcion">
                    <input type="radio" name="pago" [checked]="pago() === m.id_metodo_pago" (change)="pago.set(m.id_metodo_pago)" />
                    <span><strong>{{ icon(m.tipo) }} {{ m.nombre }}</strong><small>{{ m.tipo === 'tarjeta' ? 'Pago simulado con aprobación inmediata' : 'Queda pendiente hasta que la tienda lo apruebe' }}</small></span>
                  </label>
                }
              </fieldset>
              @if (showErrors() && !pago()) { <small class="campo-error" role="alert">✕ Elige una forma de pago</small> }
              <h3 class="subtitulo">¿Tienes un cupón?</h3>
              <div class="cupon-fila">
                <app-field label="Código del cupón" [control]="couponCtrl" hint="Opcional · ej. BIENVENIDO10">
                  <input [formControl]="couponCtrl" maxlength="30" class="mayusculas" [class.ok]="coupon()" (keydown.enter)="$event.preventDefault(); applyCoupon()" />
                </app-field>
                @if (coupon()) {
                  <button type="button" class="btn btn-peligro-suave" (click)="removeCoupon()">Quitar</button>
                } @else {
                  <button type="button" class="btn btn-secundario" [class.cargando]="action.busy() === 'coupon'" (click)="applyCoupon()">Aplicar</button>
                }
              </div>
              @if (coupon(); as cp) { <p class="cupon-estado ok">✓ Cupón {{ cp.codigo }} aplicado: ahorras {{ cp.descuento_calculado | currency: 'USD' }}</p> }
              <div class="form-acciones">
                <button type="button" class="btn btn-secundario" (click)="go(1)">← Volver a la entrega</button>
                <button type="button" class="btn btn-primario" (click)="go(3)">Revisar mi pedido →</button>
              </div>
            }
            @case (3) {
              <h2>4. Revisa y confirma</h2>
              <div class="revision">
                <div class="revision-bloque">
                  <h3>Productos <button type="button" class="btn-link-primario" (click)="go(0)">Cambiar</button></h3>
                  @for (i of cart().items; track i.id_item) { <p>{{ i.cantidad }} × {{ i.nombre }} <strong>{{ i.subtotal | currency: 'USD' }}</strong></p> }
                </div>
                <div class="revision-bloque">
                  <h3>Entrega <button type="button" class="btn-link-primario" (click)="go(1)">Cambiar</button></h3>
                  <p>{{ dirLabel(envio()) }}</p>
                  <p class="nota">{{ shipMethod()?.nombre }} · {{ (shipMethod()?.costo_base || 0) > 0 ? (shipMethod()?.costo_base | currency: 'USD') : 'Gratis' }}</p>
                </div>
                <div class="revision-bloque">
                  <h3>Pago <button type="button" class="btn-link-primario" (click)="go(2)">Cambiar</button></h3>
                  <p>{{ payMethod()?.nombre }}{{ coupon() ? ' · cupón ' + coupon().codigo : '' }}</p>
                </div>
              </div>
              <div class="form-acciones">
                <button type="button" class="btn btn-secundario" (click)="go(2)">← Volver</button>
                <button type="button" class="btn btn-exito btn-grande" [class.cargando]="action.busy() === 'order'" (click)="placeOrder()">✓ Confirmar y pagar {{ total() | currency: 'USD' }}</button>
              </div>
              <p class="nota-segura">🔒 Pago simulado: no se cobra dinero real.</p>
            }
          }
        </section>

        <aside class="panel resumen-lateral" aria-labelledby="t-resumen">
          <h2 id="t-resumen">Resumen</h2>
          <dl class="totales">
            <div class="fila"><dt>Productos ({{ cart().resumen.total_items }})</dt><dd>{{ cart().resumen.subtotal | currency: 'USD' }}</dd></div>
            @if (coupon()) { <div class="fila descuento"><dt>Descuento</dt><dd>−{{ coupon().descuento_calculado | currency: 'USD' }}</dd></div> }
            <div class="fila"><dt>IVA</dt><dd>{{ iva() | currency: 'USD' }}</dd></div>
            <div class="fila"><dt>Envío</dt><dd>{{ shipMethod() ? ((shipMethod()!.costo_base > 0) ? (shipMethod()!.costo_base | currency: 'USD') : 'Gratis') : 'Por elegir' }}</dd></div>
            <div class="fila total"><dt>Total</dt><dd>{{ total() | currency: 'USD' }}</dd></div>
          </dl>
        </aside>
      </div>
    }
  `,
})
export class CartPage {
  private api = inject(ApiService);
  private cartSvc = inject(CartService);
  private notify = inject(NotifyService);
  private dialog = inject(DialogService);
  private router = inject(Router);
  readonly auth = inject(AuthService);
  readonly action = useAction();
  readonly steps = ['Carrito', 'Entrega', 'Pago', 'Confirmar'];
  readonly step = signal(0);
  readonly cart = signal<any>(null);
  readonly dirs = signal<any[]>([]);
  readonly shipping = signal<any[]>([]);
  readonly methods = signal<any[]>([]);
  readonly envio = signal<number | null>(null);
  readonly factura = signal<number | null>(null);
  readonly sameBilling = signal(true);
  readonly envioMetodo = signal<number | null>(null);
  readonly pago = signal<number | null>(null);
  readonly coupon = signal<any>(null);
  readonly addingAddress = signal(false);
  readonly showErrors = signal(false);
  readonly done = signal<any>(null);
  readonly couponCtrl = new FormControl('', V.code(3, 30));
  readonly shipMethod = computed(() => this.shipping().find((m) => m.id_metodo_envio === this.envioMetodo()));
  readonly payMethod = computed(() => this.methods().find((m) => m.id_metodo_pago === this.pago()));
  readonly iva = computed(() => Number(this.coupon() ? this.coupon().iva : this.cart()?.resumen.iva ?? 0));
  readonly total = computed(() => Number(this.coupon() ? this.coupon().total : this.cart()?.resumen.total ?? 0) + Number(this.shipMethod()?.costo_base ?? 0));

  constructor() {
    if (this.auth.loggedIn()) this.load();
  }
  async load() {
    if (!this.auth.canBuy()) {
      this.notify.warn('Tu cuenta no tiene el rol Cliente para comprar.');
      this.router.navigateByUrl('/');
      return;
    }
    const [cart, dirs, shipping, methods] = await Promise.all([
      this.api.get('/carrito'),
      this.api.get<any[]>('/usuarios/' + this.auth.user()!.id_usuario + '/direcciones'),
      this.api.get<any[]>('/metodos-envio'),
      this.api.get<any[]>('/metodos-pago'),
    ]);
    this.cart.set(cart);
    this.cartSvc.setCount(cart.resumen.total_items);
    this.dirs.set(dirs);
    this.envio.set(dirs.find((d) => d.es_predeterminada)?.id_direccion ?? dirs[0]?.id_direccion ?? null);
    this.shipping.set(shipping);
    this.methods.set(methods);
  }
  async reloadCart() {
    const c = await this.api.get('/carrito');
    this.cart.set(c);
    this.cartSvc.setCount(c.resumen.total_items);
    if (this.coupon()) {
      try {
        this.coupon.set(await this.api.post('/cupones/validar', { codigo: this.coupon().codigo }));
      } catch {
        this.coupon.set(null);
        this.notify.warn('El cupón ya no aplica a este carrito.');
      }
    }
  }
  icon(t: string) {
    return ({ tarjeta: '💳', transferencia: '🏦', efectivo: '💵' } as any)[t] || '•';
  }
  dirLabel(id: number | null) {
    const d = this.dirs().find((x) => x.id_direccion === id);
    return d ? `${d.destinatario} · ${d.calle_principal}, ${d.ciudad}` : '';
  }
  /** Avanza solo si el paso actual está completo; si no, marca lo que falta. */
  go(to: number) {
    if (to > this.step()) {
      const missing =
        this.step() === 1 ? !this.envio() || !this.envioMetodo() || (!this.sameBilling() && !this.factura()) || this.addingAddress()
        : this.step() === 2 ? !this.pago()
        : false;
      if (missing) {
        this.showErrors.set(true);
        this.notify.warn(this.addingAddress() ? 'Guarda la dirección nueva o cancela para continuar.' : 'Completa los datos marcados en rojo para continuar.', 'Faltan datos');
        return;
      }
    }
    this.showErrors.set(false);
    this.step.set(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  change(i: any, qty: number) {
    if (qty < 1) {
      this.remove(i);
      return;
    }
    this.action.run('qty', async () => {
      await this.api.put('/carrito/items/' + i.id_item, { cantidad: qty });
      await this.reloadCart();
    });
  }
  async remove(i: any) {
    const ok = await this.dialog.confirm({ title: '¿Quitar este producto?', message: i.nombre + ' se eliminará de tu carrito.', accept: 'Sí, quitar', cancel: 'No, conservar', tone: 'peligro' });
    if (!ok) return;
    await this.action.run('remove', async () => {
      await this.api.delete('/carrito/items/' + i.id_item);
      await this.reloadCart();
      this.notify.info('Producto quitado del carrito', i.nombre);
    });
  }
  async empty() {
    const ok = await this.dialog.confirm({ title: '¿Vaciar el carrito?', message: 'Se quitarán todos los productos.', accept: 'Sí, vaciar', tone: 'peligro' });
    if (!ok) return;
    await this.action.run('empty', async () => {
      await this.api.delete('/carrito');
      this.coupon.set(null);
      await this.reloadCart();
      this.notify.info('Carrito vaciado');
    });
  }
  addressSaved(d: any) {
    this.dirs.update((list) => [...list.map((x) => ({ ...x, es_predeterminada: false })), d]);
    this.envio.set(d.id_direccion);
    this.addingAddress.set(false);
  }
  applyCoupon() {
    const code = (this.couponCtrl.value || '').trim().toUpperCase();
    this.couponCtrl.markAsTouched();
    if (!code) {
      this.couponCtrl.setErrors({ mensaje: 'Escribe el código del cupón' });
      return;
    }
    if (this.couponCtrl.invalid) return;
    this.action.run(
      'coupon',
      async () => {
        this.coupon.set(await this.api.post('/cupones/validar', { codigo: code }));
        this.notify.success('Cupón aplicado', 'Ahorras $' + Number(this.coupon().descuento_calculado).toFixed(2));
      },
      (e) => {
        this.couponCtrl.setErrors({ server: e instanceof ApiError ? e.message : 'Cupón no válido' });
        return true;
      },
    );
  }
  removeCoupon() {
    this.coupon.set(null);
    this.couponCtrl.reset('');
  }
  placeOrder() {
    this.action.run('order', async () => {
      const body: any = {
        id_direccion_envio: this.envio(),
        id_direccion_facturacion: this.sameBilling() ? this.envio() : this.factura(),
        id_metodo_envio: this.envioMetodo(),
      };
      if (this.coupon()) body.codigo_cupon = this.coupon().codigo;
      const order = await this.api.post('/pedidos', body);
      let paid = false;
      try {
        const pay = await this.api.post('/pedidos/' + order.id_pedido + '/pagos', { id_metodo_pago: this.pago() });
        paid = pay.estado === 'aprobado';
      } catch (e) {
        this.notify.error('Tu pedido quedó registrado, pero el pago falló: ' + (e as Error).message);
      }
      this.cartSvc.setCount(0);
      this.done.set({ id: order.id_pedido, numero: order.numero_pedido, total: order.total, paid });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }
}
