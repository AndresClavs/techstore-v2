import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { DialogService } from '../../core/dialog.service';
import { NotifyService } from '../../core/notify.service';
import { FieldComponent } from '../../shared/field.component';
import { V, applyServerErrors, checkForm } from '../../shared/validators';
import { LoadingComponent, useAction } from '../../shared/ui';

interface Campo {
  name: string;
  label: string;
  type?: 'text' | 'number' | 'email' | 'date' | 'select' | 'checkbox' | 'tel';
  validators?: ValidatorFn[];
  required?: boolean;
  hint?: string;
  options?: [string, string][];
  max?: number;
  wide?: boolean;
  upper?: boolean;
}
interface Recurso {
  title: string;
  singular: string;
  help: string;
  pk: string;
  roles: string[];
  columns: [string, string][];
  fields: Campo[];
  inactiveField?: string;
}

const RECURSOS: Record<string, Recurso> = {
  categorias: {
    title: 'Categorías', singular: 'categoría', pk: 'id_categoria', roles: ['Administrador', 'Vendedor'],
    help: 'Agrupan los productos en la tienda. Puedes crear subcategorías eligiendo una categoría superior.',
    columns: [['nombre', 'Nombre'], ['descripcion', 'Descripción'], ['activa', 'Activa']],
    inactiveField: 'activa',
    fields: [
      { name: 'nombre', label: 'Nombre', required: true, validators: [V.text(2, 100)], max: 100 },
      { name: 'id_categoria_padre', label: 'Categoría superior', type: 'select', hint: 'Opcional' },
      { name: 'descripcion', label: 'Descripción', validators: [V.text(3, 255)], max: 255, hint: 'Opcional', wide: true },
      { name: 'activa', label: 'Activa (visible en la tienda)', type: 'checkbox' },
    ],
  },
  marcas: {
    title: 'Marcas', singular: 'marca', pk: 'id_marca', roles: ['Administrador', 'Vendedor'],
    help: 'Fabricantes de los productos.',
    columns: [['nombre', 'Nombre'], ['pais_origen', 'País'], ['sitio_web', 'Sitio web']],
    fields: [
      { name: 'nombre', label: 'Nombre', required: true, validators: [V.text(2, 100)], max: 100 },
      { name: 'pais_origen', label: 'País de origen', validators: [V.letters(2, 100)], max: 100, hint: 'Opcional · solo letras' },
      { name: 'sitio_web', label: 'Sitio web', validators: [V.url], max: 255, hint: 'Opcional · https://…', wide: true },
    ],
  },
  cupones: {
    title: 'Cupones', singular: 'cupón', pk: 'id_cupon', roles: ['Administrador', 'Vendedor'],
    help: 'Códigos de descuento que los clientes aplican en el paso de pago.',
    columns: [['codigo', 'Código'], ['tipo_descuento', 'Tipo'], ['valor_descuento', 'Valor'], ['fecha_fin', 'Vence'], ['usos_actuales', 'Usos'], ['activo', 'Activo']],
    inactiveField: 'activo',
    fields: [
      { name: 'codigo', label: 'Código', required: true, validators: [V.code(3, 30)], max: 30, upper: true, hint: 'Letras, números y guiones' },
      { name: 'tipo_descuento', label: 'Tipo de descuento', type: 'select', required: true, options: [['porcentaje', 'Porcentaje (%)'], ['monto_fijo', 'Monto fijo ($)']] },
      { name: 'valor_descuento', label: 'Valor', type: 'number', required: true, validators: [V.decimal(0.01, 100000)] },
      { name: 'monto_minimo_compra', label: 'Compra mínima ($)', type: 'number', validators: [V.decimal(0, 100000)], hint: 'Opcional' },
      { name: 'fecha_inicio', label: 'Válido desde', type: 'date', required: true },
      { name: 'fecha_fin', label: 'Válido hasta', type: 'date', required: true },
      { name: 'usos_maximos', label: 'Usos máximos', type: 'number', validators: [V.integer(1, 1000000)], hint: 'Opcional · vacío = ilimitado' },
      { name: 'descripcion', label: 'Descripción', validators: [V.text(3, 255)], max: 255, hint: 'Opcional', wide: true },
      { name: 'activo', label: 'Activo', type: 'checkbox' },
    ],
  },
  proveedores: {
    title: 'Proveedores', singular: 'proveedor', pk: 'id_proveedor', roles: ['Administrador', 'Bodeguero'],
    help: 'Empresas a las que les compras mercadería. Vincula productos con su costo para agilizar las órdenes de compra.',
    columns: [['razon_social', 'Razón social'], ['ruc', 'RUC'], ['email', 'Correo'], ['telefono', 'Teléfono'], ['activo', 'Activo']],
    inactiveField: 'activo',
    fields: [
      { name: 'razon_social', label: 'Razón social', required: true, validators: [V.text(3, 150)], max: 150, wide: true },
      { name: 'ruc', label: 'RUC', required: true, validators: [V.ruc], max: 13, hint: '13 dígitos numéricos' },
      { name: 'email', label: 'Correo', type: 'email', validators: [V.email], max: 150, hint: 'Opcional' },
      { name: 'telefono', label: 'Teléfono', type: 'tel', validators: [V.phone], max: 16, hint: 'Opcional · solo números' },
      { name: 'direccion', label: 'Dirección', validators: [V.text(5, 255)], max: 255, hint: 'Opcional', wide: true },
      { name: 'activo', label: 'Activo', type: 'checkbox' },
    ],
  },
};

@Component({
  selector: 'app-crud',
  imports: [CurrencyPipe, ReactiveFormsModule, FieldComponent, LoadingComponent],
  template: `
    @if (cfg(); as r) {
      <div class="modulo-cabecera fila-titulo">
        <div><h1>{{ r.title }}</h1><p class="nota">{{ r.help }}</p></div>
        <button type="button" class="btn btn-exito" (click)="open(null)">+ Nuevo {{ r.singular }}</button>
      </div>
      @if (!rows()) { <app-loading /> } @else {
        <div class="tabla-scroll">
          <table class="tabla">
            <thead><tr>@for (col of r.columns; track col[0]) { <th>{{ col[1] }}</th> }<th></th></tr></thead>
            <tbody>
              @for (row of rows(); track $index) {
                <tr [class.fila-inactiva]="r.inactiveField && row[r.inactiveField] === false">
                  @for (col of r.columns; track col[0]) { <td>{{ show(row, col[0]) }}</td> }
                  <td class="acciones-fila">
                    <button type="button" class="btn btn-secundario btn-sm" (click)="open(row)">Editar</button>
                    @if (recurso() === 'proveedores') { <button type="button" class="btn btn-secundario btn-sm" (click)="openLinks(row)">Productos</button> }
                    @if (!r.inactiveField || row[r.inactiveField] !== false) { <button type="button" class="btn btn-peligro-suave btn-sm" (click)="remove(row)">{{ r.inactiveField ? 'Desactivar' : 'Eliminar' }}</button> }
                  </td>
                </tr>
              } @empty { <tr><td [attr.colspan]="r.columns.length + 1" class="centrado nota">Sin registros todavía.</td></tr> }
            </tbody>
          </table>
        </div>
      }
      @if (editing() !== undefined) {
        <div class="panel-lateral" role="dialog" aria-modal="true" [attr.aria-label]="'Formulario de ' + r.singular">
          <div class="panel-lateral-contenido">
            <button type="button" class="dialogo-cerrar" aria-label="Cerrar" (click)="editing.set(undefined)">×</button>
            <h2>{{ editing() ? 'Editar ' + r.singular : 'Nuevo ' + r.singular }}</h2>
            <form [formGroup]="form()" class="form-grid" (ngSubmit)="save()" novalidate>
              @for (f of r.fields; track f.name) {
                @if (f.type === 'checkbox') {
                  <label class="check ancho"><input type="checkbox" [formControlName]="f.name" /> {{ f.label }}</label>
                } @else {
                  <app-field [label]="f.label" [control]="form().get(f.name)" [required]="!!f.required" [hint]="f.hint || ''" [wide]="!!f.wide">
                    @if (f.type === 'select') {
                      <select [formControlName]="f.name">
                        <option value="">{{ f.required ? 'Elige…' : 'Ninguna' }}</option>
                        @for (o of options(f); track o[0]) { <option [value]="o[0]">{{ o[1] }}</option> }
                      </select>
                    } @else {
                      <input [type]="f.type || 'text'" [formControlName]="f.name" [attr.maxlength]="f.max || null" [class.mayusculas]="f.upper"
                        [attr.step]="f.type === 'number' ? 'any' : null" [attr.inputmode]="f.type === 'number' ? 'decimal' : null" />
                    }
                  </app-field>
                }
              }
              <div class="form-acciones ancho">
                <button type="button" class="btn btn-secundario" (click)="editing.set(undefined)">Cancelar</button>
                <button type="submit" class="btn btn-exito" [class.cargando]="action.busy() === 'save'">{{ editing() ? 'Guardar cambios' : 'Crear' }}</button>
              </div>
            </form>
          </div>
        </div>
      }
      @if (links(); as l) {
        <div class="panel-lateral" role="dialog" aria-modal="true" aria-label="Productos del proveedor">
          <div class="panel-lateral-contenido">
            <button type="button" class="dialogo-cerrar" aria-label="Cerrar" (click)="links.set(null)">×</button>
            <h2>Productos de {{ l.proveedor.razon_social }}</h2>
            <p class="nota">Estos productos aparecen primero, con su costo, al crear una orden de compra para este proveedor.</p>
            <ul class="lista-simple">
              @for (x of l.items; track x.id_producto) {
                <li><span>{{ x.producto?.nombre }} <small class="nota">· {{ x.costo_compra | currency: 'USD' }} · {{ x.plazo_entrega_dias ?? 0 }} días</small></span>
                  <button type="button" class="btn btn-peligro-suave btn-sm" (click)="unlink(x)">Quitar</button></li>
              } @empty { <li class="nota">Aún no hay productos vinculados.</li> }
            </ul>
            <form [formGroup]="link" class="form-grid" (ngSubmit)="addLink()" novalidate>
              <h3 class="ancho">Vincular producto</h3>
              <app-field label="Producto" [control]="link.controls.id_producto" [required]="true" [wide]="true">
                <select formControlName="id_producto"><option value="">Elige…</option>@for (p of products(); track p.id_producto) { <option [value]="p.id_producto">{{ p.nombre }}</option> }</select>
              </app-field>
              <app-field label="Costo de compra ($)" [control]="link.controls.costo_compra" [required]="true"><input type="number" inputmode="decimal" step="0.01" min="0.01" formControlName="costo_compra" /></app-field>
              <app-field label="Plazo de entrega (días)" [control]="link.controls.plazo_entrega_dias" hint="Opcional"><input type="number" inputmode="numeric" step="1" min="0" formControlName="plazo_entrega_dias" /></app-field>
              <div class="form-acciones ancho"><button type="submit" class="btn btn-exito" [class.cargando]="action.busy() === 'link'">Vincular</button></div>
            </form>
          </div>
        </div>
      }
    }
  `,
})
export class CrudPage {
  private api = inject(ApiService);
  private notify = inject(NotifyService);
  private dialog = inject(DialogService);
  private auth = inject(AuthService);
  private router = inject(Router);
  readonly action = useAction();
  readonly recurso = input.required<string>();
  readonly cfg = computed(() => RECURSOS[this.recurso()]);
  readonly rows = signal<any[] | null>(null);
  readonly editing = signal<any>(undefined);
  readonly links = signal<any>(null);
  readonly products = signal<any[]>([]);
  readonly categorias = signal<any[]>([]);
  readonly form = signal(new FormGroup<any>({}));
  readonly link = new FormGroup({
    id_producto: new FormControl('', [V.required]),
    costo_compra: new FormControl<number | null>(null, [V.required, V.decimal(0.01, 999999)]),
    plazo_entrega_dias: new FormControl<number | null>(null, V.integer(0, 365)),
  });
  constructor() {
    effect(() => {
      const r = this.cfg();
      if (!r) {
        this.router.navigateByUrl('/gestion');
        return;
      }
      if (!this.auth.hasRole(...r.roles)) {
        this.notify.warn('Tu cuenta no tiene permiso para esta sección.');
        this.router.navigateByUrl('/gestion');
        return;
      }
      this.editing.set(undefined);
      this.links.set(null);
      this.load();
    });
  }
  async load() {
    this.rows.set(null);
    const r = this.cfg();
    this.rows.set(await this.api.get<any[]>('/admin/' + this.recurso(), { limite: 100 }));
    if (this.recurso() === 'categorias') this.categorias.set(this.rows()!);
  }
  options(f: Campo): [string, string][] {
    if (f.options) return f.options;
    if (f.name === 'id_categoria_padre')
      return this.categorias().filter((c) => c.id_categoria !== this.editing()?.id_categoria).map((c) => [String(c.id_categoria), c.nombre]);
    return [];
  }
  show(row: any, key: string) {
    const v = row[key];
    if (v === true) return 'Sí';
    if (v === false) return 'No';
    if (v == null || v === '') return '—';
    if (key.startsWith('fecha')) return new Date(v).toLocaleDateString('es-EC', { timeZone: 'UTC' });
    if (key === 'tipo_descuento') return v === 'porcentaje' ? 'Porcentaje' : 'Monto fijo';
    return v;
  }
  open(row: any) {
    const r = this.cfg();
    const controls: Record<string, FormControl> = {};
    for (const f of r.fields) {
      let value: any = row ? row[f.name] ?? '' : f.type === 'checkbox' ? true : '';
      if (f.type === 'date' && value) value = String(value).slice(0, 10);
      if (f.type === 'select' && value !== '') value = String(value);
      const validators = [...(f.required ? [V.required] : []), ...(f.validators || [])];
      controls[f.name] = new FormControl(value, validators);
    }
    const g = new FormGroup<any>(controls);
    if (this.recurso() === 'cupones')
      g.addValidators((grp) => {
        const a = grp.get('fecha_inicio')!.value, b = grp.get('fecha_fin')!;
        if (a && b.value && b.value < a) b.setErrors({ mensaje: 'Debe ser igual o posterior a "Válido desde"' });
        const t = grp.get('tipo_descuento')!.value, val = grp.get('valor_descuento')!;
        if (t === 'porcentaje' && Number(val.value) > 100) val.setErrors({ mensaje: 'Un porcentaje no puede superar 100' });
        return null;
      });
    this.form.set(g);
    this.editing.set(row);
  }
  save() {
    const g = this.form();
    if (!checkForm(g)) return;
    const r = this.cfg(), row = this.editing();
    const body: any = {};
    for (const f of r.fields) {
      let v = g.value[f.name];
      if (f.type === 'checkbox') body[f.name] = !!v;
      else if (v === '' || v === null || v === undefined) {
        if (f.name === 'id_categoria_padre' && row) body[f.name] = null;
      } else if (f.type === 'number' || f.name.startsWith('id_')) body[f.name] = Number(v);
      else body[f.name] = f.upper ? String(v).trim().toUpperCase() : typeof v === 'string' ? v.trim() : v;
    }
    const base = '/admin/' + this.recurso();
    this.action.run(
      'save',
      async () => {
        if (row) await this.api.put(base + '/' + row[r.pk], body);
        else await this.api.post(base, body);
        this.notify.success(row ? 'Cambios guardados' : 'Registro creado', r.title);
        this.editing.set(undefined);
        await this.load();
      },
      (e) => applyServerErrors(g, e),
    );
  }
  async remove(row: any) {
    const r = this.cfg();
    const name = row.nombre || row.razon_social || row.codigo;
    if (!(await this.dialog.confirm({ title: (r.inactiveField ? '¿Desactivar ' : '¿Eliminar ') + name + '?', message: r.inactiveField ? 'Dejará de estar disponible, pero su historial se conserva.' : 'Esta acción no se puede deshacer.', accept: r.inactiveField ? 'Sí, desactivar' : 'Sí, eliminar', tone: 'peligro' }))) return;
    this.action.run('del', async () => {
      await this.api.delete('/admin/' + this.recurso() + '/' + row[r.pk]);
      this.notify.info(r.inactiveField ? 'Desactivado' : 'Eliminado', name);
      await this.load();
    });
  }
  async openLinks(p: any) {
    if (!this.products().length) this.products.set(await this.api.get<any[]>('/productos', { limite: 100 }));
    this.link.reset({ id_producto: '', costo_compra: null, plazo_entrega_dias: null });
    this.links.set({ proveedor: p, items: await this.api.get<any[]>('/admin/proveedores/' + p.id_proveedor + '/productos') });
  }
  addLink() {
    if (!checkForm(this.link)) return;
    const p = this.links().proveedor, v = this.link.value;
    const body: any = { id_producto: Number(v.id_producto), costo_compra: Number(v.costo_compra) };
    if (v.plazo_entrega_dias != null && (v.plazo_entrega_dias as any) !== '') body.plazo_entrega_dias = Number(v.plazo_entrega_dias);
    this.action.run(
      'link',
      async () => {
        await this.api.post('/admin/proveedores/' + p.id_proveedor + '/productos', body);
        this.notify.success('Producto vinculado', p.razon_social);
        await this.openLinks(p);
      },
      (e) => applyServerErrors(this.link, e),
    );
  }
  async unlink(x: any) {
    const p = this.links().proveedor;
    if (!(await this.dialog.confirm({ title: '¿Quitar ' + (x.producto?.nombre || 'el producto') + ' de este proveedor?', accept: 'Sí, quitar', tone: 'peligro' }))) return;
    this.action.run('unlink', async () => {
      await this.api.delete('/admin/proveedores/' + p.id_proveedor + '/productos/' + x.id_producto);
      this.notify.info('Producto desvinculado');
      await this.openLinks(p);
    });
  }
}
