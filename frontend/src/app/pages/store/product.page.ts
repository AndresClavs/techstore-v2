import { Component, effect, inject, input, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { CartService } from '../../core/cart.service';
import { NotifyService } from '../../core/notify.service';
import { FieldComponent } from '../../shared/field.component';
import { V, applyServerErrors, checkForm } from '../../shared/validators';
import { LoadingComponent, useAction } from '../../shared/ui';

@Component({
  selector: 'app-product',
  imports: [CurrencyPipe, DatePipe, RouterLink, ReactiveFormsModule, FieldComponent, LoadingComponent],
  template: `
    <nav class="migas" aria-label="Ruta"><a routerLink="/">Catálogo</a> › <span>{{ p()?.nombre || 'Producto' }}</span></nav>
    @if (!p()) {
      <app-loading text="Cargando producto…" />
    } @else {
      <div class="detalle-producto">
        <div class="galeria">
          <img class="galeria-principal" [src]="imagen() || 'assets/img/placeholder.svg'" [alt]="p().nombre" />
          @if (p().imagenes.length > 1) {
            <div class="galeria-miniaturas">
              @for (im of p().imagenes; track im.id_imagen) {
                <button type="button" (click)="imagen.set(im.url)" [class.activo]="imagen() === im.url"><img [src]="im.url" [alt]="im.texto_alternativo || p().nombre" /></button>
              }
            </div>
          }
        </div>
        <div class="detalle-info">
          <p class="marca">{{ p().marca?.nombre }} · {{ p().categoria?.nombre }}</p>
          <h1>{{ p().nombre }}</h1>
          @if (p().rating_promedio) {
            <p class="estrellas" [attr.aria-label]="'Calificación ' + p().rating_promedio + ' de 5'">{{ stars(p().rating_promedio) }} <small>({{ p().total_resenas }} reseñas)</small></p>
          }
          <p class="precio precio-grande">{{ p().precio_venta | currency: 'USD' }} <small>+ IVA {{ p().porcentaje_iva }}%</small></p>
          <p>{{ p().descripcion }}</p>
          <p class="stock" [class.agotado]="!p().stock_disponible" [class.pocas]="p().stock_disponible && p().stock_disponible <= 5">
            {{ p().stock_disponible ? p().stock_disponible + ' unidades disponibles' : 'Agotado' }}
          </p>
          <div class="comprar-fila">
            <label class="cantidad-selector">
              <span>Cantidad</span>
              <div class="cantidad">
                <button type="button" class="btn-qty" aria-label="Quitar una" (click)="qty.set(qty() - 1)" [disabled]="qty() <= 1">−</button>
                <span class="cantidad-valor" aria-live="polite">{{ qty() }}</span>
                <button type="button" class="btn-qty" aria-label="Añadir una" (click)="qty.set(qty() + 1)" [disabled]="qty() >= p().stock_disponible">+</button>
              </div>
            </label>
            <button type="button" class="btn btn-primario btn-grande" [class.cargando]="action.busy() === 'add'" [disabled]="!p().stock_disponible" (click)="add()">
              🛒 Añadir al carrito
            </button>
            <button type="button" class="btn-fav btn-fav-grande" [attr.aria-pressed]="cart.isFavorite(p().id_producto)" (click)="action.run('fav', () => cart.toggleFavorite(p()))"
              [attr.aria-label]="cart.isFavorite(p().id_producto) ? 'Quitar de favoritos' : 'Guardar en favoritos'">
              {{ cart.isFavorite(p().id_producto) ? '♥' : '♡' }}
            </button>
          </div>
          <dl class="detalle-specs">
            <dt>Garantía</dt><dd>{{ p().garantia_meses }} meses</dd>
            <dt>SKU</dt><dd>{{ p().sku }}</dd>
            @for (s of p().especificaciones; track s.id_especificacion) {
              <dt>{{ s.nombre }}</dt><dd>{{ s.valor }} {{ s.unidad || '' }}</dd>
            }
          </dl>
        </div>
      </div>

      <section class="panel resenas-seccion" aria-labelledby="t-resenas">
        <h2 id="t-resenas">Reseñas</h2>
        @for (r of reviews(); track r.id_resena) {
          <article class="resena">
            <span class="estrellas">{{ stars(r.calificacion) }}</span>
            <strong>{{ r.usuario.nombres }}</strong> <small class="nota">{{ r.fecha_resena | date: 'mediumDate' }}</small>
            @if (r.comentario) { <p>{{ r.comentario }}</p> }
          </article>
        } @empty {
          <p class="nota">Aún no hay reseñas. ¡Sé el primero en opinar!</p>
        }
        @if (auth.canBuy()) {
          <form [formGroup]="form" class="form-resena" (ngSubmit)="review()" novalidate>
            <h3>Escribe tu reseña</h3>
            <div class="estrellas-input" role="radiogroup" aria-label="Calificación">
              @for (n of [1, 2, 3, 4, 5]; track n) {
                <button type="button" role="radio" [attr.aria-checked]="form.value.calificacion === n" [class.activa]="(form.value.calificacion || 0) >= n"
                  (click)="form.controls.calificacion.setValue(n); form.controls.calificacion.markAsDirty()" [attr.aria-label]="n + ' estrellas'">★</button>
              }
            </div>
            <app-field label="" [control]="form.controls.calificacion" />
            <app-field label="Comentario (opcional)" [control]="form.controls.comentario" hint="Máximo 1000 caracteres">
              <textarea rows="3" formControlName="comentario" maxlength="1000" placeholder="¿Qué te pareció el producto?"></textarea>
            </app-field>
            <button type="submit" class="btn btn-exito" [class.cargando]="action.busy() === 'review'">Enviar reseña</button>
          </form>
        } @else if (!auth.loggedIn()) {
          <p class="nota"><a routerLink="/ingresar" class="enlace">Ingresa</a> para escribir una reseña.</p>
        }
      </section>
    }
  `,
})
export class ProductPage {
  private api = inject(ApiService);
  private notify = inject(NotifyService);
  readonly auth = inject(AuthService);
  readonly cart = inject(CartService);
  readonly action = useAction();
  readonly id = input.required<string>();
  readonly p = signal<any>(null);
  readonly reviews = signal<any[]>([]);
  readonly imagen = signal<string>('');
  readonly qty = signal(1);
  readonly form = new FormGroup({
    calificacion: new FormControl<number | null>(null, (c) => (c.value ? null : { mensaje: 'Elige de 1 a 5 estrellas' })),
    comentario: new FormControl('', V.text(3, 1000)),
  });

  constructor() {
    effect(() => this.load(this.id()));
  }
  async load(id: string) {
    this.p.set(null);
    const [p, r] = await Promise.all([this.api.get('/productos/' + id), this.api.get<any[]>('/productos/' + id + '/resenas')]);
    this.p.set(p);
    this.imagen.set(p.imagen_principal);
    this.reviews.set(r);
    this.qty.set(1);
  }
  stars(n: number) {
    const r = Math.round(n);
    return '★'.repeat(r) + '☆'.repeat(5 - r);
  }
  add() {
    this.action.run('add', () => this.cart.add(this.p(), this.qty()));
  }
  review() {
    if (!checkForm(this.form)) return;
    this.action.run(
      'review',
      async () => {
        const v = this.form.value;
        await this.api.post('/productos/' + this.id() + '/resenas', { calificacion: v.calificacion, ...(v.comentario?.trim() ? { comentario: v.comentario.trim() } : {}) });
        this.form.reset();
        this.notify.success('Reseña enviada', 'Se publicará cuando sea aprobada.');
      },
      (e) => applyServerErrors(this.form, e),
    );
  }
}
