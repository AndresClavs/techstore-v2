import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { CartService } from '../../core/cart.service';
import { FieldComponent } from '../../shared/field.component';
import { V } from '../../shared/validators';
import { EmptyComponent, LoadingComponent } from '../../shared/ui';
import { ProductCardComponent } from './product-card';

@Component({
  selector: 'app-catalog',
  imports: [ReactiveFormsModule, RouterLink, CurrencyPipe, FieldComponent, ProductCardComponent, LoadingComponent, EmptyComponent],
  template: `
    <section class="hero" aria-labelledby="titulo">
      <div>
        <p class="eyebrow">TechStore Pro</p>
        <h1 id="titulo">Tecnología que potencia tu día</h1>
        <p class="hero-texto">Elige tus productos, añádelos al carrito y finaliza tu compra en 3 pasos.</p>
        <ol class="hero-pasos">
          <li><span>1</span> Elige</li>
          <li><span>2</span> Añade al carrito</li>
          <li><span>3</span> Paga y recibe</li>
        </ol>
      </div>
    </section>

    @if (auth.canBuy() && favoritos().length) {
      <section class="favoritos-seccion" aria-labelledby="t-fav">
        <div class="seccion-cabecera">
          <h2 id="t-fav">♥ Tus favoritos</h2>
          <a routerLink="/cuenta/favoritos" class="enlace">Ver todos →</a>
        </div>
        <div class="favoritos-carrusel">
          @for (f of favoritos(); track f.id_producto) {
            <a class="mini-card" [routerLink]="['/producto', f.id_producto]">
              <img [src]="f.imagen_principal || 'assets/img/placeholder.svg'" [alt]="f.nombre" loading="lazy" />
              <span><strong>{{ f.nombre }}</strong><span class="precio">{{ f.precio_venta | currency: 'USD' }}</span></span>
            </a>
          }
        </div>
      </section>
    }

    <div class="catalogo-layout">
      <aside class="filtros-panel" aria-label="Filtros">
        <div class="filtros-cabecera">
          <h2>Filtrar</h2>
          @if (hasFilters()) {
            <button type="button" class="btn-link" (click)="clear()">Limpiar filtros</button>
          }
        </div>
        <h3>Categorías</h3>
        <ul class="lista-categorias">
          <li><button type="button" [class.activo]="!categoria()" (click)="setCategory(null)">Todas</button></li>
          @for (c of categorias(); track c.id_categoria) {
            <li><button type="button" [class.activo]="categoria() === c.id_categoria" (click)="setCategory(c.id_categoria)">{{ c.nombre }}</button></li>
          }
        </ul>
        <form [formGroup]="form" class="filtros-form" (ngSubmit)="applyPrice()">
          <app-field label="Marca">
            <select formControlName="marca" (change)="reload(1)">
              <option value="">Todas las marcas</option>
              @for (m of marcas(); track m.id_marca) {
                <option [value]="m.id_marca">{{ m.nombre }}</option>
              }
            </select>
          </app-field>
          <app-field label="Ordenar por">
            <select formControlName="orden" (change)="reload(1)">
              <option value="relevancia">Relevancia</option>
              <option value="precio_asc">Menor precio</option>
              <option value="precio_desc">Mayor precio</option>
              <option value="recientes">Más recientes</option>
              <option value="nombre">Nombre (A-Z)</option>
            </select>
          </app-field>
          <div class="fila-2">
            <app-field label="Precio desde" [control]="form.controls.precio_min">
              <input type="number" inputmode="decimal" min="0" step="1" placeholder="0" formControlName="precio_min" />
            </app-field>
            <app-field label="hasta" [control]="form.controls.precio_max">
              <input type="number" inputmode="decimal" min="0" step="1" placeholder="Sin límite" formControlName="precio_max" />
            </app-field>
          </div>
          @if (rangeError()) {
            <small class="campo-error" role="alert">✕ El precio "desde" no puede ser mayor que "hasta"</small>
          }
          <button type="submit" class="btn btn-secundario btn-bloque">Aplicar precio</button>
        </form>
      </aside>

      <section aria-labelledby="t-catalogo" class="catalogo-resultados">
        <div class="seccion-cabecera">
          <h2 id="t-catalogo">{{ q() ? 'Resultados para "' + q() + '"' : 'Catálogo de productos' }}</h2>
          <p class="nota" role="status">{{ loading() ? 'Cargando…' : total() + ' productos' }}</p>
        </div>
        @if (loading() && !productos().length) {
          <app-loading text="Cargando catálogo…" />
        } @else if (!productos().length) {
          <app-empty icon="🔎" text="No encontramos productos con esos filtros." />
          <button type="button" class="btn btn-secundario" (click)="clear()">Quitar filtros</button>
        } @else {
          <div class="grid-productos" [class.atenuado]="loading()">
            @for (p of productos(); track p.id_producto) {
              <app-product-card [p]="p" />
            }
          </div>
          @if (paginas() > 1) {
            <nav class="paginacion" aria-label="Páginas">
              <button type="button" class="btn btn-secundario" [disabled]="pagina() === 1" (click)="reload(pagina() - 1)">← Anterior</button>
              <span>Página {{ pagina() }} de {{ paginas() }}</span>
              <button type="button" class="btn btn-secundario" [disabled]="pagina() === paginas()" (click)="reload(pagina() + 1)">Siguiente →</button>
            </nav>
          }
        }
      </section>
    </div>
  `,
})
export class CatalogPage {
  private api = inject(ApiService);
  private router = inject(Router);
  readonly auth = inject(AuthService);
  readonly cart = inject(CartService);
  readonly q = input<string>('');
  readonly productos = signal<any[]>([]);
  readonly categorias = signal<any[]>([]);
  readonly marcas = signal<any[]>([]);
  readonly categoria = signal<number | null>(null);
  readonly pagina = signal(1);
  readonly paginas = signal(1);
  readonly total = signal(0);
  readonly loading = signal(true);
  readonly rangeError = signal(false);
  readonly favoritos = computed(() => [...this.cart.favorites().values()].slice(0, 8));
  readonly form = new FormGroup({
    marca: new FormControl(''),
    orden: new FormControl('relevancia'),
    precio_min: new FormControl<number | null>(null, V.decimal(0, 100000)),
    precio_max: new FormControl<number | null>(null, V.decimal(0, 100000)),
  });

  constructor() {
    this.loadFilters();
    effect(() => {
      this.q();
      this.reload(1);
    });
  }
  private async loadFilters() {
    const [cats, brands] = await Promise.all([this.api.get<any[]>('/categorias'), this.api.get<any[]>('/marcas')]);
    const flat: any[] = [];
    const walk = (rows: any[]) => rows.forEach((c) => (flat.push(c), walk(c.hijos || [])));
    walk(cats);
    this.categorias.set(flat);
    this.marcas.set(brands);
  }
  hasFilters() {
    const v = this.form.value;
    return !!(this.categoria() || v.marca || v.precio_min || v.precio_max || this.q() || v.orden !== 'relevancia');
  }
  setCategory(id: number | null) {
    this.categoria.set(id);
    this.reload(1);
  }
  applyPrice() {
    const { precio_min, precio_max } = this.form.value;
    this.form.markAllAsTouched();
    const bad = precio_min != null && precio_max != null && Number(precio_min) > Number(precio_max);
    this.rangeError.set(bad);
    if (this.form.invalid || bad) return;
    this.reload(1);
  }
  clear() {
    this.form.reset({ marca: '', orden: 'relevancia', precio_min: null, precio_max: null });
    this.categoria.set(null);
    this.rangeError.set(false);
    if (this.q()) this.router.navigate(['/']);
    else this.reload(1);
  }
  async reload(page: number) {
    this.loading.set(true);
    try {
      const v = this.form.value;
      const r = await this.api.page('/productos', {
        pagina: page,
        q: this.q(),
        categoria: this.categoria(),
        marca: v.marca,
        orden: v.orden,
        precio_min: this.form.controls.precio_min.valid ? v.precio_min : null,
        precio_max: this.form.controls.precio_max.valid ? v.precio_max : null,
      });
      this.productos.set(r.data);
      this.pagina.set(r.meta.pagina);
      this.paginas.set(Math.max(1, r.meta.totalPaginas));
      this.total.set(r.meta.total);
    } finally {
      this.loading.set(false);
    }
  }
}
