import { Component, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { NotifyService } from '../../core/notify.service';
import { FieldComponent } from '../../shared/field.component';
import { V, applyServerErrors, checkForm } from '../../shared/validators';
import { useAction } from '../../shared/ui';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, FieldComponent],
  template: `
    <section class="auth-tarjeta">
      <h1>Ingresar</h1>
      <p class="nota">Accede para comprar, ver tus pedidos o administrar la tienda.</p>
      @if (expirada()) { <p class="alerta-info">Tu sesión expiró. Vuelve a ingresar para continuar.</p> }
      @if (error()) { <p class="alerta-error" role="alert">✕ {{ error() }}</p> }
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <app-field label="Correo electrónico" [control]="form.controls.email" [required]="true">
          <input type="email" formControlName="email" autocomplete="email" placeholder="nombre@dominio.com" maxlength="150" />
        </app-field>
        <app-field label="Contraseña" [control]="form.controls.password" [required]="true">
          <div class="input-con-boton">
            <input [type]="show() ? 'text' : 'password'" formControlName="password" autocomplete="current-password" maxlength="72" />
            <button type="button" class="btn-ojo" (click)="show.set(!show())" [attr.aria-label]="show() ? 'Ocultar contraseña' : 'Mostrar contraseña'">{{ show() ? '🙈' : '👁' }}</button>
          </div>
        </app-field>
        <button type="submit" class="btn btn-primario btn-bloque btn-grande" [class.cargando]="action.busy()">Entrar</button>
      </form>
      <p class="auth-pie">¿No tienes cuenta? <a routerLink="/registro" [queryParams]="{ volver: volver() || null }" class="enlace">Crea una aquí</a></p>
    </section>
  `,
})
export class LoginPage {
  private auth = inject(AuthService);
  private router = inject(Router);
  private notify = inject(NotifyService);
  readonly action = useAction();
  readonly volver = input<string>('');
  readonly expirada = input<string>('');
  readonly show = signal(false);
  readonly error = signal('');
  readonly form = new FormGroup({
    email: new FormControl('', [V.required, V.email]),
    password: new FormControl('', [V.required]),
  });

  submit() {
    this.error.set('');
    if (!checkForm(this.form)) return;
    const { email, password } = this.form.value;
    this.action.run(
      'login',
      async () => {
        const u = await this.auth.login(email!.trim().toLowerCase(), password!);
        this.notify.success('Hola, ' + u.nombres, 'Sesión iniciada');
        const back = this.volver();
        const safe = back && back.startsWith('/') && !back.startsWith('//') ? back : null;
        this.router.navigateByUrl(safe || (this.auth.isAdminArea() ? '/gestion' : '/'));
      },
      (e) => {
        if (applyServerErrors(this.form, e)) return true;
        this.error.set((e as Error).message);
        return true;
      },
    );
  }
}
