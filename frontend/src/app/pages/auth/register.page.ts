import { Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { NotifyService } from '../../core/notify.service';
import { FieldComponent } from '../../shared/field.component';
import { V, applyServerErrors, checkForm, sameAs } from '../../shared/validators';
import { useAction } from '../../shared/ui';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, FieldComponent],
  template: `
    <section class="auth-tarjeta auth-ancha">
      <h1>Crear cuenta</h1>
      <p class="nota">Completa tus datos. Los campos con * son obligatorios.</p>
      @if (error()) { <p class="alerta-error" role="alert">✕ {{ error() }}</p> }
      <form [formGroup]="form" class="form-grid" (ngSubmit)="submit()" novalidate>
        <app-field label="Nombres" [control]="c.nombres" [required]="true" hint="Solo letras">
          <input formControlName="nombres" autocomplete="given-name" maxlength="100" />
        </app-field>
        <app-field label="Apellidos" [control]="c.apellidos" [required]="true" hint="Solo letras">
          <input formControlName="apellidos" autocomplete="family-name" maxlength="100" />
        </app-field>
        <app-field label="Cédula o RUC" [control]="c.identificacion" [required]="true" hint="10 dígitos (cédula) o 13 (RUC)">
          <input formControlName="identificacion" inputmode="numeric" maxlength="13" />
        </app-field>
        <app-field label="Teléfono" [control]="c.telefono" hint="Opcional · solo números">
          <input formControlName="telefono" type="tel" inputmode="tel" autocomplete="tel" maxlength="16" />
        </app-field>
        <app-field label="Correo electrónico" [control]="c.email" [required]="true" [wide]="true">
          <input type="email" formControlName="email" autocomplete="email" placeholder="nombre@dominio.com" maxlength="150" />
        </app-field>
        <app-field label="Contraseña" [control]="c.password" [required]="true" hint="Mínimo 8 caracteres, con letras y números">
          <div class="input-con-boton">
            <input [type]="show() ? 'text' : 'password'" formControlName="password" autocomplete="new-password" maxlength="72" />
            <button type="button" class="btn-ojo" (click)="show.set(!show())" [attr.aria-label]="show() ? 'Ocultar contraseña' : 'Mostrar contraseña'">{{ show() ? '🙈' : '👁' }}</button>
          </div>
        </app-field>
        <app-field label="Repite la contraseña" [control]="c.confirmar" [required]="true">
          <input [type]="show() ? 'text' : 'password'" formControlName="confirmar" autocomplete="new-password" maxlength="72" />
        </app-field>
        <div class="fuerza ancho" aria-live="polite">
          <div class="fuerza-barra"><span [style.width.%]="strength().pct" [class]="strength().cls"></span></div>
          <small>Seguridad de la contraseña: <strong>{{ strength().label }}</strong></small>
        </div>
        <button type="submit" class="btn btn-primario btn-bloque btn-grande ancho" [class.cargando]="action.busy()">Crear mi cuenta</button>
      </form>
      <p class="auth-pie">¿Ya tienes cuenta? <a routerLink="/ingresar" [queryParams]="{ volver: volver() || null }" class="enlace">Ingresa aquí</a></p>
    </section>
  `,
})
export class RegisterPage {
  private auth = inject(AuthService);
  private router = inject(Router);
  private notify = inject(NotifyService);
  readonly action = useAction();
  readonly volver = input<string>('');
  readonly show = signal(false);
  readonly error = signal('');
  readonly form = new FormGroup(
    {
      nombres: new FormControl('', [V.required, V.letters(2, 100)]),
      apellidos: new FormControl('', [V.required, V.letters(2, 100)]),
      identificacion: new FormControl('', [V.required, V.identificacion]),
      telefono: new FormControl('', V.phone),
      email: new FormControl('', [V.required, V.email]),
      password: new FormControl('', [V.required, V.password]),
      confirmar: new FormControl('', [V.required]),
    },
    { validators: sameAs('password', 'confirmar') },
  );
  readonly c = this.form.controls;
  private pass = toSignal(this.c.password.valueChanges, { initialValue: '' });
  readonly strength = computed(() => {
    const p = this.pass() || '';
    let s = 0;
    if (p.length >= 8) s++;
    if (p.length >= 12) s++;
    if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
    if (/\d/.test(p)) s++;
    if (/[^A-Za-z0-9]/.test(p)) s++;
    if (!p) return { pct: 0, cls: '', label: '—' };
    if (s <= 2) return { pct: 33, cls: 'debil', label: 'Débil' };
    if (s <= 3) return { pct: 66, cls: 'media', label: 'Aceptable' };
    return { pct: 100, cls: 'fuerte', label: 'Fuerte' };
  });

  submit() {
    this.error.set('');
    if (!checkForm(this.form)) return;
    const { confirmar, ...v } = this.form.value;
    const body: any = {
      nombres: v.nombres!.trim(),
      apellidos: v.apellidos!.trim(),
      identificacion: v.identificacion!.trim(),
      email: v.email!.trim().toLowerCase(),
      password: v.password,
    };
    if (v.telefono?.trim()) body.telefono = v.telefono.trim();
    this.action.run(
      'register',
      async () => {
        const u = await this.auth.register(body);
        this.notify.success('¡Bienvenido/a, ' + u.nombres + '!', 'Tu cuenta fue creada.');
        const back = this.volver();
        this.router.navigateByUrl(back && back.startsWith('/') && !back.startsWith('//') ? back : '/');
      },
      (e) => {
        if (applyServerErrors(this.form, e)) return true;
        this.error.set((e as Error).message);
        return true;
      },
    );
  }
}
