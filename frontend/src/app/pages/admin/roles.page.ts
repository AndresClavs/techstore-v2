import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { DialogService } from '../../core/dialog.service';
import { NotifyService } from '../../core/notify.service';
import { FieldComponent } from '../../shared/field.component';
import { V, applyServerErrors, checkForm } from '../../shared/validators';
import { LoadingComponent, useAction } from '../../shared/ui';

@Component({
  selector: 'app-roles',
  imports: [ReactiveFormsModule, FieldComponent, LoadingComponent],
  template: `
    <div class="modulo-cabecera">
      <h1>Roles</h1>
      <p class="nota">Los roles agrupan permisos. Un usuario puede tener varios roles; la relación se guarda en la tabla <code>usuario_rol</code>. Los 4 roles del sistema no se pueden renombrar ni eliminar.</p>
    </div>
    <div class="grid-2">
      <section class="panel">
        <h2>Roles existentes</h2>
        @if (!rows()) { <app-loading /> } @else {
          <table class="tabla">
            <thead><tr><th>Rol</th><th>Descripción</th><th class="num">Usuarios</th><th></th></tr></thead>
            <tbody>
              @for (r of rows(); track r.id_rol) {
                <tr>
                  <td><strong>{{ r.nombre }}</strong> @if (r.sistema) { <span class="estado">Sistema</span> }</td>
                  <td>{{ r.descripcion || '—' }}</td><td class="num">{{ r.usuarios }}</td>
                  <td class="acciones-fila">
                    <button type="button" class="btn btn-secundario btn-sm" (click)="edit(r)">Editar</button>
                    @if (!r.sistema) { <button type="button" class="btn btn-peligro-suave btn-sm" (click)="remove(r)">Eliminar</button> }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        }
      </section>
      <section class="panel">
        <h2>{{ editing() ? 'Editar rol ' + editing().nombre : 'Nuevo rol' }}</h2>
        <form [formGroup]="form" (ngSubmit)="save()" novalidate>
          <app-field label="Nombre" [control]="form.controls.nombre" [required]="true" hint="Solo letras, 3 a 50 caracteres">
            <input formControlName="nombre" maxlength="50" [readonly]="editing()?.sistema" />
          </app-field>
          <app-field label="Descripción" [control]="form.controls.descripcion" hint="Opcional · máximo 255 caracteres">
            <input formControlName="descripcion" maxlength="255" />
          </app-field>
          <div class="form-acciones">
            @if (editing()) { <button type="button" class="btn btn-secundario" (click)="edit(null)">Cancelar</button> }
            <button type="submit" class="btn btn-exito" [class.cargando]="action.busy() === 'save'">{{ editing() ? 'Guardar cambios' : 'Crear rol' }}</button>
          </div>
        </form>
      </section>
    </div>
  `,
})
export class RolesPage {
  private api = inject(ApiService);
  private notify = inject(NotifyService);
  private dialog = inject(DialogService);
  readonly action = useAction();
  readonly rows = signal<any[] | null>(null);
  readonly editing = signal<any>(null);
  readonly form = new FormGroup({
    nombre: new FormControl('', [V.required, V.letters(3, 50)]),
    descripcion: new FormControl('', V.text(3, 255)),
  });
  constructor() {
    this.load();
  }
  async load() {
    this.rows.set(await this.api.get<any[]>('/admin/roles'));
  }
  edit(r: any) {
    this.form.reset({ nombre: r?.nombre ?? '', descripcion: r?.descripcion ?? '' });
    this.editing.set(r);
  }
  save() {
    if (!checkForm(this.form)) return;
    const r = this.editing(), v = this.form.value;
    const body: any = { nombre: v.nombre!.trim() };
    if (v.descripcion?.trim()) body.descripcion = v.descripcion.trim();
    this.action.run(
      'save',
      async () => {
        if (r) await this.api.put('/admin/roles/' + r.id_rol, body);
        else await this.api.post('/admin/roles', body);
        this.notify.success(r ? 'Rol actualizado' : 'Rol creado', body.nombre);
        this.edit(null);
        await this.load();
      },
      (e) => applyServerErrors(this.form, e),
    );
  }
  async remove(r: any) {
    if (!(await this.dialog.confirm({ title: '¿Eliminar el rol ' + r.nombre + '?', message: r.usuarios ? 'Tiene usuarios asignados: quítalos primero.' : 'Esta acción no se puede deshacer.', accept: 'Sí, eliminar', tone: 'peligro' }))) return;
    this.action.run('del', async () => {
      await this.api.delete('/admin/roles/' + r.id_rol);
      this.notify.info('Rol eliminado', r.nombre);
      await this.load();
    });
  }
}
