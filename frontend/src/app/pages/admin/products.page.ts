import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { DialogService } from '../../core/dialog.service';
import { NotifyService } from '../../core/notify.service';
import { FieldComponent } from '../../shared/field.component';
import { V, applyServerErrors, checkForm } from '../../shared/validators';
import { EstadoComponent, LoadingComponent, useAction } from '../../shared/ui';

@Component({
  selector: 'app-products',
  imports: [CurrencyPipe, FormsModule, ReactiveFormsModule, FieldComponent, EstadoComponent, LoadingComponent],
  template: `
    <div class="modulo-cabecera fila-titulo">
      <div><h1>Productos</h1><p class="nota">Catálogo de la tienda. El stock se mueve con compras, ventas y ajustes, no desde aquí.</p></div>
      <button type="button" class="btn btn-exito" (click)="open(null)">+ Nuevo producto</button>
    </div>
    <div class="barra-modulo">
      <input type="search" [ngModel]="q()" (ngModelChange)="q.set($event)" placeholder="Buscar por nombre o SKU…" aria-label="Buscar producto" maxlength="80" />
    </div>
    @if (!rows()) {
      <app-loading />
    } @else {
      <div class="tabla-scroll">
        <table class="tabla">
          <thead><tr><th></th><th>Producto</th><th>Categoría</th><th class="num">Precio</th><th class="num">Costo</th><th class="num">Stock</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            @for (p of visibles(); track p.id_producto) {
              <tr>
                <td><img class="miniatura" [src]="p.imagen_principal || 'assets/img/placeholder.svg'" alt="" /></td>
                <td><strong>{{ p.nombre }}</strong><small class="nota bloque">{{ p.sku }} · {{ p.marca?.nombre }}</small></td>
                <td>{{ p.categoria?.nombre }}</td>
                <td class="num">{{ p.precio_venta | currency: 'USD' }}</td><td class="num">{{ p.costo | currency: 'USD' }}</td>
                <td class="num">{{ p.stock_actual ?? p.stock_disponible }}</td>
                <td><app-estado [value]="p.estado" /></td>
                <td class="acciones-fila">
                  <button type="button" class="btn btn-secundario btn-sm" (click)="open(p)">Editar</button>
                  @if (p.estado === 'activo') { <button type="button" class="btn btn-peligro-suave btn-sm" (click)="deactivate(p)">Desactivar</button> }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
    @if (editing() !== undefined) {
      <div class="panel-lateral" role="dialog" aria-modal="true" aria-label="Formulario de producto">
        <div class="panel-lateral-contenido">
          <button type="button" class="dialogo-cerrar" aria-label="Cerrar" (click)="editing.set(undefined)">×</button>
          <h2>{{ editing() ? 'Editar ' + editing().nombre : 'Nuevo producto' }}</h2>
          <form [formGroup]="form" class="form-grid" (ngSubmit)="save()" novalidate>
            <app-field label="Nombre" [control]="c.nombre" [required]="true" [wide]="true"><input formControlName="nombre" maxlength="200" /></app-field>
            <app-field label="SKU (código)" [control]="c.sku" [required]="true" hint="Letras, números y guiones"><input formControlName="sku" maxlength="50" class="mayusculas" /></app-field>
            <app-field label="Estado" [control]="c.estado" [required]="true">
              <select formControlName="estado"><option value="activo">Activo</option><option value="inactivo">Inactivo</option><option value="descontinuado">Descontinuado</option></select>
            </app-field>
            <app-field label="Categoría" [control]="c.id_categoria" [required]="true">
              <select formControlName="id_categoria"><option value="">Elige…</option>@for (x of cats(); track x.id_categoria) { <option [value]="x.id_categoria">{{ x.nombre }}</option> }</select>
            </app-field>
            <app-field label="Marca" [control]="c.id_marca" [required]="true">
              <select formControlName="id_marca"><option value="">Elige…</option>@for (x of brands(); track x.id_marca) { <option [value]="x.id_marca">{{ x.nombre }}</option> }</select>
            </app-field>
            <app-field label="Precio de venta sin IVA ($)" [control]="c.precio_venta" [required]="true"><input type="number" inputmode="decimal" min="0.01" step="0.01" formControlName="precio_venta" /></app-field>
            <app-field label="Costo ($)" [control]="c.costo" hint="Opcional"><input type="number" inputmode="decimal" min="0" step="0.01" formControlName="costo" /></app-field>
            <app-field label="IVA (%)" [control]="c.porcentaje_iva" [required]="true"><input type="number" inputmode="decimal" min="0" max="100" step="0.01" formControlName="porcentaje_iva" /></app-field>
            <app-field label="Garantía (meses)" [control]="c.garantia_meses" [required]="true"><input type="number" inputmode="numeric" min="0" max="120" step="1" formControlName="garantia_meses" /></app-field>
            <app-field label="Descripción" [control]="c.descripcion" [wide]="true" hint="Opcional · máximo 2000 caracteres"><textarea rows="3" formControlName="descripcion" maxlength="2000"></textarea></app-field>
            <app-field label="Imagen principal (URL)" [control]="c.imagen" [wide]="true" hint="Opcional · https://… o assets/img/…"><input formControlName="imagen" maxlength="255" /></app-field>
            <label class="check ancho"><input type="checkbox" formControlName="destacado" /> Mostrar como destacado</label>
            <div class="form-acciones ancho">
              <button type="button" class="btn btn-secundario" (click)="editing.set(undefined)">Cancelar</button>
              <button type="submit" class="btn btn-exito" [class.cargando]="action.busy() === 'save'">{{ editing() ? 'Guardar cambios' : 'Crear producto' }}</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class ProductsPage {
  private api = inject(ApiService);
  private notify = inject(NotifyService);
  private dialog = inject(DialogService);
  readonly action = useAction();
  readonly rows = signal<any[] | null>(null);
  readonly cats = signal<any[]>([]);
  readonly brands = signal<any[]>([]);
  readonly editing = signal<any>(undefined);
  readonly q = signal('');
  readonly visibles = computed(() => (this.rows() || []).filter((p) => (p.nombre + ' ' + p.sku).toLowerCase().includes(this.q().trim().toLowerCase())));
  readonly form = new FormGroup({
    nombre: new FormControl('', [V.required, V.text(3, 200)]),
    sku: new FormControl('', [V.required, V.code(3, 50)]),
    estado: new FormControl('activo', [V.required]),
    id_categoria: new FormControl('', [V.required]),
    id_marca: new FormControl('', [V.required]),
    precio_venta: new FormControl<number | null>(null, [V.required, V.decimal(0.01, 999999)]),
    costo: new FormControl<number | null>(null, V.decimal(0, 999999)),
    porcentaje_iva: new FormControl<number | null>(15, [V.required, V.decimal(0, 100)]),
    garantia_meses: new FormControl<number | null>(12, [V.required, V.integer(0, 120)]),
    descripcion: new FormControl('', V.text(5, 2000)),
    imagen: new FormControl('', V.url),
    destacado: new FormControl(false),
  });
  readonly c = this.form.controls;
  constructor() {
    this.load();
    Promise.all([this.api.get<any[]>('/admin/categorias', { limite: 100 }), this.api.get<any[]>('/admin/marcas', { limite: 100 })]).then(([c, b]) => {
      this.cats.set(c.filter((x) => x.activa !== false));
      this.brands.set(b);
    });
  }
  async load() {
    this.rows.set(await this.api.get<any[]>('/admin/productos', { limite: 100 }));
  }
  open(p: any) {
    this.form.reset({
      nombre: p?.nombre ?? '', sku: p?.sku ?? '', estado: p?.estado ?? 'activo',
      id_categoria: p ? String(p.id_categoria) : '', id_marca: p ? String(p.id_marca) : '',
      precio_venta: p?.precio_venta ?? null, costo: p?.costo ?? null, porcentaje_iva: p?.porcentaje_iva ?? 15,
      garantia_meses: p?.garantia_meses ?? 12, descripcion: p?.descripcion ?? '', imagen: p?.imagen_principal ?? '', destacado: !!p?.destacado,
    });
    this.editing.set(p);
  }
  save() {
    if (!checkForm(this.form)) return;
    const v = this.form.value;
    const body: any = {
      nombre: v.nombre!.trim(), sku: v.sku!.trim().toUpperCase(), estado: v.estado,
      id_categoria: Number(v.id_categoria), id_marca: Number(v.id_marca), precio_venta: Number(v.precio_venta),
      porcentaje_iva: Number(v.porcentaje_iva), garantia_meses: Number(v.garantia_meses), destacado: !!v.destacado,
    };
    if (v.costo != null && (v.costo as any) !== '') body.costo = Number(v.costo);
    if (v.descripcion?.trim()) body.descripcion = v.descripcion.trim();
    const p = this.editing();
    if (v.imagen?.trim() && v.imagen.trim() !== p?.imagen_principal)
      body.imagenes = [{ url: v.imagen.trim(), texto_alternativo: body.nombre, es_principal: true }];
    this.action.run(
      'save',
      async () => {
        if (p) await this.api.put('/admin/productos/' + p.id_producto, body);
        else await this.api.post('/admin/productos', body);
        this.notify.success(p ? 'Producto actualizado' : 'Producto creado', body.nombre);
        this.editing.set(undefined);
        await this.load();
      },
      (e) => applyServerErrors(this.form, e),
    );
  }
  async deactivate(p: any) {
    if (!(await this.dialog.confirm({ title: '¿Desactivar ' + p.nombre + '?', message: 'Dejará de mostrarse en la tienda. Su historial se conserva.', accept: 'Sí, desactivar', tone: 'peligro' }))) return;
    this.action.run('del', async () => {
      await this.api.delete('/admin/productos/' + p.id_producto);
      this.notify.info('Producto desactivado', p.nombre);
      await this.load();
    });
  }
}
