import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { NotifyService } from '../../core/notify.service';
import { FieldComponent } from '../../shared/field.component';
import { V, applyServerErrors, checkForm } from '../../shared/validators';
import { EstadoComponent, LoadingComponent, useAction } from '../../shared/ui';

@Component({
  selector: 'app-users',
  imports: [DatePipe, FormsModule, ReactiveFormsModule, FieldComponent, EstadoComponent, LoadingComponent],
  template: `
    <div class="modulo-cabecera fila-titulo">
      <div>
        <h1>Usuarios</h1>
        <p class="nota">Cada usuario puede tener <strong>uno o varios roles</strong> (tabla usuario_rol). Los permisos de la API se calculan con esos roles.</p>
      </div>
      <button type="button" class="btn btn-exito" (click)="open(null)">+ Nuevo usuario</button>
    </div>
    <div class="barra-modulo">
      <div class="filtros">
        <button type="button" class="chip" [attr.aria-pressed]="!rol()" (click)="rol.set(''); load()">Todos</button>
        @for (r of roles(); track r.id_rol) { <button type="button" class="chip" [attr.aria-pressed]="rol() === r.nombre" (click)="rol.set(r.nombre); load()">{{ r.nombre }}</button> }
      </div>
      <input type="search" [(ngModel)]="q" (ngModelChange)="search()" placeholder="Buscar por nombre, correo o cédula…" aria-label="Buscar usuario" maxlength="80" />
    </div>
    @if (!rows()) {
      <app-loading />
    } @else {
      <div class="tabla-scroll">
        <table class="tabla">
          <thead><tr><th>Usuario</th><th>Identificación</th><th>Roles</th><th>Estado</th><th>Último acceso</th><th></th></tr></thead>
          <tbody>
            @for (u of rows(); track u.id_usuario) {
              <tr>
                <td><strong>{{ u.nombres }} {{ u.apellidos }}</strong><small class="nota bloque">{{ u.email }}</small></td>
                <td>{{ u.identificacion }}</td>
                <td>@for (r of u.roles; track r) { <span class="estado rol">{{ r }}</span> }</td>
                <td><app-estado [value]="u.estado" /></td>
                <td>{{ u.ultimo_acceso ? (u.ultimo_acceso | date: 'short') : 'Nunca' }}</td>
                <td><button type="button" class="btn btn-secundario btn-sm" (click)="open(u)">Editar</button></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
    @if (editing() !== undefined) {
      <div class="panel-lateral" role="dialog" aria-modal="true" aria-label="Formulario de usuario">
        <div class="panel-lateral-contenido">
          <button type="button" class="dialogo-cerrar" aria-label="Cerrar" (click)="editing.set(undefined)">×</button>
          <h2>{{ editing() ? 'Editar usuario' : 'Nuevo usuario' }}</h2>
          <form [formGroup]="form" class="form-grid" (ngSubmit)="save()" novalidate>
            <app-field label="Nombres" [control]="c.nombres" [required]="true"><input formControlName="nombres" maxlength="100" /></app-field>
            <app-field label="Apellidos" [control]="c.apellidos" [required]="true"><input formControlName="apellidos" maxlength="100" /></app-field>
            <app-field label="Cédula o RUC" [control]="c.identificacion" [required]="true" hint="10 o 13 dígitos"><input formControlName="identificacion" inputmode="numeric" maxlength="13" /></app-field>
            <app-field label="Teléfono" [control]="c.telefono" hint="Opcional"><input formControlName="telefono" type="tel" maxlength="16" /></app-field>
            <app-field label="Correo" [control]="c.email" [required]="true" [wide]="true"><input type="email" formControlName="email" maxlength="150" /></app-field>
            <app-field [label]="editing() ? 'Nueva contraseña' : 'Contraseña'" [control]="c.password" [required]="!editing()" [hint]="editing() ? 'Déjala vacía para no cambiarla' : 'Mínimo 8 caracteres, letras y números'">
              <input type="password" formControlName="password" autocomplete="new-password" maxlength="72" />
            </app-field>
            <app-field label="Estado" [control]="c.estado" [required]="true">
              <select formControlName="estado"><option value="activo">Activo</option><option value="inactivo">Inactivo</option><option value="bloqueado">Bloqueado</option></select>
            </app-field>
            <fieldset class="ancho roles-check" [class.grupo-invalido]="rolesError()">
              <legend>Roles <span class="req">*</span></legend>
              @for (r of roles(); track r.id_rol) {
                <label class="check"><input type="checkbox" [checked]="selected().has(r.id_rol)" (change)="toggle(r.id_rol)" /> <strong>{{ r.nombre }}</strong> <small class="nota">{{ r.descripcion || '' }}</small></label>
              }
              @if (rolesError()) { <small class="campo-error" role="alert">✕ Asigna al menos un rol</small> }
            </fieldset>
            <div class="form-acciones ancho">
              <button type="button" class="btn btn-secundario" (click)="editing.set(undefined)">Cancelar</button>
              <button type="submit" class="btn btn-exito" [class.cargando]="action.busy() === 'save'">{{ editing() ? 'Guardar cambios' : 'Crear usuario' }}</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class UsersPage {
  private api = inject(ApiService);
  private notify = inject(NotifyService);
  private auth = inject(AuthService);
  readonly action = useAction();
  readonly rows = signal<any[] | null>(null);
  readonly roles = signal<any[]>([]);
  readonly rol = signal('');
  readonly editing = signal<any>(undefined);
  readonly selected = signal<Set<number>>(new Set());
  readonly rolesError = signal(false);
  q = '';
  private timer: any;
  readonly form = new FormGroup({
    nombres: new FormControl('', [V.required, V.letters(2, 100)]),
    apellidos: new FormControl('', [V.required, V.letters(2, 100)]),
    identificacion: new FormControl('', [V.required, V.identificacion]),
    telefono: new FormControl('', V.phone),
    email: new FormControl('', [V.required, V.email]),
    password: new FormControl('', V.password),
    estado: new FormControl('activo', [V.required]),
  });
  readonly c = this.form.controls;
  constructor() {
    this.api.get<any[]>('/admin/roles').then((r) => this.roles.set(r));
    this.load();
  }
  search() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.load(), 300);
  }
  async load() {
    this.rows.set((await this.api.page('/admin/usuarios', { rol: this.rol(), q: this.q.trim(), limite: 100 })).data);
  }
  open(u: any) {
    this.form.reset({
      nombres: u?.nombres ?? '', apellidos: u?.apellidos ?? '', identificacion: u?.identificacion ?? '',
      telefono: u?.telefono ?? '', email: u?.email ?? '', password: '', estado: u?.estado ?? 'activo',
    });
    this.c.password.setValidators(u ? [V.password] : [V.required, V.password]);
    this.c.password.updateValueAndValidity();
    // Las cuentas demo tienen identificación libre: al editar no se exige el formato.
    this.c.identificacion.setValidators(u ? [V.required] : [V.required, V.identificacion]);
    this.c.identificacion.updateValueAndValidity();
    this.selected.set(new Set(u?.roles_detalle?.map((r: any) => r.id_rol) ?? this.roles().filter((r) => r.nombre === 'Cliente').map((r) => r.id_rol)));
    this.rolesError.set(false);
    this.editing.set(u);
  }
  toggle(id: number) {
    const s = new Set(this.selected());
    s.has(id) ? s.delete(id) : s.add(id);
    this.selected.set(s);
    this.rolesError.set(!s.size);
  }
  save() {
    const okForm = checkForm(this.form);
    this.rolesError.set(!this.selected().size);
    if (!okForm || !this.selected().size) return;
    const u = this.editing(), v = this.form.value;
    const body: any = {
      nombres: v.nombres!.trim(), apellidos: v.apellidos!.trim(), email: v.email!.trim().toLowerCase(),
      estado: v.estado, roles: [...this.selected()],
    };
    if (!u || v.identificacion!.trim() !== u.identificacion) body.identificacion = v.identificacion!.trim();
    if (v.telefono?.trim()) body.telefono = v.telefono.trim();
    if (v.password) body.password = v.password;
    this.action.run(
      'save',
      async () => {
        if (u) await this.api.put('/admin/usuarios/' + u.id_usuario, body);
        else await this.api.post('/admin/usuarios', body);
        if (u?.id_usuario === this.auth.user()?.id_usuario) await this.auth.refresh();
        this.notify.success(u ? 'Usuario actualizado' : 'Usuario creado', body.nombres + ' ' + body.apellidos);
        this.editing.set(undefined);
        await this.load();
      },
      (e) => applyServerErrors(this.form, e),
    );
  }
}
