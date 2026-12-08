import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { NotifyService } from '../../core/notify.service';
import { FieldComponent } from '../../shared/field.component';
import { V, applyServerErrors, checkForm, sameAs } from '../../shared/validators';
import { useAction } from '../../shared/ui';

@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule, FieldComponent],
  template: `
    <section class="panel seccion-cuenta">
      <h2>Mi perfil</h2>
      <form [formGroup]="profile" class="form-grid" (ngSubmit)="saveProfile()" novalidate>
        <app-field label="Nombres" [control]="profile.controls.nombres" [required]="true">
          <input formControlName="nombres" maxlength="100" autocomplete="given-name" />
        </app-field>
        <app-field label="Apellidos" [control]="profile.controls.apellidos" [required]="true">
          <input formControlName="apellidos" maxlength="100" autocomplete="family-name" />
        </app-field>
        <app-field label="Teléfono" [control]="profile.controls.telefono" hint="Opcional · solo números">
          <input formControlName="telefono" type="tel" inputmode="tel" maxlength="16" />
        </app-field>
        <app-field label="Correo" hint="El correo no se puede cambiar">
          <input [value]="auth.user()?.email" disabled />
        </app-field>
        <div class="form-acciones ancho"><button type="submit" class="btn btn-exito" [class.cargando]="action.busy() === 'perfil'">Guardar perfil</button></div>
      </form>
    </section>
    <section class="panel seccion-cuenta">
      <h2>Cambiar contraseña</h2>
      <form [formGroup]="pass" class="form-grid" (ngSubmit)="savePassword()" novalidate>
        <app-field label="Contraseña actual" [control]="pass.controls.password_actual" [required]="true" [wide]="true">
          <input type="password" formControlName="password_actual" autocomplete="current-password" maxlength="72" />
        </app-field>
        <app-field label="Nueva contraseña" [control]="pass.controls.password" [required]="true" hint="Mínimo 8 caracteres, con letras y números">
          <input type="password" formControlName="password" autocomplete="new-password" maxlength="72" />
        </app-field>
        <app-field label="Repite la nueva contraseña" [control]="pass.controls.confirmar" [required]="true">
          <input type="password" formControlName="confirmar" autocomplete="new-password" maxlength="72" />
        </app-field>
        <div class="form-acciones ancho"><button type="submit" class="btn btn-exito" [class.cargando]="action.busy() === 'pass'">Cambiar contraseña</button></div>
      </form>
    </section>
  `,
})
export class ProfilePage {
  private api = inject(ApiService);
  private notify = inject(NotifyService);
  readonly auth = inject(AuthService);
  readonly action = useAction();
  readonly profile = new FormGroup({
    nombres: new FormControl(this.auth.user()?.nombres ?? '', [V.required, V.letters(2, 100)]),
    apellidos: new FormControl(this.auth.user()?.apellidos ?? '', [V.required, V.letters(2, 100)]),
    telefono: new FormControl(this.auth.user()?.telefono ?? '', V.phone),
  });
  readonly pass = new FormGroup(
    {
      password_actual: new FormControl('', [V.required]),
      password: new FormControl('', [V.required, V.password]),
      confirmar: new FormControl('', [V.required]),
    },
    { validators: sameAs('password', 'confirmar') },
  );
  private url = () => '/usuarios/' + this.auth.user()!.id_usuario;

  saveProfile() {
    if (!checkForm(this.profile)) return;
    const v = this.profile.value;
    const body: any = { nombres: v.nombres!.trim(), apellidos: v.apellidos!.trim() };
    if (v.telefono?.trim()) body.telefono = v.telefono.trim();
    this.action.run(
      'perfil',
      async () => {
        await this.api.put(this.url(), body);
        await this.auth.refresh();
        this.notify.success('Perfil actualizado', 'Tus datos se guardaron correctamente.');
      },
      (e) => applyServerErrors(this.profile, e),
    );
  }
  savePassword() {
    if (!checkForm(this.pass)) return;
    const { password, password_actual } = this.pass.value;
    this.action.run(
      'pass',
      async () => {
        await this.api.put(this.url(), { password, password_actual });
        this.pass.reset();
        this.notify.success('Contraseña actualizada', 'Úsala la próxima vez que ingreses.');
      },
      (e) => {
        if (applyServerErrors(this.pass, e)) return true;
        if ((e as Error).message.includes('actual')) {
          this.pass.controls.password_actual.setErrors({ server: (e as Error).message });
          return true;
        }
        return false;
      },
    );
  }
}
